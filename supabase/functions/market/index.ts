// Quillstrike market data: prices, one year of daily closes and dividend history for a list of symbols.
// Leave "Verify JWT" ON. Actions (POST JSON): quotes {symbols:[...]}
// Data comes from Yahoo Finance's public chart feed (no key needed) and is cached in public.market_cache.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const TTL_MS = 10 * 60 * 1000;

// ---- pure helpers (tested offline) ----
const yahooSym = (s: string) => String(s || "").trim().toUpperCase().replace(/[./]/g, "-");
const r2 = (n: number) => Math.round(n * 100) / 100;
function normalize(sym: string, res: any) {
  if (!res || !res.meta) return null;
  const ts: number[] = res.timestamp || [];
  const cl: (number | null)[] = (res.indicators && res.indicators.quote && res.indicators.quote[0] && res.indicators.quote[0].close) || [];
  const t: number[] = [], c: number[] = [];
  for (let i = 0; i < ts.length; i++) { if (cl[i] != null && isFinite(cl[i] as number)) { t.push(ts[i]); c.push(r2(cl[i] as number)); } }
  const divs = Object.values((res.events && res.events.dividends) || {}).map((d: any) => [d.date, Math.round(d.amount * 10000) / 10000]).sort((a: any, b: any) => a[0] - b[0]);
  const price = res.meta.regularMarketPrice != null ? res.meta.regularMarketPrice : c[c.length - 1];
  const prev = c.length > 1 ? c[c.length - 2] : (res.meta.chartPreviousClose ?? price);
  return { s: sym, n: res.meta.longName || res.meta.shortName || sym, ccy: res.meta.currency || "USD", ty: res.meta.instrumentType || "", p: price, pc: prev, t, c, d: divs, at: Date.now() };
}
// ---- end pure ----

async function fetchOne(sym: string) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym(sym))}?range=1y&interval=1d&events=div`;
  for (let i = 0; i < 2; i++) {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; Quillstrike/1.0)", Accept: "application/json" } });
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 1500)); continue; }
    if (!r.ok) return null;
    const j = await r.json();
    return normalize(sym, j && j.chart && j.chart.result && j.chart.result[0]);
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const cron = !!Deno.env.get("CRON_SECRET") && req.headers.get("x-cron-secret") === Deno.env.get("CRON_SECRET");
  if (!cron) {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ error: "Please sign in again." }, 401);
  }
  let body: any = {}; try { body = await req.json(); } catch { /* empty */ }
  if (body.action !== "quotes") return json({ error: "Unknown action" }, 400);
  const syms: string[] = [...new Set((body.symbols || []).map((s: string) => String(s).toUpperCase()).filter((s: string) => /^[A-Z0-9.\-\/]{1,12}$/.test(s)))].slice(0, 80) as string[];
  if (!syms.length) return json({ quotes: {} });

  const keys = syms.map((s) => "y:" + yahooSym(s));
  const { data: cached } = await admin.from("market_cache").select("key, data, fetched_at").in("key", keys);
  const out: Record<string, any> = {}; const need: string[] = [];
  const byKey = new Map((cached || []).map((r: any) => [r.key, r]));
  for (const s of syms) {
    const row: any = byKey.get("y:" + yahooSym(s));
    if (row && Date.now() - new Date(row.fetched_at).getTime() < TTL_MS) out[s] = row.data; else { need.push(s); if (row) out[s] = row.data; }
  }
  // fetch the missing ones, 6 at a time
  for (let i = 0; i < need.length; i += 6) {
    const batch = need.slice(i, i + 6);
    const got = await Promise.all(batch.map((s) => fetchOne(s).catch(() => null)));
    const rows = [];
    for (let k = 0; k < batch.length; k++) {
      if (got[k]) { out[batch[k]] = got[k]; rows.push({ key: "y:" + yahooSym(batch[k]), data: got[k], fetched_at: new Date().toISOString() }); }
    }
    if (rows.length) await admin.from("market_cache").upsert(rows);
  }
  return json({ quotes: out, missing: syms.filter((s) => !out[s]) });
});
