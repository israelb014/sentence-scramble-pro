// Multiplayer room controller (no UI). Host-authoritative: the host owns phase, settings, seed and scores
// and re-broadcasts the full state; everyone reports their own progress. If the host leaves, the
// earliest remaining player takes over with the last known state.
import { join } from './transport.js';
import { roomCode, roundSeconds } from '../engine.js';

export const MAX_PLAYERS = 5;
const COUNTDOWN_MS = 3000;
const ROUND_END_MS = 6500;

export class Room {
  constructor(me) {
    this.me = me; // {id, name, avatar, ui}
    this.s = {
      code: null, phase: 'connecting', peers: [], hostId: null,
      settings: { lang: 'en', level: 'easy', rounds: 5 },
      seed: null, round: 0, startAt: 0, endsAt: 0,
      progress: {}, totals: {}, roundRes: [], reactions: {}, error: null, rev: 0,
    };
    this.subs = new Set();
    this.t = null; this.timers = [];
  }
  get isHost() { return this.s.hostId === this.me.id; }
  on(f) { this.subs.add(f); f(this.s); return () => this.subs.delete(f); }
  emit() { this.s = { ...this.s, rev: this.s.rev + 1 }; this.subs.forEach((f) => f(this.s)); }
  set(patch) { Object.assign(this.s, patch); this.emit(); }

  async create(settings) {
    for (let tries = 0; tries < 4; tries++) {
      const code = roomCode();
      await this.connect(code, 0);
      await wait(1200);
      if (this.s.peers.filter((p) => p.id !== this.me.id).length === 0) {
        this.set({ settings: { ...this.s.settings, ...settings }, phase: 'lobby', hostId: this.me.id, created: true });
        this.broadcastState();
        return code;
      }
      await this.t.leave(); this.t = null;
    }
    throw new Error('busy');
  }

  async joinCode(code) {
    await this.connect(code, Date.now());
    // wait for the host's state
    const ok = await new Promise((res) => {
      const start = Date.now();
      const iv = setInterval(() => {
        const others = this.s.peers.filter((p) => p.id !== this.me.id);
        if (this.s.gotState && others.length) { clearInterval(iv); res(true); }
        else if (Date.now() - start > 7000) { clearInterval(iv); res(false); }
      }, 150);
    });
    if (!ok) { await this.leave(); throw new Error('notfound'); }
    const order = this.sortedPeers();
    if (order.findIndex((p) => p.id === this.me.id) >= MAX_PLAYERS) { await this.leave(); throw new Error('full'); }
    return code;
  }

  async connect(code, joinedAt) {
    this.s.code = code;
    this.meta = { ...this.me, joinedAt };
    this.t = await join(code, this.meta, {
      onPeers: (list) => this.onPeers(list),
      onMsg: (ev, p) => this.onMsg(ev, p),
    });
    this.timers.push(setInterval(() => { if (this.isHost && this.s.phase !== 'connecting') this.broadcastState(); }, 3000));
  }

  sortedPeers() {
    return [...this.s.peers].sort((a, b) => (a.joinedAt - b.joinedAt) || (a.id < b.id ? -1 : 1));
  }

  onPeers(list) {
    const uniq = new Map(); list.forEach((p) => p && p.id && uniq.set(p.id, p));
    this.s.peers = [...uniq.values()];
    const prevHost = this.s.hostId;
    const sorted = this.sortedPeers().slice(0, MAX_PLAYERS);
    if (!sorted.some((p) => p.id === prevHost)) {
      // host missing: earliest-joined player takes over (only once we know the room state)
      if (this.s.gotState || this.s.created) this.s.hostId = sorted[0]?.id ?? null;
    }
    this.emit();
    if (this.isHost) {
      if (prevHost !== this.me.id && this.s.phase !== 'connecting') this.resumeAsHost();
      this.broadcastState();
      if (this.s.phase === 'round') this.maybeEndRound();
    }
  }

