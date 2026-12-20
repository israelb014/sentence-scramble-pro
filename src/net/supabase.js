// Supabase (shared project super-ramla-lod). Public publishable key only; all tables use the ssp_ prefix with RLS.
export const SUPABASE_URL = 'https://qyrbslobnelwdipguihs.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_8RobbG3zeN8jSGCWHEwDYA_sKfcQ6km';

let clientP = null;
export function client() {
  if (!clientP) {
    clientP = import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
        realtime: { params: { eventsPerSecond: 20 } },
      }));
  }
  return clientP;
}

const missing = (e) => e && (e.code === 'PGRST205' || e.code === '42P01' || /does not exist|schema cache/i.test(e.message || ''));

// Daily leaderboard
export async function submitDaily(row) {
  if (!navigator.onLine) return { offline: true };
  try {
    const sb = await client();
    const { error } = await sb.from('ssp_daily_scores').insert(row);
    if (error && error.code !== '23505') return missing(error) ? { unavailable: true } : { error };
    return { ok: true };
  } catch (error) { return { error }; }
}
export async function fetchDaily(day, lang, limit = 50) {
  if (!navigator.onLine) return { offline: true, rows: [] };
  try {
    const sb = await client();
    const { data, error } = await sb.from('ssp_daily_scores')
      .select('player_id,name,avatar,score,time_ms,mistakes')
      .eq('day', day).eq('lang', lang)
      .order('score', { ascending: false }).order('time_ms', { ascending: true })
      .limit(limit);
    if (error) return missing(error) ? { unavailable: true, rows: [] } : { error, rows: [] };
    return { rows: data || [] };
  } catch (error) { return { error, rows: [] }; }
}
export async function insertCrash(row) {
  const sb = await client();
  const { error } = await sb.from('ssp_crash_reports').insert(row);
  if (error) throw error;
}
