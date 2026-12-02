// Quillstrike investor comparison. Reads famous investors' latest 13F filings from the SEC and prices them.
// Actions (POST JSON): board  -> cached summaries for every investor (needs a signed-in user, Verify JWT ON)
//                      refresh {slug?} -> rebuild from the SEC (needs header x-cron-secret = CRON_SECRET)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const UA = "Quillstrike support@quillstrike.com";
const TOP = 40;

// ---- pure helpers (tested offline) ----
function tag(block: string, name: string): string {
  const m = block.match(new RegExp(`<(?:\\w+:)?${name}>([\\s\\S]*?)</(?:\\w+:)?${name}>`, "i"));
  return m ? m[1].trim() : "";
}
function parseInfoTable(xml: string) {
  const out = new Map<string, { cusip: string; name: string; value: number; shares: number }>();
  const re = /<(?:\w+:)?infoTable>([\s\S]*?)<\/(?:\w+:)?infoTable>/gi; let m;
  while ((m = re.exec(xml))) {
    const b = m[1];
    if (tag(b, "putCall")) continue;                                  // skip options positions
    const cusip = tag(b, "cusip").toUpperCase(); const value = Number(tag(b, "value").replace(/,/g, ""));
    const shares = Number(tag(tag(b, "shrsOrPrnAmt"), "sshPrnamt").replace(/,/g, ""));
    const type = tag(tag(b, "shrsOrPrnAmt"), "sshPrnamtType");
    if (!cusip || !isFinite(value) || !isFinite(shares) || shares <= 0 || (type && type !== "SH")) continue;
    const prev = out.get(cusip);
    if (prev) { prev.value += value; prev.shares += shares; } else out.set(cusip, { cusip, name: tag(b, "nameOfIssuer"), value, shares });
  }
  return [...out.values()].sort((a, b) => b.value - a.value);
}
function latest13F(sub: any) {
  const r = sub && sub.filings && sub.filings.recent; if (!r) return null;
  for (let i = 0; i < r.form.length; i++) if (r.form[i] === "13F-HR") return { acc: r.accessionNumber[i], filed: r.filingDate[i], period: r.reportDate[i] };
  return null;
}
function pickInfoTable(index: any): string | null {
  const items: any[] = (index && index.directory && index.directory.item) || [];
  const xml = items.filter((i) => /\.xml$/i.test(i.name) && !/^primary/i.test(i.name));
  const named = xml.find((i) => /info|table/i.test(i.name));
  return (named || xml.sort((a, b) => Number(b.size) - Number(a.size))[0] || {}).name || null;
}
function closeOnOrBefore(t: number[], c: number[], ts: number): number | null {
  let v: number | null = null; for (let i = 0; i < t.length; i++) { if (t[i] <= ts) v = c[i]; else break; } return v;
}
// ---- end pure ----

