// Room transport. Same interface for:
//  - Supabase Realtime (Broadcast + Presence) – production
//  - BroadcastChannel – same-browser rooms for automated tests (?mp=local), no network needed
// join(code, meta, { onPeers(list), onMsg(event, payload) }) -> Promise<{ send, update, leave }>
import { client } from './supabase.js';

export function transportKind() {
  return new URLSearchParams(location.search).get('mp') === 'local' ? 'local' : 'supabase';
}

export async function join(code, meta, h) {
  return transportKind() === 'local' ? joinLocal(code, meta, h) : joinSupabase(code, meta, h);
}

async function joinSupabase(code, meta, h) {
  const sb = await client();
  const ch = sb.channel(`ssp-pro-room-${code}`, {
    config: { broadcast: { self: false, ack: false }, presence: { key: meta.id } },
  });
  let current = meta;
  const peers = () => Object.values(ch.presenceState()).map((arr) => arr[arr.length - 1]).filter(Boolean);
  ch.on('presence', { event: 'sync' }, () => h.onPeers(peers()));
  for (const ev of ['state', 'progress', 'react', 'hello', 'bye']) {
    ch.on('broadcast', { event: ev }, ({ payload }) => h.onMsg(ev, payload));
  }
  await new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('timeout')), 12000);
    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') { clearTimeout(to); await ch.track(current); resolve(); }
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(to); reject(new Error(status)); }
    });
  });
  return {
    send: (event, payload) => ch.send({ type: 'broadcast', event, payload }),
    update: (patch) => { current = { ...current, ...patch }; return ch.track(current); },
    leave: async () => { try { await ch.untrack(); } catch { /* ignore */ } sb.removeChannel(ch); },
    peers,
  };
}

// Local transport: heartbeat-based presence over BroadcastChannel.
function joinLocal(code, meta, h) {
  const bc = new BroadcastChannel(`ssp-pro-room-${code}`);
  const seen = new Map(); // id -> {meta, at}
  let current = meta;
  const list = () => [...seen.values()].map((x) => x.meta);
  const emitPeers = () => h.onPeers(list());
  const beat = () => { seen.set(current.id, { meta: current, at: Date.now() }); bc.postMessage({ k: 'presence', meta: current }); };
  bc.onmessage = ({ data }) => {
    if (data.k === 'presence') {
      const prev = seen.get(data.meta.id);
      seen.set(data.meta.id, { meta: data.meta, at: Date.now() });
      if (!prev) beat();
      // like Supabase presence: only report real changes, not every heartbeat
      if (!prev || JSON.stringify(prev.meta) !== JSON.stringify(data.meta)) emitPeers();
    } else if (data.k === 'gone') { seen.delete(data.id); emitPeers(); }
    else if (data.k === 'msg') h.onMsg(data.event, data.payload);
  };
  const iv = setInterval(() => {
    beat();
    const now = Date.now(); let changed = false;
    for (const [id, x] of seen) if (id !== current.id && now - x.at > 3500) { seen.delete(id); changed = true; }
    if (changed) emitPeers();
  }, 1000);
  beat(); emitPeers();
  return Promise.resolve({
    send: (event, payload) => { bc.postMessage({ k: 'msg', event, payload }); return Promise.resolve('ok'); },
    update: (patch) => { current = { ...current, ...patch }; beat(); emitPeers(); return Promise.resolve(); },
    leave: async () => { clearInterval(iv); bc.postMessage({ k: 'gone', id: current.id }); bc.close(); },
    peers: list,
  });
}