  // ---------- host ----------
  broadcastState() {
    if (!this.t || !this.isHost || this.s.phase === 'connecting') return;
    const now = Date.now();
    const { phase, settings, seed, round, totals, roundRes, hostId } = this.s;
    this.t.send('state', {
      phase, settings, seed, round, totals, roundRes, hostId,
      startsIn: Math.max(0, this.s.startAt - now), msLeft: Math.max(0, this.s.endsAt - now),
      progress: this.s.progress,
    });
  }
  setSettings(patch) {
    if (!this.isHost) return;
    this.set({ settings: { ...this.s.settings, ...patch } });
    this.broadcastState();
  }
  startGame() {
    if (!this.isHost) return;
    this.s.seed = Math.random().toString(36).slice(2, 10);
    this.s.totals = {}; this.s.roundRes = [];
    this.beginRound(0);
  }
  beginRound(r) {
    clearTimeout(this.roundTimer); clearTimeout(this.phaseTimer);
    const now = Date.now();
    const dur = roundSeconds(this.s.settings.level) * 1000;
    this.set({ phase: 'round', round: r, progress: {}, startAt: now + COUNTDOWN_MS, endsAt: now + COUNTDOWN_MS + dur });
    this.broadcastState();
    this.roundTimer = setTimeout(() => this.endRound(), COUNTDOWN_MS + dur + 400);
  }
  maybeEndRound() {
    if (!this.isHost || this.s.phase !== 'round') return;
    const active = this.sortedPeers().slice(0, MAX_PLAYERS);
    if (active.length && active.every((p) => this.s.progress[p.id]?.done && this.s.progress[p.id]?.round === this.s.round)) {
      // schedule once; later calls (presence heartbeats, repeated messages) must not push it back
      if (!this.endTimer) this.endTimer = setTimeout(() => this.endRound(), 700);
    }
  }
  endRound() {
    clearTimeout(this.endTimer); this.endTimer = null;
    if (!this.isHost || this.s.phase !== 'round') return;
    clearTimeout(this.roundTimer);
    const active = this.sortedPeers().slice(0, MAX_PLAYERS);
    const totals = { ...this.s.totals };
    const roundRes = active.map((p) => {
      const pr = this.s.progress[p.id];
      const ok = pr && pr.round === this.s.round && pr.done;
      const pts = ok ? pr.pts : 0;
      totals[p.id] = (totals[p.id] || 0) + pts;
      return { id: p.id, pts, timeMs: ok ? pr.timeMs : null, done: !!ok };
    }).sort((a, b) => (b.pts - a.pts) || ((a.timeMs ?? 1e9) - (b.timeMs ?? 1e9)));
    const last = this.s.round + 1 >= this.s.settings.rounds;
    this.set({ phase: last ? 'final' : 'roundEnd', totals, roundRes, startAt: Date.now() + ROUND_END_MS });
    this.broadcastState();
    if (!last) this.phaseTimer = setTimeout(() => this.beginRound(this.s.round + 1), ROUND_END_MS);
  }
  resumeAsHost() {
    // Took over from a host that left: re-arm timers from the last known state.
    if (this.s.phase === 'round') {
      clearTimeout(this.roundTimer);
      this.roundTimer = setTimeout(() => this.endRound(), Math.max(0, this.s.endsAt - Date.now()) + 400);
    } else if (this.s.phase === 'roundEnd') {
      clearTimeout(this.phaseTimer);
      this.phaseTimer = setTimeout(() => this.beginRound(this.s.round + 1), Math.max(0, this.s.startAt - Date.now()));
    }
  }
  rematch() { this.startGame(); }
  backToLobby() { if (this.isHost) { this.set({ phase: 'lobby', totals: {}, roundRes: [] }); this.broadcastState(); } }

  // ---------- everyone ----------
  onMsg(ev, p) {
    if (ev === 'state') {
      if (this.isHost && p.hostId !== this.me.id) {
        // two hosts (rare race): the earlier-joined one wins
        const order = this.sortedPeers().map((x) => x.id);
        if (order.indexOf(p.hostId) < order.indexOf(this.me.id)) { clearTimeout(this.roundTimer); clearTimeout(this.phaseTimer); }
        else return;
      }
      const now = Date.now();
      const progress = { ...p.progress };
      // keep our own latest progress (the host may not have it yet)
      const mine = this.s.progress[this.me.id];
      if (mine && mine.round === p.round) progress[this.me.id] = mine;
      this.set({
        gotState: true, hostId: p.hostId, phase: p.phase, settings: p.settings, seed: p.seed, round: p.round,
        totals: p.totals, roundRes: p.roundRes, startAt: now + p.startsIn, endsAt: now + p.msLeft, progress,
      });
    } else if (ev === 'progress') {
      if (p.round !== this.s.round) return;
      this.s.progress = { ...this.s.progress, [p.id]: p };
      this.emit();
      this.maybeEndRound();
    } else if (ev === 'react') {
      this.s.reactions = { ...this.s.reactions, [p.id]: { icon: p.icon, at: Date.now() } };
      this.emit();
    }
  }
  reportProgress(frac, done, pts = 0, timeMs = 0, wrong = 0) {
    const p = { id: this.me.id, round: this.s.round, frac, done, pts, timeMs, wrong };
    this.s.progress = { ...this.s.progress, [this.me.id]: p };
    this.emit();
    this.t?.send('progress', p);
    this.maybeEndRound();
  }
  react(icon) {
    this.s.reactions = { ...this.s.reactions, [this.me.id]: { icon, at: Date.now() } };
    this.emit();
    this.t?.send('react', { id: this.me.id, icon });
  }
  async leave() {
    this.timers.forEach(clearInterval); clearTimeout(this.roundTimer); clearTimeout(this.phaseTimer); clearTimeout(this.endTimer);
    const t = this.t; this.t = null;
    await t?.leave();
    this.set({ phase: 'closed' });
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