async function sec(url: string, asJson = true) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: asJson ? "application/json" : "application/xml,text/xml,*/*" } });
  if (!r.ok) throw new Error(`SEC ${r.status} for ${url}`);
  return asJson ? r.json() : r.text();
}
async function yahoo(sym: string, range: string) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym.replace(/[./]/g, "-"))}?range=${range}&interval=1d`, { headers: { "User-Agent": "Mozilla/5.0 (compatible; Quillstrike/1.0)" } });
  if (!r.ok) return null; const j = await r.json(); const res = j?.chart?.result?.[0]; if (!res) return null;
  const ts: number[] = res.timestamp || [], cl: number[] = res.indicators?.quote?.[0]?.close || [];
  const t: number[] = [], c: number[] = []; for (let i = 0; i < ts.length; i++) if (cl[i] != null) { t.push(ts[i]); c.push(cl[i]); }
  return { price: res.meta?.regularMarketPrice ?? c[c.length - 1], t, c };
}
async function mapCusips(cusips: string[]): Promise<Record<string, string>> {
  const { data: have } = await admin.from("cusip_map").select("cusip, symbol").in("cusip", cusips);
  const map: Record<string, string> = {}; for (const r of have || []) if (r.symbol) map[r.cusip] = r.symbol;
  const need = cusips.filter((c) => !(c in map) && !(have || []).some((h: any) => h.cusip === c));
  for (let i = 0; i < need.length; i += 10) {
    const batch = need.slice(i, i + 10);
    const headers: Record<string, string> = { "Content-Type": "application/json" }; const k = Deno.env.get("OPENFIGI_API_KEY"); if (k) headers["X-OPENFIGI-APIKEY"] = k;
    const r = await fetch("https://api.openfigi.com/v3/mapping", { method: "POST", headers, body: JSON.stringify(batch.map((c) => ({ idType: "ID_CUSIP", idValue: c }))) });
    if (!r.ok) { await new Promise((ok) => setTimeout(ok, 2500)); continue; }
    const res = await r.json(); const rows = [];
    for (let j = 0; j < batch.length; j++) {
      const d = (res[j] && res[j].data) || []; const pick = d.find((x: any) => x.exchCode === "US" && x.marketSector === "Equity") || d.find((x: any) => x.marketSector === "Equity");
      const sym = pick ? String(pick.ticker).replace(/\//g, "-") : null; if (sym) map[batch[j]] = sym;
      rows.push({ cusip: batch[j], symbol: sym, name: pick ? pick.name : null, updated_at: new Date().toISOString() });
    }
    await admin.from("cusip_map").upsert(rows);
    await new Promise((ok) => setTimeout(ok, 2500));                    // OpenFIGI free limit
  }
  return map;
}

async function refreshOne(inv: any) {
  const cik = String(inv.cik).replace(/^0+/, "");
  const sub = await sec(`https://data.sec.gov/submissions/CIK${String(inv.cik).padStart(10, "0")}.json`);
  const f = latest13F(sub); if (!f) throw new Error("No 13F-HR found");
  const dir = `https://www.sec.gov/Archives/edgar/data/${cik}/${f.acc.replace(/-/g, "")}`;
  const name = pickInfoTable(await sec(`${dir}/index.json`)); if (!name) throw new Error("No information table");
  const pos = parseInfoTable(await sec(`${dir}/${name}`, false) as string);
  const total = pos.reduce((s, p) => s + p.value, 0); const top = pos.slice(0, TOP);
  const map = await mapCusips(top.map((p) => p.cusip));
  const holdings = top.map((p) => ({ ...p, symbol: map[p.cusip] || null }));
  const periodTs = Math.floor(new Date(f.period + "T23:59:59Z").getTime() / 1000);
  let startV = 0, nowV = 0, covered = 0;
  for (const h of holdings) {
    if (!h.symbol) continue; const q = await yahoo(h.symbol, "5d"); if (!q || !q.price) continue;
    const startPx = h.value / h.shares; startV += h.value; nowV += h.shares * q.price; covered += h.value; void startPx;
  }
  const spy = await yahoo("SPY", "2y"); let spyRet: number | null = null;
  if (spy) { const p0 = closeOnOrBefore(spy.t, spy.c, periodTs); if (p0) spyRet = (spy.price / p0 - 1) * 100; }
  const row = { slug: inv.slug, period: f.period, filed: f.filed, filer_name: sub.name || null, total_value: total, positions: pos.length, holdings, ret: startV ? (nowV / startV - 1) * 100 : null, spy_ret: spyRet, coverage: total ? covered / total : 0, error: null, updated_at: new Date().toISOString() };
  await admin.from("investor_filings").upsert(row);
  return row;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let body: any = {}; try { body = await req.json(); } catch { /* empty */ }
  if (body.action === "refresh") {
    const secret = Deno.env.get("CRON_SECRET");
    if (!secret || req.headers.get("x-cron-secret") !== secret) return json({ error: "Not allowed" }, 401);
    const { data: invs } = await admin.from("investors").select("*").order("sort");
    const { data: have } = await admin.from("investor_filings").select("slug, updated_at");
    const age = new Map((have || []).map((r: any) => [r.slug, new Date(r.updated_at).getTime()]));
    const queue = (invs || []).filter((i: any) => !body.slug || i.slug === body.slug).sort((a: any, b: any) => (age.get(a.slug) || 0) - (age.get(b.slug) || 0));
    const started = Date.now(); const done: string[] = [], failed: Record<string, string> = {};
    for (const inv of queue) {
      if (Date.now() - started > 90_000) break;                          // stay inside the function time limit
      try { await refreshOne(inv); done.push(inv.slug); } catch (e) { failed[inv.slug] = String((e as Error).message || e); await admin.from("investor_filings").upsert({ slug: inv.slug, error: failed[inv.slug], updated_at: new Date().toISOString() }); }
    }
    return json({ done, failed });
  }
  if (body.action === "board") {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await admin.auth.getUser(jwt); if (!u?.user) return json({ error: "Please sign in again." }, 401);
    const { data: invs } = await admin.from("investors").select("slug, name, manager, sort").order("sort");
    const { data: fl } = await admin.from("investor_filings").select("*");
    const by = new Map((fl || []).map((r: any) => [r.slug, r]));
    return json({ investors: (invs || []).map((i: any) => { const f: any = by.get(i.slug) || {}; return { ...i, period: f.period || null, filed: f.filed || null, total: f.total_value || null, positions: f.positions || null, ret: f.ret, spy: f.spy_ret, coverage: f.coverage, top: (f.holdings || []).slice(0, 10).map((h: any) => ({ n: h.name, s: h.symbol, v: h.value })), allSyms: (f.holdings || []).filter((h: any) => h.symbol).map((h: any) => ({ s: h.symbol, v: h.value })), error: f.error || null }; }) });
  }
  return json({ error: "Unknown action" }, 400);
});
