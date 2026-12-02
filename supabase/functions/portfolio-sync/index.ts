// Quillstrike portfolio sync: copies positions, cash and dividends from the connected broker (SnapTrade, read-only).
// Leave "Verify JWT" ON. POST {} to sync the signed-in user.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CID = Deno.env.get("SNAPTRADE_CLIENT_ID")!, CSECRET = Deno.env.get("SNAPTRADE_CLIENT_SECRET")!;
const API = "https://api.snaptrade.com";

async function freshToken(uid: string): Promise<{ token: string } | { error: string }> {
  const { data: c } = await admin.from("broker_connections").select("*").eq("user_id", uid).maybeSingle();
  if (!c) return { error: "not_connected" };
  if (c.status !== "active") return { error: "needs_reconnect" };
  if (new Date(c.expires_at).getTime() - Date.now() > 60_000) return { token: c.access_token };
  const r = await fetch(`${API}/oauth/token/`, { method: "POST", headers: { Authorization: "Basic " + btoa(`${CID}:${CSECRET}`), "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: c.refresh_token }) });
  if (!r.ok) { if (r.status === 400 || r.status === 401) await admin.from("broker_connections").update({ status: "needs_reconnect", last_error: "Refresh rejected" }).eq("user_id", uid); return { error: "needs_reconnect" }; }
  const t = await r.json();
  await admin.from("broker_connections").update({ access_token: t.access_token, refresh_token: t.refresh_token || c.refresh_token, expires_at: new Date(Date.now() + (t.expires_in || 36000) * 1000).toISOString() }).eq("user_id", uid);
  return { token: t.access_token };
}
async function get(token: string, path: string, tries = 3): Promise<any> {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(API + path, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, (Number(r.headers.get("Retry-After")) || 2) * 1000)); continue; }
    if (r.status === 401 || r.status === 403) throw new Error("auth");
    if (!r.ok) throw new Error(`SnapTrade ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return r.json();
  }
  throw new Error("SnapTrade is busy. Try again in a minute.");
}

// ---- pure helpers (tested offline) ----
const list = (x: any) => (Array.isArray(x) ? x : (x && (x.data || x.positions)) || []);
function ticker(p: any): string {
  const s = p && p.symbol;
  const t = (s && s.symbol && (typeof s.symbol === "string" ? s.symbol : s.symbol.symbol)) || (s && s.raw_symbol) || "";
  return String(t).toUpperCase().split(" ")[0];
}
function describe(p: any): string { const s = p && p.symbol; return (s && s.symbol && (s.symbol.description || s.symbol.name)) || (s && s.description) || ""; }
function kind(p: any): string {
  const code = String((p && p.symbol && p.symbol.symbol && p.symbol.symbol.type && p.symbol.symbol.type.code) || "").toLowerCase();
  if (code === "et" || code === "etf") return "etf";
  if (code === "cs" || code === "ps" || code === "ad" || code === "adr") return "stock";
  return code ? "other" : "stock";
}
function toHolding(uid: string, acct: string, p: any) {
  const sym = ticker(p); const qty = Number(p.units != null ? p.units : p.fractional_units);
  if (!sym || !isFinite(qty) || qty === 0) return null;
  const px = Number(p.price); const avg = Number(p.average_purchase_price);
  return { user_id: uid, account_id: acct, symbol: sym, name: describe(p).slice(0, 120), asset_type: kind(p), qty, avg_cost: isFinite(avg) && avg > 0 ? avg : null, broker_price: isFinite(px) && px > 0 ? px : null, currency: (p.currency && (p.currency.code || p.currency)) || "USD", source: "broker", updated_at: new Date().toISOString() };
}
function toDividend(uid: string, a: any) {
  const amt = Number(a.amount); const when = String(a.trade_date || a.settlement_date || "").slice(0, 10);
  const s = a.symbol && (a.symbol.symbol || a.symbol.raw_symbol);
  const sym = String(typeof s === "string" ? s : (s && s.symbol) || "").toUpperCase().split(" ")[0];
  if (!sym || !isFinite(amt) || amt <= 0 || !/^\d{4}-\d\d-\d\d$/.test(when)) return null;
  return { user_id: uid, symbol: sym, amount: amt, paid_at: when, ref: String(a.id || `${sym}|${when}|${amt}`), notified: new Date(when).getTime() < Date.now() - 5 * 86400_000 };
}
// ---- end pure ----

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(jwt);
  const user = u?.user; if (!user) return json({ error: "Please sign in again." }, 401);
  const t = await freshToken(user.id);
  if ("error" in t) return json({ error: t.error }, t.error === "not_connected" ? 404 : 409);
  try {
    const accounts = list(await get(t.token, "/accounts"));
    const holdings: any[] = [], divs: any[] = [];
    const since = new Date(Date.now() - 800 * 86400_000).toISOString().slice(0, 10);
    for (const a of accounts) {
      const pos = list(await get(t.token, `/accounts/${a.id}/positions`));
      for (const p of pos) { const h = toHolding(user.id, a.id, p); if (h) holdings.push(h); }
      try {
        const bal = list(await get(t.token, `/accounts/${a.id}/balances`));
        const usd = bal.find((b: any) => (b.currency && (b.currency.code || b.currency)) === "USD") || bal[0];
        const cash = usd ? Number(usd.cash) : 0;
        if (isFinite(cash) && cash > 0.005) holdings.push({ user_id: user.id, account_id: a.id, symbol: "CASH", name: "Cash", asset_type: "cash", qty: cash, avg_cost: 1, broker_price: 1, currency: "USD", source: "broker", updated_at: new Date().toISOString() });
      } catch (e) { console.error("balances", e); }
      try {
        let offset = 0;
        for (let page = 0; page < 20; page++) {
          const r = await get(t.token, `/accounts/${a.id}/activities?type=DIVIDEND&startDate=${since}&limit=1000&offset=${offset}`);
          const rows = r.data || [];
          for (const x of rows) { const d = toDividend(user.id, x); if (d) divs.push(d); }
          offset += rows.length;
          if (!rows.length || offset >= (r.pagination?.total ?? 0)) break;
        }
      } catch (e) { console.error("dividends", e); }
    }
    await admin.from("portfolio_holdings").delete().eq("user_id", user.id).eq("source", "broker");
    if (holdings.length) { const { error } = await admin.from("portfolio_holdings").upsert(holdings); if (error) throw new Error(error.message); }
    if (divs.length) await admin.from("portfolio_dividends").upsert(divs, { onConflict: "user_id,ref", ignoreDuplicates: true });
    await admin.from("broker_connections").update({ last_sync_at: new Date().toISOString(), last_error: null }).eq("user_id", user.id);
    return json({ holdings: holdings.length, dividends: divs.length, accounts: accounts.length });
  } catch (e) {
    const m = String((e as Error).message || e);
    if (m === "auth") { await admin.from("broker_connections").update({ status: "needs_reconnect", last_error: "Access was revoked" }).eq("user_id", user.id); return json({ error: "needs_reconnect" }, 409); }
    return json({ error: m }, 502);
  }
});
