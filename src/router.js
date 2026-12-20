// Tiny history-backed router: the Android back button and browser back both work.
import { useEffect, useState } from 'preact/hooks';

let route = { name: 'home', params: {}, back: false, key: 0 };
const subs = new Set();
let key = 0;
const emit = () => subs.forEach((f) => f(route));

export function nav(name, params = {}, { replace = false } = {}) {
  route = { name, params, back: false, key: ++key };
  const st = { name, params };
  try { replace ? history.replaceState(st, '') : history.pushState(st, ''); } catch { /* params not cloneable */ history.pushState({ name, params: {} }, ''); }
  emit();
  window.scrollTo(0, 0);
}
export function back(fallback = 'home') {
  if (history.state && history.length > 1 && history.state.name !== 'home') history.back();
  else nav(fallback, {}, { replace: true });
}
addEventListener('popstate', (e) => {
  const st = e.state || { name: 'home', params: {} };
  if (guard && guard(st) === false) { history.pushState(route, ''); return; }
  route = { name: st.name, params: st.params || {}, back: true, key: ++key };
  emit();
});
let guard = null;
// A screen (e.g. a running game) can intercept back navigation.
export function setBackGuard(fn) { guard = fn; return () => { if (guard === fn) guard = null; }; }

export function useRoute() {
  const [r, setR] = useState(route);
  useEffect(() => { subs.add(setR); return () => subs.delete(setR); }, []);
  return r;
}
export function initRoute(name, params) {
  route = { name, params, back: false, key: ++key };
  history.replaceState({ name: 'home', params: {} }, '');
  if (name !== 'home') history.pushState({ name, params }, '');
}
