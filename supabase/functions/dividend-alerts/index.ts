// Quillstrike dividend alerts. Run once a day by a scheduled job (see supabase/portfolio.sql notes in SETUP.md).
// Send header x-cron-secret = CRON_SECRET. Emails go out through Resend (RESEND_API_KEY, ALERT_FROM).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SITE = Deno.env.get("SITE_URL") || "https://quillstrike.com";
const day = (ts: number) => new Date(ts * 1000).toISOString().slice(0, 10);

// ---- pure helpers (tested offline) ----
function lastTwo(divs: number[][]) { const n = divs.length; return n ? { last: divs[n - 1], prev: n > 1 ? divs[n - 2] : null } : null; }
function median(a: number[]) { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; }
function nextEx(divs: number[][]): number | null {                  // estimated next payment date (unix seconds)
  if (divs.length < 2) return null;
  const gaps: number[] = []; for (let i = 1; i < divs.length; i++) gaps.push(divs[i][0] - divs[i - 1][0]);
  return divs[divs.length - 1][0] + median(gaps);
}
function judge(prevAmt: number, newAmt: number): "raise" | "cut" | null {
  if (!prevAmt) return null; const ch = newAmt / prevAmt - 1; return ch >= 0.01 ? "raise" : ch <= -0.01 ? "cut" : null;
}
const money = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// ---- end pure ----

async function send(to: string, subject: string, lines: string[]) {
  const key = Deno.env.get("RESEND_API_KEY"); if (!key) { console.log("RESEND_API_KEY not set, would send:", to, subject); return false; }
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#111"><h2 style="margin:0 0 12px">${subject}</h2>${lines.map((l) => `<p style="margin:8px 0;font-size:15px">${l}</p>`).join("")}<p style="margin-top:22px"><a href="${SITE}/dividends.html" style="background:#D8B25A;color:#04060A;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:700">Open your dividends</a></p><p style="color:#777;font-size:12px;margin-top:22px">You can change these alerts any time on the Dividends page. Not investment advice.</p></div>`;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: Deno.env.get("ALERT_FROM") || "Quillstrike <alerts@quillstrike.com>", to, subject, html }) });
  if (!r.ok) console.error("resend", r.status, await r.text());
  return r.ok;
}
async function refreshMarket(symbols: string[]) {                  // make sure dividend history is fresh (market function caches it)
  if (!symbols.length) return;
  try { await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/market`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`, "x-cron-secret": Deno.env.get("CRON_SECRET")! }, body: JSON.stringify({ action: "quotes", symbols }) }); } catch (e) { console.error("market refresh", e); }
}
async function history(sym: string) {
  const key = "y:" + sym.replace(/[./]/g, "-");
  const { data } = await admin.from("market_cache").select("data").eq("key", key).maybeSingle();
  return (data && data.data && data.data.d) || [];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) return json({ error: "Not allowed" }, 401);
  const { data: prefs } = await admin.from("dividend_alerts").select("*");
  let emails = 0, users = 0;
  for (const p of prefs || []) {
    if (!p.on_payout && !p.on_raise && !p.on_cut && !p.on_exdiv) continue;
    const { data: au } = await admin.auth.admin.getUserById(p.user_id); const to = au?.user?.email; if (!to) continue;
    users++; const lines: string[] = []; const seen: string[] = [];
    if (p.on_payout) {
      const { data: fresh } = await admin.from("portfolio_dividends").select("id, symbol, amount, paid_at").eq("user_id", p.user_id).eq("notified", false);
      for (const d of fresh || []) { lines.push(`<b>${d.symbol}</b> paid you ${money(Number(d.amount))} on ${d.paid_at}.`); seen.push(d.id); }
    }
    const { data: hold } = await admin.from("portfolio_holdings").select("symbol, qty, asset_type").eq("user_id", p.user_id);
    const syms = [...new Set((hold || []).filter((h: any) => h.asset_type !== "cash").map((h: any) => h.symbol))];
    await refreshMarket(syms as string[]);
    const { data: st } = await admin.from("dividend_state").select("*").eq("user_id", p.user_id);
    const state = new Map((st || []).map((s: any) => [s.symbol, s]));
    const upserts: any[] = [];
    for (const s of syms) {
      const divs = await history(s); const two = lastTwo(divs); if (!two) continue;
      const old: any = state.get(s); const lastD = day(two.last[0]); const row: any = { user_id: p.user_id, symbol: s, last_date: lastD, last_amt: two.last[1], exdiv_for: old ? old.exdiv_for : null };
      if (old && old.last_date && lastD > old.last_date) {
        const j = judge(Number(old.last_amt), two.last[1]);
        if (j === "raise" && p.on_raise) lines.push(`<b>${s}</b> raised its dividend to ${money(two.last[1])} a share (from ${money(Number(old.last_amt))}).`);
        if (j === "cut" && p.on_cut) lines.push(`<b>${s}</b> lowered its dividend to ${money(two.last[1])} a share (from ${money(Number(old.last_amt))}).`);
      }
      if (p.on_exdiv) {
        const nx = nextEx(divs);
        if (nx) { const nd = day(nx); const days = (nx * 1000 - Date.now()) / 86400_000; if (days > 0 && days <= 3.5 && row.exdiv_for !== nd) { lines.push(`<b>${s}</b> will likely pay a dividend soon (about ${nd}, estimated from its usual schedule).`); row.exdiv_for = nd; } }
      }
      upserts.push(row);
    }
    if (upserts.length) await admin.from("dividend_state").upsert(upserts);
    const sent = lines.length ? await send(to, "Your Quillstrike dividend update", lines) : false;
    if (sent) emails++;
    if (sent && seen.length) await admin.from("portfolio_dividends").update({ notified: true }).in("id", seen);
  }
  return json({ users, emails });
});
