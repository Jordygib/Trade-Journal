/* Quillstrike portfolio pages (Portfolio, Income, Options, Compare). One file, renderers chosen by body[data-pf]. */
(function () {
  'use strict';
  var IV = '#F3EEE2', MUT = '#9AA3B2', GOLD = '#E8C468', CY = '#5CC8FF', MINT = '#6EE7B7', VIO = '#B39DFF', HAIR = 'rgba(243,238,226,.14)';
  var C = 450, RF = 0.04, DAY = 86400;
  var $root, sb, S = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function usd(n, d) { if (n == null || !isFinite(n)) return '—'; var a = Math.abs(n); return (n < 0 ? '−' : '') + '$' + a.toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function pct(n, d, plus) { if (n == null || !isFinite(n)) return '—'; return (n < 0 ? '−' : plus ? '+' : '') + Math.abs(n).toFixed(d == null ? 1 : d) + '%'; }
  function cls(n) { return n == null ? '' : n >= 0 ? 'up' : 'dn'; }
  function pol(r, a) { var t = a * Math.PI / 180; return [C + r * Math.cos(t), C + r * Math.sin(t)]; }
  function f1(n) { return n.toFixed(1); }
  function mono(t, c) { return '<span class="mono"' + (c ? ' style="color:' + c + '"' : '') + '>' + t + '</span>'; }
  function spk(a) {
    if (!a || a.length < 3) return ''; var lo = Math.min.apply(null, a), hi = Math.max.apply(null, a), w = 120, h = 40;
    return '<svg class="rsp" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><path d="' + a.map(function (v, i) { return (i ? 'L' : 'M') + (i * w / (a.length - 1)).toFixed(1) + ',' + (h - 4 - (v - lo) / ((hi - lo) || 1) * (h - 8)).toFixed(1); }).join('') + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }
  function rd(l, v, d, c, series) { return '<div class="rd ' + (c || '') + '">' + spk(series) + '<div>' + mono(l) + '<div class="d">' + d + '</div></div><span class="v ' + (c || '') + '">' + v + '</span></div>'; }
  var CUR = null, TIPS = {}, REDUCED = false;
  try { REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
  function tipHtml(p) {
    return '<div style="display:flex;align-items:center;gap:10px">' + lg(p.symbol, 30) + '<div><b>' + esc(p.symbol) + '</b><div style="color:' + MUT + ';font-size:12px">' + esc((p.name || '').slice(0, 26)) + '</div></div></div><div class="tr"><span>Value</span><b>' + usd(p.value) + '</b></div><div class="tr"><span>Weight</span><b>' + pct(p.w, 1) + '</b></div>' +
      (p.type === 'cash' ? '' : '<div class="tr"><span>Today</span><b class="' + cls(p.dayPct) + '">' + pct(p.dayPct, 2, true) + '</b></div><div class="tr"><span>Return</span><b class="' + cls(p.ret) + '">' + pct(p.ret, 1, true) + '</b></div>' + (p.yld ? '<div class="tr"><span>Yield</span><b>' + pct(p.yld, 2) + '</b></div>' : '')) + '<div class="hint">Click for the full picture</div>';
  }
  function tipEl() { var t = document.getElementById('pf-tip'); if (!t) { t = document.createElement('div'); t.id = 'pf-tip'; t.setAttribute('role', 'tooltip'); document.body.appendChild(t); } return t; }
  function showTip(html, x, y) { var t = tipEl(); t.innerHTML = html; hydrateHtml(t); t.style.display = 'block'; var w = t.offsetWidth, h = t.offsetHeight, nx = x + 18, ny = y + 18; if (nx + w > window.innerWidth - 8) nx = x - w - 18; if (ny + h > window.innerHeight - 8) ny = y - h - 18; t.style.left = Math.max(8, nx) + 'px'; t.style.top = Math.max(8, ny) + 'px'; }
  function hideTip() { var t = document.getElementById('pf-tip'); if (t) t.style.display = 'none'; }
  function spark(q, w, h, col) {
    if (!q || !q.c || q.c.length < 3) return '';
    var c = q.c.slice(-252), lo = Math.min.apply(null, c), hi = Math.max.apply(null, c), pts = c.map(function (v, i) { return [i * w / (c.length - 1), 4 + (h - 8) * (1 - (v - lo) / ((hi - lo) || 1))]; });
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + smooth(pts) + ' L' + w + ',' + h + ' L0,' + h + ' Z" fill="' + col + '" opacity=".14"/><path d="' + smooth(pts) + '" fill="none" stroke="' + col + '" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
  }
  function openDrawer(sym) {
    if (!CUR) return; var p = CUR.m.pos.filter(function (x) { return x.symbol === sym; })[0]; if (!p) return;
    var dr = document.getElementById('pf-drawer'); if (!dr) { dr = document.createElement('aside'); dr.id = 'pf-drawer'; dr.setAttribute('aria-label', 'Holding detail'); document.body.appendChild(dr); }
    var col = COL[p.cls] || CY, q = p.q, c = q && q.c ? q.c.slice(-252) : [], lo = c.length ? Math.min.apply(null, c) : null, hi = c.length ? Math.max.apply(null, c) : null, pos52 = lo != null && hi > lo ? (p.price - lo) / (hi - lo) * 100 : null;
    var nextPay = null; if (q && q.d) q.d.forEach(function (d) { var t = d[0] + 365 * DAY; if (t > Date.now() / 1000 && (!nextPay || t < nextPay.t)) nextPay = { t: t, a: p.qty * d[1] }; });
    function r(l, v, c2) { return '<div class="dr"><span>' + l + '</span><b class="' + (c2 || '') + '">' + v + '</b></div>'; }
    dr.innerHTML = '<button class="x" aria-label="Close" id="pf-dx">×</button><div style="display:flex;align-items:center;gap:16px;margin-top:6px">' + lg(p.symbol, 64) + '<div><div class="mono" style="color:' + col + '">' + (p.type === 'etf' ? 'ETF' : p.type === 'cash' ? 'CASH' : p.yld >= 0.5 ? 'DIVIDEND PAYER' : 'STOCK') + '</div><div class="serif" style="font-size:46px;line-height:1;margin:6px 0 2px">' + esc(p.symbol) + '</div><div style="color:' + MUT + ';font-size:15px">' + esc(p.name) + '</div></div></div>' +
      (p.type === 'cash' ? '' : '<div style="margin:18px 0 4px;display:flex;align-items:baseline;gap:12px"><span class="serif" style="font-size:40px">' + usd(p.price, 2) + '</span><span class="' + cls(p.dayPct) + '">' + pct(p.dayPct, 2, true) + ' today</span></div>' + spark(q, 320, 90, col)) +
      '<div style="margin-top:14px">' + r('Position value', usd(p.value)) + r('Share of portfolio', pct(p.w, 1)) + (p.type === 'cash' ? '' : r('Shares', p.qty.toLocaleString('en-US', { maximumFractionDigits: 4 })) + (p.cost ? r('Average cost', usd(p.cost / p.qty, 2)) + r('Gain / loss', usd(p.value - p.cost) + ' (' + pct(p.ret, 1, true) + ')', cls(p.ret)) : '') + (pos52 != null ? r('1-year range', usd(lo, 2) + ' to ' + usd(hi, 2)) + '<div class="rng"><i style="left:' + pos52.toFixed(0) + '%"></i></div>' : '') +
        (p.yld ? r('Dividend yield', pct(p.yld, 2), 'gd') + r('Yearly income', usd(p.income), 'gd') + (nextPay ? r('Next payment (est.)', MONTHS[new Date(nextPay.t * 1000).getMonth()] + ' ' + new Date(nextPay.t * 1000).getDate() + ' · ' + usd(nextPay.a, 2)) : '') : r('Dividends', 'None in the last year'))) + '</div>';
    dr.classList.add('open'); hydrateHtml(dr); document.getElementById('pf-dx').focus();
    document.getElementById('pf-dx').onclick = closeDrawer;
  }
  function closeDrawer() { var dr = document.getElementById('pf-drawer'); if (dr) dr.classList.remove('open'); }
  var wiredGlobal = false;
  function wireGlobal() {
    if (wiredGlobal) return; wiredGlobal = true;
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.getAttribute && e.target.getAttribute('data-sym') && e.target.tagName !== 'BUTTON') { e.preventDefault(); openDrawer(e.target.getAttribute('data-sym')); } });
    document.addEventListener('mouseover', function (e) {
      var el = e.target.closest && e.target.closest('[data-tipid]'); if (!el) return; var h = TIPS[el.getAttribute('data-tipid')]; if (h) showTip(h, e.clientX, e.clientY);
      var svg = el.ownerSVGElement; if (svg && svg.pauseAnimations && el.classList.contains('pl')) svg.pauseAnimations();
    });
    document.addEventListener('mousemove', function (e) { var t = document.getElementById('pf-tip'); if (t && t.style.display === 'block' && e.target.closest && e.target.closest('[data-tipid]')) { var h = TIPS[e.target.closest('[data-tipid]').getAttribute('data-tipid')]; if (h) showTip(h, e.clientX, e.clientY); } });
    document.addEventListener('mouseout', function (e) { var el = e.target.closest && e.target.closest('[data-tipid]'); if (!el) return; if (e.relatedTarget && el.contains(e.relatedTarget)) return; hideTip(); var svg = el.ownerSVGElement; if (svg && svg.unpauseAnimations) svg.unpauseAnimations(); });
    document.addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest('[data-tipid]'); if (el && TIPS[el.getAttribute('data-tipid')]) { var b = el.getBoundingClientRect(); showTip(TIPS[el.getAttribute('data-tipid')], b.left + b.width / 2, b.top); } });
    document.addEventListener('focusout', hideTip);
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-sym]'); if (el && !e.target.closest('#pf-drawer')) { hideTip(); openDrawer(el.getAttribute('data-sym')); return; }
      var dr = document.getElementById('pf-drawer'); if (dr && dr.classList.contains('open') && !e.target.closest('#pf-drawer')) closeDrawer();
    });
  }
  var MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  /* ---------- background stars ---------- */
  (function () {
    var s = document.getElementById('pf-stars'); if (!s) return;
    var w = 1440, h = 1000, o = '', r = 7;
    function rnd() { r = (r * 16807) % 2147483647; return r / 2147483647; }
    for (var i = 0; i < 150; i++) o += '<circle cx="' + (rnd() * w).toFixed(0) + '" cy="' + (rnd() * h).toFixed(0) + '" r="' + (0.6 + rnd() * 0.8).toFixed(1) + '" fill="' + IV + '" opacity="' + (0.15 + rnd() * 0.45).toFixed(2) + '"/>';
    s.setAttribute('viewBox', '0 0 ' + w + ' ' + h); s.setAttribute('preserveAspectRatio', 'xMidYMid slice'); s.innerHTML = o;
  })();

  /* ---------- demo data (shown until the person has real holdings) ---------- */
  function demoState() {
    var r = 11; function rnd() { r = (r * 16807) % 2147483647; return r / 2147483647; }
    function gauss() { return (rnd() + rnd() + rnd() - 1.5) * 2.6; }
    var N = 252, t0 = Math.floor(Date.now() / 1000) - N * 1.45 * DAY;
    var ts = []; for (var i = 0; i < N; i++) ts.push(Math.floor(t0 + i * 1.45 * DAY));
    function walk(p0, drift, vol, quarterly, amt) {
      var c = [], p = p0; for (var i = 0; i < N; i++) { p = p * (1 + drift + gauss() * vol); c.push(Math.round(p * 100) / 100); }
      var d = [], off = 5 + Math.floor(rnd() * 55), step = quarterly === 2 ? 21 : 63, cnt = quarterly === 2 ? 12 : 4;
      if (quarterly) for (var k = 0; k < cnt; k++) { var ix = off + k * step; if (ix < N) d.push([ts[ix], amt]); }
      return { t: ts, c: c, p: c[N - 1], pc: c[N - 2], d: d };
    }
    var defs = [['NVDA', 'NVIDIA', 'stock', 30, 90, 0.0016, 0.02, 0, 0], ['AAPL', 'Apple', 'stock', 110, 170, 0.0005, 0.012, 1, 0.25], ['MSFT', 'Microsoft', 'stock', 40, 380, 0.0004, 0.011, 1, 0.83], ['VOO', 'Vanguard S&P 500', 'etf', 55, 430, 0.0004, 0.008, 1, 1.8], ['QQQ', 'Invesco QQQ', 'etf', 30, 440, 0.0005, 0.01, 1, 0.65], ['SCHD', 'Schwab US Dividend', 'etf', 600, 26, 0.0002, 0.008, 1, 0.65], ['O', 'Realty Income', 'stock', 260, 52, 0.0001, 0.009, 2, 0.26], ['KO', 'Coca-Cola', 'stock', 120, 58, 0.0002, 0.007, 1, 0.5], ['JEPI', 'JPM Equity Premium Income', 'etf', 220, 54, 0.0001, 0.005, 2, 0.4]];
    var q = {}, hold = [];
    defs.forEach(function (d) { var w = walk(d[4], d[5], d[6], d[7], d[8]); q[d[0]] = { s: d[0], n: d[1], t: w.t, c: w.c, p: w.p, pc: w.pc, d: w.d }; hold.push({ symbol: d[0], name: d[1], asset_type: d[2], qty: d[3], avg_cost: Math.round(w.c[0] * 100) / 100, account_id: 'demo' }); });
    var spy = walk(430, 0.0004, 0.008, 0, 0); q.SPY = { s: 'SPY', n: 'SPDR S&P 500', t: spy.t, c: spy.c, p: spy.p, pc: spy.pc, d: [] };
    hold.push({ symbol: 'CASH', name: 'Cash', asset_type: 'cash', qty: 14200, avg_cost: 1, account_id: 'demo' });
    return { demo: true, holdings: hold, quotes: q, received: [], prefs: { on_payout: true, on_raise: true, on_cut: true, on_exdiv: false, monthly_goal: 800 }, email: '' };
  }

  /* ---------- data loading ---------- */
  function invoke(name, body) {
    return sb.functions.invoke(name, { body: body }).then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function aggregate(rows) {
    var m = {};
    rows.forEach(function (h) {
      var k = h.symbol, x = m[k];
      if (!x) { x = m[k] = { symbol: k, name: h.name || k, asset_type: h.asset_type, qty: 0, costSum: 0, costQty: 0, broker_price: h.broker_price }; }
      x.qty += Number(h.qty); if (h.avg_cost != null && Number(h.avg_cost) > 0) { x.costSum += Number(h.avg_cost) * Number(h.qty); x.costQty += Number(h.qty); }
      if (!x.broker_price) x.broker_price = h.broker_price;
    });
    return Object.keys(m).map(function (k) { var x = m[k]; x.avg_cost = x.costQty ? x.costSum / x.costQty : null; return x; });
  }
  function brokerStatus() { return invoke('snaptrade', { action: 'status' }).catch(function () { return { connected: false }; }); }
  function load() {
    return window.TJ_READY.then(function () {
      sb = window.tj; var sess = window.TJ_SESSION; if (!sb || !sess) return null;
      var uid = sess.user.id;
      return brokerStatus().then(function (st) {
        var stale = true; try { stale = Date.now() - Number(localStorage.getItem('qs_pf_sync_' + uid) || 0) > 12 * 3600e3; } catch (e) { }
        S = { broker: st || {}, uid: uid, email: sess.user.email || '' };
        var pre = st && st.connected && st.status === 'active' && stale ? invoke('portfolio-sync', {}).then(function () { try { localStorage.setItem('qs_pf_sync_' + uid, String(Date.now())); } catch (e) { } }, function (e) { S.syncError = e; }) : Promise.resolve();
        return pre;
      }).then(function () {
        return Promise.all([
          sb.from('portfolio_holdings').select('symbol,name,asset_type,qty,avg_cost,broker_price,account_id,source').then(function (r) { return r.data || []; }),
          sb.from('portfolio_dividends').select('symbol,amount,paid_at').order('paid_at', { ascending: true }).then(function (r) { return r.data || []; }),
          sb.from('dividend_alerts').select('*').maybeSingle().then(function (r) { return r.data; })
        ]);
      }).then(function (x) {
        var rows = x[0]; S.prefs = x[2] || { on_payout: true, on_raise: true, on_cut: true, on_exdiv: false, monthly_goal: null };
        if (!rows.length) { var d = demoState(); d.broker = S.broker; d.uid = S.uid; d.email = S.email; d.prefs = S.prefs.monthly_goal ? S.prefs : Object.assign({}, S.prefs, { monthly_goal: 800 }); S = d; return S; }
        S.demo = false; S.holdings = aggregate(rows); S.received = x[1];
        var syms = S.holdings.filter(function (h) { return h.asset_type !== 'cash'; }).map(function (h) { return h.symbol; }); syms.push('SPY');
        return invoke('market', { action: 'quotes', symbols: syms }).then(function (r) { S.quotes = r.quotes || {}; S.missing = r.missing || []; return S; }, function (e) { S.quotes = {}; S.marketError = e; return S; });
      });
    });
  }

  /* ---------- calculations ---------- */
  function closeAt(t, c, ts) { var lo = 0, hi = t.length - 1, ans = -1; while (lo <= hi) { var mid = (lo + hi) >> 1; if (t[mid] <= ts) { ans = mid; lo = mid + 1; } else hi = mid - 1; } return ans < 0 ? (c.length ? c[0] : null) : c[ans]; }
  function ttm(q) { // dividends per share paid in the last 12 months
    var cut = Date.now() / 1000 - 366 * DAY, s = 0, n = 0, last = null, prev = null;
    (q.d || []).forEach(function (d) { if (d[0] >= cut) { s += d[1]; n++; } });
    var ds = q.d || []; if (ds.length) last = ds[ds.length - 1]; if (ds.length > 1) prev = ds[ds.length - 2];
    return { perShare: s, n: n, last: last, prev: prev };
  }
  function compute() {
    var q = S.quotes, now = Date.now() / 1000, pos = [], total = 0, cost = 0, costBase = 0, day = 0;
    S.holdings.forEach(function (h) {
      var qq = q[h.symbol], cash = h.asset_type === 'cash';
      var price = cash ? 1 : (qq && qq.p) || h.broker_price || h.avg_cost || 0, prev = cash ? 1 : (qq && qq.pc) || price;
      var v = h.qty * price, dd = cash ? 0 : h.qty * (price - prev);
      var dv = qq ? ttm(qq) : { perShare: 0, n: 0, last: null, prev: null };
      var p = { symbol: h.symbol, name: (qq && qq.n && qq.n !== h.symbol ? qq.n : h.name) || h.symbol, type: h.asset_type, qty: h.qty, price: price, value: v, day: dd, dayPct: prev ? (price / prev - 1) * 100 : 0, cost: h.avg_cost != null && !cash ? h.avg_cost * h.qty : null, perShare: dv.perShare, payments: dv.n, last: dv.last, prevPay: dv.prev, yld: price ? dv.perShare / price * 100 : 0, q: qq };
      p.income = cash ? 0 : h.qty * dv.perShare; p.ret = p.cost ? (v / p.cost - 1) * 100 : null;
      p.cls = cash ? 'cash' : p.type === 'etf' ? 'etf' : p.yld >= 0.5 ? 'div' : 'stock';
      pos.push(p); total += v; day += dd; if (p.cost != null) { cost += p.cost; costBase += v; }
    });
    pos.sort(function (a, b) { return b.value - a.value; });
    pos.forEach(function (p) { p.w = total ? p.value / total * 100 : 0; });
    var m = { pos: pos, total: total, day: day, dayPct: total - day ? day / (total - day) * 100 : 0, cost: cost, gain: costBase - cost, retPct: cost ? (costBase / cost - 1) * 100 : null };
    // value series built from today's holdings (what they would have been worth), aligned on SPY dates
    var spy = q.SPY, ser = null;
    if (spy && spy.t && spy.t.length > 20) {
      var T = spy.t, V = new Array(T.length).fill(0), have = 0;
      pos.forEach(function (p) {
        if (p.type === 'cash') { for (var i = 0; i < T.length; i++) V[i] += p.value; return; }
        var qq = p.q; if (qq && qq.t && qq.t.length > 5) { have++; for (var j = 0; j < T.length; j++) V[j] += p.qty * closeAt(qq.t, qq.c, T[j]); } else { for (var k = 0; k < T.length; k++) V[k] += p.value; }
      });
      ser = { t: T, v: V, spy: spy.c };
    }
    m.ser = ser; m.stats = ser ? stats(ser) : null;
    m.income = pos.reduce(function (s, p) { return s + p.income; }, 0);
    var invested = pos.filter(function (p) { return p.type !== 'cash'; }).reduce(function (s, p) { return s + p.value; }, 0);
    m.fwdYield = invested ? m.income / invested * 100 : 0; m.yoc = cost ? m.income / cost * 100 : null;
    return m;
  }
  function startIdx(ser, win) {
    var T = ser.t, now = new Date(), cut;
    if (win === '1M') cut = Date.now() / 1000 - 31 * DAY; else if (win === '3M') cut = Date.now() / 1000 - 92 * DAY; else if (win === 'YTD') cut = new Date(now.getFullYear(), 0, 1).getTime() / 1000; else cut = 0;
    for (var i = 0; i < T.length; i++) if (T[i] >= cut) return i; return 0;
  }
  function stats(ser) {
    var v = ser.v, s = ser.spy, r = [], rs = [];
    for (var i = 1; i < v.length; i++) { if (v[i - 1] > 0 && s[i - 1] > 0) { r.push(v[i] / v[i - 1] - 1); rs.push(s[i] / s[i - 1] - 1); } }
    function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / (a.length || 1); }
    function sd(a) { var m = mean(a); return Math.sqrt(a.reduce(function (x, y) { return x + (y - m) * (y - m); }, 0) / Math.max(1, a.length - 1)); }
    var mr = mean(r), ms = mean(rs), cov = 0, vs = 0; for (var k = 0; k < r.length; k++) { cov += (r[k] - mr) * (rs[k] - ms); vs += (rs[k] - ms) * (rs[k] - ms); }
    var stepsPerYear = r.length / Math.max(0.1, (ser.t[ser.t.length - 1] - ser.t[0]) / (365 * DAY));
    var vol = sd(r) * Math.sqrt(stepsPerYear), peak = v[0], dd = 0; v.forEach(function (x) { if (x > peak) peak = x; if (peak > 0 && x / peak - 1 < dd) dd = x / peak - 1; });
    var ann = mr * stepsPerYear, volS = sd(rs) * Math.sqrt(stepsPerYear);
    return { vol: vol * 100, volSpy: volS * 100, dd: dd * 100, beta: vs ? cov / vs : null, sharpe: vol ? (ann - RF) / vol : null };
  }
  function windowRet(ser, win) { var i = startIdx(ser, win), n = ser.v.length - 1; return { p: ser.v[i] ? (ser.v[n] / ser.v[i] - 1) * 100 : null, s: ser.spy[i] ? (ser.spy[n] / ser.spy[i] - 1) * 100 : null }; }
  function sinceRet(ser, ts) {
    var i = 0; for (var k = 0; k < ser.t.length; k++) { if (ser.t[k] <= ts) i = k; else break; } var n = ser.v.length - 1;
    return ser.t[0] > ts + 10 * DAY ? null : (ser.v[n] / ser.v[i] - 1) * 100;
  }

  /* ---------- dividends ---------- */
  function dividends(m) {
    var now = new Date(), yr = now.getFullYear(), today = now.getTime() / 1000, y0 = new Date(yr, 0, 1).getTime() / 1000;
    var recvBroker = S.received || [], haveBroker = recvBroker.length > 0;
    var month = new Array(12).fill(0), proj = new Array(12).fill(0), events = [], up = [];
    if (haveBroker) recvBroker.forEach(function (d) { var t = new Date(d.paid_at + 'T12:00:00').getTime() / 1000; if (t >= y0) { month[new Date(t * 1000).getMonth()] += Number(d.amount); events.push({ t: t, s: d.symbol, a: Number(d.amount), past: true }); } });
    m.pos.forEach(function (p) {
      if (!p.q || !p.q.d) return;
      p.q.d.forEach(function (d) {
        var t = d[0] + 365 * DAY, a = p.qty * d[1];                                  // same payment next year
        if (t > today && new Date(t * 1000).getFullYear() === yr) { proj[new Date(t * 1000).getMonth()] += a; events.push({ t: t, s: p.symbol, a: a, past: false }); }
        if (t > today && t < today + 31 * DAY) up.push({ t: t, s: p.symbol, a: a, per: d[1], raised: p.last && p.prevPay && p.last[1] > p.prevPay[1] * 1.01 });
        if (!haveBroker && d[0] >= y0 && d[0] <= today) { month[new Date(d[0] * 1000).getMonth()] += a; events.push({ t: d[0], s: p.symbol, a: a, past: true }); }
      });
    });
    var cal = {}, recent = null, mset = {};
    function addCal(t, sym, a) { if (t > today || t < today - 372 * DAY) return; var k = dkey(new Date(t * 1000)); var c = cal[k] = cal[k] || { a: 0, s: [] }; c.a += a; if (c.s.indexOf(sym) < 0) c.s.push(sym); mset[k.slice(0, 7)] = 1; if (t >= today - 30 * DAY && (!recent || t > recent.t || (t === recent.t && a > recent.a))) recent = { t: t, s: sym, a: a }; }
    if (haveBroker) recvBroker.forEach(function (d) { addCal(new Date(d.paid_at + 'T12:00:00').getTime() / 1000, d.symbol, Number(d.amount)); });
    else m.pos.forEach(function (p) { if (p.q && p.q.d) p.q.d.forEach(function (x) { addCal(x[0], p.symbol, p.qty * x[1]); }); });
    var streak = 0, cm = new Date(); if (!mset[cm.getFullYear() + '-' + String(cm.getMonth() + 1).padStart(2, '0')]) cm.setMonth(cm.getMonth() - 1);
    while (mset[cm.getFullYear() + '-' + String(cm.getMonth() + 1).padStart(2, '0')] && streak < 24) { streak++; cm.setMonth(cm.getMonth() - 1); }
    var recvYtd = month.reduce(function (s, x) { return s + x; }, 0);
    up.sort(function (a, b) { return a.t - b.t; });
    var payers = m.pos.filter(function (p) { return p.type !== 'cash' && p.payments > 0; }), nh = m.pos.filter(function (p) { return p.type !== 'cash'; }).length;
    var raised = payers.filter(function (p) { return p.last && p.prevPay && p.last[1] > p.prevPay[1] * 1.01; });
    var bySym = payers.map(function (p) { return { s: p.symbol, v: p.income, cls: p.cls }; }).sort(function (a, b) { return b.v - a.v; });
    return { month: month, proj: proj, events: events, upcoming: up.slice(0, 8), recvYtd: recvYtd, estimated: !haveBroker, payers: payers.length, holdings: nh, raised: raised, bySym: bySym, monthlyRate: m.income / 12, yr: yr, cal: cal, recent: recent, streak: streak };
  }

  var COL = { stock: CY, etf: VIO, div: MINT, cash: GOLD };
  function moneySvg(x, y, sz) {
    var w = sz * 1.5, h = sz * 0.95;
    return '<g pointer-events="none"><circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(sz * 0.93) + '" fill="#F3EEE2"/><rect x="' + f1(x - w / 2) + '" y="' + f1(y - h / 2) + '" width="' + f1(w) + '" height="' + f1(h) + '" rx="' + f1(sz * 0.12) + '" fill="#2FAE74" stroke="#146B45" stroke-width="1.4"/><rect x="' + f1(x - w / 2 + 2.4) + '" y="' + f1(y - h / 2 + 2.4) + '" width="' + f1(w - 4.8) + '" height="' + f1(h - 4.8) + '" rx="' + f1(sz * 0.07) + '" fill="none" stroke="#BFF2D8" stroke-width=".8" opacity=".8"/><circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(h * 0.34) + '" fill="#BFF2D8" stroke="#146B45" stroke-width=".9"/><text x="' + f1(x) + '" y="' + f1(y + h * 0.2) + '" text-anchor="middle" font-size="' + f1(h * 0.52) + '" font-weight="800" fill="#0E5A3A" font-family="Georgia,serif">$</text><circle cx="' + f1(x - w * 0.36) + '" cy="' + f1(y) + '" r="' + f1(sz * 0.07) + '" fill="#BFF2D8"/><circle cx="' + f1(x + w * 0.36) + '" cy="' + f1(y) + '" r="' + f1(sz * 0.07) + '" fill="#BFF2D8"/></g>';
  }
  /* ---------- logos: bundled image files in vendor/logos, ticker letters when there is no file ---------- */
  function lg(sym, px) {
    if (sym === 'CASH') return '<span class="lg has money" style="--s:' + px + 'px"><svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true">' + moneySvg(20, 20, 19) + '</svg></span>';
    var letters = String(sym || '').replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase(), li = window.QSLogoInfo ? window.QSLogoInfo(sym) : null;
    if (!li) return '<span class="lg" style="--s:' + px + 'px">' + esc(letters) + '</span>';
    return '<span class="lg has' + (li.light ? ' lt' : '') + '" style="--s:' + px + 'px"><img src="' + esc(li.src) + '" alt="" loading="lazy" decoding="async" onerror="var s=this.parentNode;s.className=\'lg\';s.textContent=\'' + letters + '\'"></span>';
  }
  function hydrateHtml() { }
  function smooth(pts) { var d = 'M' + f1(pts[0][0]) + ',' + f1(pts[0][1]); for (var i = 1; i < pts.length; i++) { var x0 = pts[i - 1][0], y0 = pts[i - 1][1], x1 = pts[i][0], y1 = pts[i][1], cx = (x0 + x1) / 2; d += ' C' + f1(cx) + ',' + f1(y0) + ' ' + f1(cx) + ',' + f1(y1) + ' ' + f1(x1) + ',' + f1(y1); } return d; }

  /* ---------- performance chart: zoom, pan, drag to highlight ---------- */
  function niceTicks(lo, hi, n) { var span = (hi - lo) || 1, step = Math.pow(10, Math.floor(Math.log10(span / n))), err = span / n / step; if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2; var t = [], v = Math.ceil(lo / step - 1e-9) * step; for (; v <= hi + 1e-9; v += step) t.push(Math.round(v / step) * step); return { t: t, step: step }; }
  function fdate(ts, yr) { return new Date(ts * 1000).toLocaleDateString('en-US', yr ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' }); }
  function sp(v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 1 : d) + '%'; }
  function perfMount(m) {
    var host = document.getElementById('pf-perf'); if (!host || !m.ser) return;
    var ser = m.ser, N = ser.v.length, st = { a: startIdx(ser, 'YTD'), b: N - 1, sel: null, hov: null, drag: null };
    if (N - 1 - st.a < 8) st.a = Math.max(0, N - 60);
    host.innerHTML = '<div class="pc-bar"><div class="pc-seg" id="pc-win">' + ['1M', '3M', 'YTD', '1Y'].map(function (w) { return '<button data-w="' + w + '">' + w + '</button>'; }).join('') + '</div><div class="pc-seg"><button data-z="out" aria-label="Zoom out" title="Zoom out">−</button><button data-z="in" aria-label="Zoom in" title="Zoom in">+</button><button data-z="reset">Reset</button></div></div>' +
      '<div class="pc-sum" id="pc-sum" aria-live="polite"></div><div class="pc-wrap" id="pc-wrap"><svg id="pc-svg" tabindex="0" role="img" aria-label="Chart of your portfolio against the S&amp;P 500. Drag across it to highlight a period. Use plus and minus to zoom and the arrow keys to move."></svg></div>' +
      '<div class="pc-mini" id="pc-mini"><svg id="pc-msvg" aria-hidden="true"></svg></div><div class="pc-hint">Drag across the chart to highlight a period and see the return. Zoom with + / − or Ctrl + scroll. Move the window on the strip below.</div>';
    var $ = function (id) { return document.getElementById(id); }, W = 900, H = 380, M = { l: 56, r: 76, t: 16, b: 30 };
    function clampView() { var len = st.b - st.a; len = Math.max(8, Math.min(N - 1, len)); if (st.a < 0) st.a = 0; if (st.a + len > N - 1) st.a = N - 1 - len; st.b = st.a + len; }
    function zoom(f, c) { var len = st.b - st.a, nl = Math.max(8, Math.min(N - 1, Math.round(len * f))); if (c == null) c = (st.a + st.b) / 2; var fr = len ? (c - st.a) / len : .5; st.a = Math.round(c - fr * nl); st.b = st.a + nl; clampView(); st.sel = null; draw(); }
    function pan(d) { var len = st.b - st.a; st.a += d; st.b = st.a + len; clampView(); draw(); }
    function idxAt(clientX) { var r = $('pc-svg').getBoundingClientRect(), x = (clientX - r.left) / r.width * W, f = (x - M.l) / (W - M.l - M.r); return Math.max(st.a, Math.min(st.b, st.a + Math.round(f * (st.b - st.a)))); }
    function rangeStats(ra, rb) {
      var v = ser.v, sy = ser.spy, you = (v[rb] / v[ra] - 1) * 100, mk = (sy[rb] / sy[ra] - 1) * 100, pk = v[ra], dd = 0, hi = 0, lo = 1e18;
      for (var i = ra; i <= rb; i++) { if (v[i] > pk) pk = v[i]; if (pk > 0 && v[i] / pk - 1 < dd) dd = v[i] / pk - 1; }
      return { you: you, mk: mk, dd: dd * 100, usd: v[rb] - v[ra] };
    }
    function draw() {
      var wrap = $('pc-wrap'); W = Math.max(320, wrap.clientWidth || 900); H = W < 620 ? 300 : 380; M.r = W < 620 ? 80 : 76; M.l = W < 620 ? 46 : 56;
      var a = st.a, b = st.b, n = b - a || 1, v0 = ser.v[a], s0 = ser.spy[a], Y = [], S = [], lo = 0, hi = 0, i;
      for (i = a; i <= b; i++) { var y = (ser.v[i] / v0 - 1) * 100, q = (ser.spy[i] / s0 - 1) * 100; Y.push(y); S.push(q); if (y < lo) lo = y; if (q < lo) lo = q; if (y > hi) hi = y; if (q > hi) hi = q; }
      var pad = (hi - lo) * 0.1 || 1; lo -= pad; hi += pad;
      function X(i) { return M.l + (i - a) / n * (W - M.l - M.r); } function Yp(v) { return M.t + (H - M.t - M.b) * (1 - (v - lo) / (hi - lo)); }
      var step = Math.max(1, Math.floor(n / ((W - M.l - M.r) / 2))), ly = '', ls = '';
      for (i = a; i <= b; i += step) { ly += (ly ? 'L' : 'M') + f1(X(i)) + ',' + f1(Yp(Y[i - a])); ls += (ls ? 'L' : 'M') + f1(X(i)) + ',' + f1(Yp(S[i - a])); }
      if ((b - a) % step) { ly += 'L' + f1(X(b)) + ',' + f1(Yp(Y[n])); ls += 'L' + f1(X(b)) + ',' + f1(Yp(S[n])); }
      var tk = niceTicks(lo, hi, 5), o = '<defs><linearGradient id="pcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + CY + '" stop-opacity=".30"/><stop offset="1" stop-color="' + CY + '" stop-opacity="0"/></linearGradient><linearGradient id="pcs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + VIO + '"/><stop offset=".5" stop-color="' + CY + '"/><stop offset="1" stop-color="' + IV + '"/></linearGradient><filter id="pcf" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="6"/></filter></defs>';
      tk.t.forEach(function (t) { var yy = Yp(t), z = Math.abs(t) < 1e-9; o += '<line x1="' + M.l + '" x2="' + (W - M.r) + '" y1="' + f1(yy) + '" y2="' + f1(yy) + '" stroke="' + IV + '" stroke-opacity="' + (z ? .45 : .09) + '"' + (z ? '' : ' stroke-dasharray="2 5"') + '/><text x="' + (M.l - 10) + '" y="' + f1(yy + 4) + '" text-anchor="end" font-size="12" fill="' + (z ? IV : MUT) + '" font-family="JetBrains Mono">' + (z ? '0%' : sp(t, tk.step < 1 ? 1 : 0)) + '</text>'; });
      var nt = W < 620 ? 4 : 6; for (var k = 0; k <= nt; k++) { var ii = a + Math.round(k * n / nt); o += '<text x="' + f1(X(ii)) + '" y="' + (H - 8) + '" text-anchor="' + (k === 0 ? 'start' : k === nt ? 'end' : 'middle') + '" font-size="12" fill="' + MUT + '" font-family="JetBrains Mono">' + fdate(ser.t[ii], n > 300) + '</text>'; }
      o += '<path d="' + ly + ' L' + f1(X(b)) + ',' + f1(Yp(0)) + ' L' + f1(X(a)) + ',' + f1(Yp(0)) + ' Z" fill="url(#pcg)"/><path d="' + ls + '" fill="none" stroke="' + GOLD + '" stroke-width="2" stroke-dasharray="4 5" opacity=".9"/><path d="' + ly + '" fill="none" stroke="' + CY + '" stroke-width="8" opacity=".6" filter="url(#pcf)"/><path class="gl-line" d="' + ly + '" fill="none" stroke="url(#pcs)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle class="gl-pulse" cx="' + f1(X(b)) + '" cy="' + f1(Yp(Y[n])) + '" r="12" fill="' + CY + '" opacity=".25"/><circle cx="' + f1(X(b)) + '" cy="' + f1(Yp(Y[n])) + '" r="5" fill="' + IV + '" stroke="' + CY + '" stroke-width="2"/>';
      if (st.sel) {
        var sa = Math.min(st.sel[0], st.sel[1]), sb = Math.max(st.sel[0], st.sel[1]), seg = '';
        for (i = sa; i <= sb; i += step) seg += (seg ? 'L' : 'M') + f1(X(i)) + ',' + f1(Yp(Y[i - a])); seg += 'L' + f1(X(sb)) + ',' + f1(Yp(Y[sb - a]));
        o += '<rect x="' + f1(X(sa)) + '" y="' + M.t + '" width="' + f1(Math.max(1, X(sb) - X(sa))) + '" height="' + (H - M.t - M.b) + '" fill="' + CY + '" opacity=".13"/><line x1="' + f1(X(sa)) + '" x2="' + f1(X(sa)) + '" y1="' + M.t + '" y2="' + (H - M.b) + '" stroke="' + CY + '"/><line x1="' + f1(X(sb)) + '" x2="' + f1(X(sb)) + '" y1="' + M.t + '" y2="' + (H - M.b) + '" stroke="' + CY + '"/><path d="' + seg + '" fill="none" stroke="' + CY + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
      }
      // end-of-line tags
      var yE = Yp(Y[n]), sE = Yp(S[n]); if (Math.abs(yE - sE) < 17) { if (yE <= sE) { yE -= 9; sE += 9; } else { yE += 9; sE -= 9; } }
      o += '<text x="' + (W - M.r + 8) + '" y="' + f1(yE + 4) + '" font-size="13" font-weight="700" fill="' + CY + '" font-family="Inter Tight">You ' + sp(Y[n]) + '</text><text x="' + (W - M.r + 8) + '" y="' + f1(sE + 4) + '" font-size="13" font-weight="700" fill="' + GOLD + '" font-family="Inter Tight">S&amp;P ' + sp(S[n]) + '</text>';
      if (st.hov != null) { var h = st.hov, hx = X(h); o += '<line x1="' + f1(hx) + '" x2="' + f1(hx) + '" y1="' + M.t + '" y2="' + (H - M.b) + '" stroke="' + CY + '" stroke-opacity=".8"/><circle cx="' + f1(hx) + '" cy="' + f1(Yp(S[h - a])) + '" r="5" fill="' + GOLD + '"/><circle cx="' + f1(hx) + '" cy="' + f1(Yp(Y[h - a])) + '" r="6" fill="' + IV + '" stroke="' + CY + '" stroke-width="2"/>'; }
      var svg = $('pc-svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('height', H); svg.innerHTML = o;
      // summary
      var ra = st.sel ? Math.min(st.sel[0], st.sel[1]) : a, rb = st.sel ? Math.max(st.sel[0], st.sel[1]) : b, rs = rangeStats(ra, rb), ah = rs.you - rs.mk;
      function box(l, v, c, d) { return '<div class="pc-s"><span>' + l + '</span><b class="' + c + '">' + v + '</b><i>' + d + '</i></div>'; }
      $('pc-sum').innerHTML = '<div class="pc-cap">' + (st.sel ? '<span class="pc-tag">HIGHLIGHTED</span> ' : 'SHOWING ') + fdate(ser.t[ra], true) + ' → ' + fdate(ser.t[rb], true) + (st.sel ? ' <button class="pc-link" data-z="sel">Zoom to this</button><button class="pc-link" data-z="clr">Clear</button>' : '') + '</div><div class="pc-row">' + box('YOU', sp(rs.you), cls(rs.you), usd(rs.usd) + ' on today’s holdings') + box('S&amp;P 500', sp(rs.mk), 'gd', 'The market, same dates') + box('AHEAD OF THE MARKET', sp(ah), cls(ah), ah >= 0 ? 'You beat the S&P here' : 'The S&P did better here') + box('BIGGEST DROP', sp(rs.dd), 'dn', 'Peak to low in this period') + '</div>';
      var wins = $('pc-win').children, cur = null; [].forEach.call(wins, function (bb) { var w = bb.getAttribute('data-w'), ia = startIdx(ser, w); bb.classList.toggle('on', ia === st.a && st.b === N - 1); });
      drawMini();
    }
    function drawMini() {
      var box = $('pc-mini'), w = Math.max(320, box.clientWidth || 900), h = 56, lo = Math.min.apply(null, ser.v), hi = Math.max.apply(null, ser.v), d = '', i, step = Math.max(1, Math.floor(N / (w / 2)));
      for (i = 0; i < N; i += step) d += (d ? 'L' : 'M') + f1(i / (N - 1) * w) + ',' + f1(6 + (h - 12) * (1 - (ser.v[i] - lo) / ((hi - lo) || 1)));
      var x1 = st.a / (N - 1) * w, x2 = st.b / (N - 1) * w, sv = $('pc-msvg'); sv.setAttribute('viewBox', '0 0 ' + w + ' ' + h); sv.setAttribute('height', h);
      sv.innerHTML = '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="' + IV + '" opacity=".04" rx="8"/><path d="' + d + '" fill="none" stroke="' + MUT + '" stroke-width="1.5"/><rect x="0" y="0" width="' + f1(x1) + '" height="' + h + '" fill="#04070D" opacity=".55"/><rect x="' + f1(x2) + '" y="0" width="' + f1(w - x2) + '" height="' + h + '" fill="#04070D" opacity=".55"/><rect id="pm-win" x="' + f1(x1) + '" y="1" width="' + f1(Math.max(6, x2 - x1)) + '" height="' + (h - 2) + '" rx="7" fill="' + CY + '" fill-opacity=".10" stroke="' + CY + '" stroke-width="1.5" style="cursor:grab"/><rect id="pm-l" x="' + f1(x1 - 4) + '" y="12" width="8" height="' + (h - 24) + '" rx="4" fill="' + CY + '" style="cursor:ew-resize"/><rect id="pm-r" x="' + f1(x2 - 4) + '" y="12" width="8" height="' + (h - 24) + '" rx="4" fill="' + CY + '" style="cursor:ew-resize"/>';
    }
    // --- main chart pointer handling
    var svg = $('pc-svg');
    svg.style.touchAction = 'pan-y';
    svg.addEventListener('pointerdown', function (e) { if (e.button) return; var i = idxAt(e.clientX); st.drag = { i0: i }; st.sel = null; try { svg.setPointerCapture(e.pointerId); } catch (x) { } draw(); });
    svg.addEventListener('pointermove', function (e) {
      var i = idxAt(e.clientX);
      if (st.drag) { st.sel = [st.drag.i0, i]; st.hov = null; hideTip(); draw(); return; }
      st.hov = i; draw();
      var v0 = ser.v[st.a], s0 = ser.spy[st.a], y = (ser.v[i] / v0 - 1) * 100, q = (ser.spy[i] / s0 - 1) * 100;
      showTip('<b>' + fdate(ser.t[i], true) + '</b><div class="tr"><span>You</span><b class="' + cls(y) + '">' + sp(y) + '</b></div><div class="tr"><span>S&amp;P 500</span><b class="gd">' + sp(q) + '</b></div><div class="tr"><span>Ahead by</span><b class="' + cls(y - q) + '">' + sp(y - q) + '</b></div><div class="hint">Return since ' + fdate(ser.t[st.a]) + '</div>', e.clientX, e.clientY);
    });
    svg.addEventListener('pointerup', function () { if (st.drag) { if (!st.sel || Math.abs(st.sel[0] - st.sel[1]) < 2) st.sel = null; st.drag = null; draw(); } });
    svg.addEventListener('pointerleave', function () { if (!st.drag) { st.hov = null; hideTip(); draw(); } });
    svg.addEventListener('dblclick', function (e) { zoom(0.5, idxAt(e.clientX)); });
    svg.addEventListener('wheel', function (e) {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(e.deltaY > 0 ? 1.25 : 0.8, idxAt(e.clientX)); }
      else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); pan(Math.round(e.deltaX / 8)); }
    }, { passive: false });
    svg.addEventListener('keydown', function (e) {
      var len = st.b - st.a;
      if (e.key === 'ArrowLeft') { e.preventDefault(); pan(-Math.max(1, Math.round(len / 10))); } else if (e.key === 'ArrowRight') { e.preventDefault(); pan(Math.max(1, Math.round(len / 10))); }
      else if (e.key === '+' || e.key === '=') zoom(0.7); else if (e.key === '-') zoom(1.4); else if (e.key === 'Escape') { st.sel = null; draw(); }
    });
    // --- toolbar + summary buttons
    host.addEventListener('click', function (e) {
      var w = e.target.closest('[data-w]'), z = e.target.closest('[data-z]');
      if (w) { st.a = startIdx(ser, w.getAttribute('data-w')); st.b = N - 1; st.sel = null; clampView(); draw(); }
      if (z) { var k = z.getAttribute('data-z'); if (k === 'in') zoom(0.6); else if (k === 'out') zoom(1.6); else if (k === 'reset') { st.a = startIdx(ser, 'YTD'); st.b = N - 1; st.sel = null; clampView(); draw(); } else if (k === 'clr') { st.sel = null; draw(); } else if (k === 'sel' && st.sel) { var x0 = Math.min(st.sel[0], st.sel[1]), x1 = Math.max(st.sel[0], st.sel[1]); st.a = x0; st.b = x1; st.sel = null; clampView(); draw(); } }
    });
    // --- overview strip: drag the window or its edges
    var msv = $('pc-msvg'), md = null; msv.style.touchAction = 'none';
    function mi(e) { var r = msv.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (N - 1)); }
    msv.addEventListener('pointerdown', function (e) {
      var i = mi(e), id = e.target.id; try { msv.setPointerCapture(e.pointerId); } catch (x) { }
      if (id === 'pm-l') md = { mode: 'l' }; else if (id === 'pm-r') md = { mode: 'r' };
      else if (i >= st.a && i <= st.b) md = { mode: 'move', off: i - st.a, len: st.b - st.a };
      else { var len = st.b - st.a; st.a = i - Math.round(len / 2); st.b = st.a + len; clampView(); st.sel = null; draw(); md = { mode: 'move', off: i - st.a, len: len }; }
    });
    msv.addEventListener('pointermove', function (e) {
      if (!md) return; var i = mi(e); st.sel = null;
      if (md.mode === 'move') { st.a = i - md.off; st.b = st.a + md.len; clampView(); } else if (md.mode === 'l') st.a = Math.min(i, st.b - 8); else st.b = Math.max(i, st.a + 8);
      clampView(); draw();
    });
    msv.addEventListener('pointerup', function () { md = null; });
    var rz = null; window.addEventListener('resize', function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { if (document.getElementById('pc-svg')) draw(); }); });
    clampView(); draw();
  }

  /* ---------- shared UI ---------- */
  function banner() {
    if (!S.demo) return '';
    var conn = S.broker && S.broker.connected;
    return '<div class="pf-banner"><div><b>This is a sample portfolio.</b> <span class="t">' + (conn ? 'Your broker is connected, but no holdings have synced yet.' : 'Connect your broker or add your own holdings to see yours.') + '</span></div><div style="display:flex;gap:10px;flex-wrap:wrap">' + (conn ? '<button class="btn pri" data-act="sync">Sync my holdings</button>' : '<a class="btn pri" href="import.html">Connect your broker</a>') + '<button class="btn" data-act="add">Add holdings by hand</button></div></div>';
  }
  function notes(m) {
    var o = ''; if (S.marketError) o += '<div class="pf-msg">Live prices could not be loaded just now, so values use your broker’s last prices.</div>';
    if (S.missing && S.missing.length) o += '<div class="pf-msg">No price data for: ' + esc(S.missing.slice(0, 8).join(', ')) + '.</div>';
    if (S.syncError) o += '<div class="pf-msg">Your broker sync did not finish. Try again from the Import page.</div>';
    return o;
  }
  function foot() { return '<div class="pf-note mono">' + (S.demo ? 'Sample data. ' : 'Prices can be delayed. ') + 'Not investment advice.</div>'; }
  function dlg() {
    return '<dialog class="pf-dlg" id="pf-add"><form method="dialog" id="pf-addf"><div class="h2" style="font-size:32px">Add holdings</div><label for="pf-sym">TICKER</label><input id="pf-sym" autocomplete="off" placeholder="AAPL"><label for="pf-qty">SHARES</label><input id="pf-qty" inputmode="decimal" placeholder="10"><label for="pf-cost">AVERAGE COST PER SHARE (OPTIONAL)</label><input id="pf-cost" inputmode="decimal" placeholder="150.00"><div class="pf-msg" id="pf-addmsg"></div><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><button type="button" class="btn pri" id="pf-save">Add holding</button><label class="btn" style="margin:0;cursor:pointer">Upload a CSV<input type="file" id="pf-csv" accept=".csv,text/csv" hidden></label><button class="btn" value="cancel">Close</button></div><div class="pf-msg">CSV columns: ticker (or symbol), shares (or quantity), and optionally cost (or average price).</div></form></dialog>';
  }
  var rootWired = false;
  function wire() {
    if (!rootWired) {
      rootWired = true;
      $root.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-act]'); if (!b) return; var act = b.getAttribute('data-act'), d0 = document.getElementById('pf-add');
        if (act === 'add' && d0) { if (d0.showModal) { if (!d0.open) d0.showModal(); } else d0.setAttribute('open', ''); }
        if (act === 'sync') { b.disabled = true; b.textContent = 'Syncing…'; invoke('portfolio-sync', {}).then(function () { try { localStorage.setItem('qs_pf_sync_' + S.uid, String(Date.now())); } catch (x) { } start(true); }, function () { b.disabled = false; b.textContent = 'Sync failed, try again'; }); }
      });
    }
    var d = document.getElementById('pf-add');
    if (!d) return;
    function msg(t, bad) { var m = document.getElementById('pf-addmsg'); m.textContent = t; m.style.color = bad ? VIO : MINT; }
    function saveRows(rows) {
      return sb.from('portfolio_holdings').upsert(rows.map(function (r) { return { user_id: S.uid, account_id: 'manual', symbol: r.symbol, name: r.symbol, asset_type: 'stock', qty: r.qty, avg_cost: r.cost, source: 'manual' }; })).then(function (r) { if (r.error) throw r.error; });
    }
    document.getElementById('pf-save').addEventListener('click', function () {
      var sym = document.getElementById('pf-sym').value.trim().toUpperCase(), qty = parseFloat(document.getElementById('pf-qty').value), cost = parseFloat(document.getElementById('pf-cost').value);
      if (!/^[A-Z0-9.\-]{1,10}$/.test(sym) || !(qty > 0)) { msg('Enter a ticker and a number of shares.', true); return; }
      saveRows([{ symbol: sym, qty: qty, cost: cost > 0 ? cost : null }]).then(function () { msg('Added ' + sym + '.'); document.getElementById('pf-sym').value = ''; document.getElementById('pf-qty').value = ''; document.getElementById('pf-cost').value = ''; start(true); }, function () { msg('Could not save. Run supabase/portfolio.sql first.', true); });
    });
    document.getElementById('pf-csv').addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return; var rd = new FileReader();
      rd.onload = function () {
        var lines = String(rd.result).split(/\r?\n/).filter(Boolean), head = lines.shift().split(',').map(function (h) { return h.trim().toLowerCase().replace(/"/g, ''); });
        function col(names) { for (var i = 0; i < head.length; i++) if (names.indexOf(head[i]) >= 0) return i; return -1; }
        var cs = col(['ticker', 'symbol']), cq = col(['shares', 'quantity', 'qty']), cc = col(['cost', 'average price', 'avg cost', 'average cost', 'price']), rows = [];
        if (cs < 0 || cq < 0) { msg('Could not find ticker and shares columns.', true); return; }
        lines.forEach(function (l) { var p = l.split(',').map(function (x) { return x.trim().replace(/"/g, ''); }), q = parseFloat(p[cq]), c = cc >= 0 ? parseFloat(p[cc]) : NaN, s = (p[cs] || '').toUpperCase(); if (/^[A-Z0-9.\-]{1,10}$/.test(s) && q > 0) rows.push({ symbol: s, qty: q, cost: c > 0 ? c : null }); });
        if (!rows.length) { msg('No valid rows found.', true); return; }
        saveRows(rows).then(function () { msg('Added ' + rows.length + ' holdings.'); start(true); }, function () { msg('Could not save. Run supabase/portfolio.sql first.', true); });
      }; rd.readAsText(f);
    });
  }
  function setSync() { var el = document.getElementById('pf-sync'); if (!el) return; var b = S.broker || {}; el.innerHTML = '<span class="pf-dot"></span>' + (b.connected ? 'BROKER CONNECTED' : 'SIGNED IN'); }
  function dkey(dt) { return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }

  /* ---------- options trades (for the Income and Options tabs) ---------- */
  var SNAMES = { pcs: 'Put credit spread', ccs: 'Call credit spread', pds: 'Put debit spread', cds: 'Call debit spread', ic: 'Iron condor', ifly: 'Iron butterfly', condor: 'Condor', fly: 'Butterfly', bwb: 'Broken-wing butterfly', cal: 'Calendar', dcal: 'Double calendar', diag: 'Diagonal', ddiag: 'Double diagonal', long_call: 'Long call', long_put: 'Long put', short_call: 'Naked call', short_put: 'Naked put', sstrad: 'Short straddle', sstrang: 'Short strangle', lstrad: 'Long straddle', lstrang: 'Long strangle', ratio: 'Ratio spread', covered_call: 'Covered call', csp: 'Cash-secured put', other: 'Other' };
  var OPT = null;
  function loadOptions() {
    if (OPT) return Promise.resolve(OPT);
    var q = sb ? sb.from('trades').select('id,underlying,opened_at,closed_at,strategy,pnl,quantity,status').order('opened_at', { ascending: true }).limit(5000).then(function (r) { return (r && r.data) || []; }, function () { return []; }) : Promise.resolve([]);
    return q.then(function (rows) {
      var demo = false;
      if (!rows.length && S.demo && window.QSDemo) { try { rows = window.QSDemo.build().trades || []; demo = true; } catch (e) { rows = []; } }
      var list = rows.map(function (t) { return { sym: String(t.underlying || '').toUpperCase(), k: t.strategy || 'other', name: SNAMES[t.strategy] || 'Other', o: new Date(t.opened_at), c: t.closed_at ? new Date(t.closed_at) : null, pnl: Number(t.pnl || 0), qty: Number(t.quantity || 1) }; });
      OPT = { demo: demo, list: list }; OPT.st = optStats(list); return OPT;
    });
  }
  function optStats(list) {
    var yr = new Date().getFullYear(), closed = list.filter(function (t) { return t.c; }).sort(function (a, b) { return a.c - b.c; });
    var ytd = closed.filter(function (t) { return t.c.getFullYear() === yr; }), month = new Array(12).fill(0), mN = new Array(12).fill(0);
    ytd.forEach(function (t) { month[t.c.getMonth()] += t.pnl; mN[t.c.getMonth()]++; });
    var sum = function (a) { return a.reduce(function (s, t) { return s + t.pnl; }, 0); };
    var wins = ytd.filter(function (t) { return t.pnl > 0; }).length, by = {}, bySym = {};
    ytd.forEach(function (t) { var b = by[t.name] = by[t.name] || { name: t.name, n: 0, w: 0, pnl: 0 }; b.n++; if (t.pnl > 0) b.w++; b.pnl += t.pnl; var s = bySym[t.sym] = bySym[t.sym] || { s: t.sym, v: 0, n: 0 }; s.v += t.pnl; s.n++; });
    var base = ytd.length >= 5 ? ytd : closed, cum = [], run = 0; base.forEach(function (t) { run += t.pnl; cum.push({ t: t.c, v: run, tr: t }); });
    var gross = ytd.filter(function (t) { return t.pnl > 0; }), lost = ytd.filter(function (t) { return t.pnl < 0; });
    return { closed: closed, ytd: ytd, month: month, mN: mN, ytdPnl: sum(ytd), allPnl: sum(closed), wins: wins, winRate: ytd.length ? wins / ytd.length * 100 : null, open: list.filter(function (t) { return !t.c; }), by: Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.pnl - a.pnl; }), bySym: Object.keys(bySym).map(function (k) { return bySym[k]; }).sort(function (a, b) { return b.v - a.v; }), cum: cum, cumYtd: base === ytd, avgWin: gross.length ? sum(gross) / gross.length : null, avgLoss: lost.length ? sum(lost) / lost.length : null, yr: yr };
  }

  /* ---------- shared bits for the new tabs ---------- */
  var MNAME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function kp(l, v, d, c) { return '<div class="kp ' + (c || '') + '"><span class="mono">' + l + '</span><b>' + v + '</b><i>' + d + '</i></div>'; }
  function sec(title, sub, body, id) { return '<section class="pf-sec"' + (id ? ' id="' + id + '"' : '') + '><div class="top"><div class="h2">' + title + '</div>' + (sub ? mono(sub) : '') + '</div>' + body + '</section>'; }
  function sgn(n, d) { return (n > 0 ? '+' : n < 0 ? '−' : '') + usd(Math.abs(n), d); }

  /* ---------- payday runway: this month's dividends on one glowing line ---------- */
  function runwayData(d) {
    var now = new Date(), y = now.getFullYear(), mo = now.getMonth(), by = {};
    d.events.forEach(function (e) {
      var dt = new Date(e.t * 1000); if (dt.getFullYear() !== y || dt.getMonth() !== mo) return;
      var k = e.s + '|' + dt.getDate() + '|' + (e.past ? 1 : 0), x = by[k] = by[k] || { s: e.s, day: dt.getDate(), a: 0, past: e.past }; x.a += e.a;
    });
    var list = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return a.day - b.day || b.a - a.a; });
    var landed = 0, coming = 0; list.forEach(function (e) { if (e.past) landed += e.a; else coming += e.a; });
    return { list: list, landed: landed, coming: coming, y: y, mo: mo, dim: new Date(y, mo + 1, 0).getDate(), today: now.getDate() };
  }
  function runwayHtml(m, d) {
    var R = runwayData(d), dim = R.dim, lanes = [], LH = 66, o = '';
    function X(day) { return ((day - 0.5) / dim * 100); }
    R.list.forEach(function (e) {
      var x = X(e.day), ln = 0; while (lanes[ln] != null && x - lanes[ln] < 12.5) ln++; lanes[ln] = x; e.ln = ln; e.x = x;
      var tid = 'rw' + e.s + e.day, dt = MONTHS[R.mo] + ' ' + e.day; TIPS[tid] = '<div style="display:flex;align-items:center;gap:10px">' + lg(e.s, 28) + '<div><b>' + esc(e.s) + '</b> dividend</div></div><div class="tr"><span>' + (e.past ? 'Landed' : 'Expected') + '</span><b>' + dt + '</b></div><div class="tr"><span>Amount</span><b class="gd">' + usd(e.a, 2) + '</b></div>' + (e.past ? '' : '<div class="hint">Estimated from last year’s payment</div>');
      o += '<i class="rw-stem' + (e.past ? ' past' : '') + '" style="left:' + x.toFixed(2) + '%;height:' + (30 + ln * LH) + 'px"></i><button class="rw-n' + (e.past ? ' past' : '') + '" data-sym="' + esc(e.s) + '" data-tipid="' + esc(tid) + '" style="left:' + x.toFixed(2) + '%;bottom:' + (68 + ln * LH) + 'px" aria-label="' + esc(e.s + ', ' + (e.past ? 'landed ' : 'expected ') + dt + ', ' + usd(e.a, 2)) + '">' + lg(e.s, 30) + '<span><b>' + usd(e.a, e.a < 100 ? 2 : 0) + '</b><small>' + esc(e.s) + ' · ' + e.day + '</small></span></button>';
    });
    var nl = Math.max(1, lanes.length), H = 110 + nl * LH, ticks = '', tx = X(R.today);
    for (var i = 1; i <= dim; i++) { var maj = i === 1 || i === dim || i % 5 === 0; ticks += '<i class="rw-t' + (maj ? ' maj' : '') + (i <= R.today ? ' done' : '') + '" style="left:' + X(i).toFixed(2) + '%"></i>' + (maj ? '<span class="rw-d" style="left:' + X(i).toFixed(2) + '%">' + i + '</span>' : ''); }
    var track = '<div class="rw-track"><div class="rw-fill" style="width:' + tx.toFixed(2) + '%"></div></div>' + ticks + '<div class="rw-now" style="left:' + tx.toFixed(2) + '%"><span>TODAY</span></div>';
    var empty = R.list.length ? '' : '<div class="rw-empty">No dividends are expected in ' + MNAME[R.mo] + ', based on each holding’s payment history.</div>';
    var head = '<div class="rw-head">' + kp('LANDED', usd(R.landed, 2), 'Paid so far in ' + MNAME[R.mo], 'gd') + kp('ON THE WAY', usd(R.coming, 2), 'Expected by ' + MONTHS[R.mo] + ' ' + dim, '') + kp('PAYDAYS', String(R.list.length), R.list.length ? 'From ' + uniq(R.list.map(function (e) { return e.s; })).length + ' holding' + (uniq(R.list.map(function (e) { return e.s; })).length === 1 ? '' : 's') : 'None this month', 'up') + '</div>';
    return head + '<div class="rw-scroll"><div class="rw" style="height:' + H + 'px">' + o + track + '</div></div>' + empty + '<div class="pf-cap">Gold = landed. Outlined = expected, estimated from the same payment last year. Click a payday for the holding.</div>';
  }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }

  /* ---------- holding rings ---------- */
  function ringHtml(p, i) {
    var col = COL[p.cls] || CY, r = 40, c = 2 * Math.PI * r, f = Math.max(0.012, Math.min(1, p.w / 100)), id = 'hr' + i;
    TIPS[id] = tipHtml(p);
    return '<div class="hr" data-sym="' + esc(p.symbol) + '" data-tipid="' + id + '" tabindex="0" role="button" style="--c:' + col + ';--i:' + i + '" aria-label="' + esc(p.symbol + ', ' + pct(p.w, 1) + ' of portfolio, ' + usd(p.value)) + '">' +
      '<div class="hr-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="' + r + '" class="hr-bg"/><circle cx="50" cy="50" r="' + r + '" class="hr-arc" stroke-dasharray="' + (f * c).toFixed(2) + ' ' + c.toFixed(2) + '" style="--len:' + (f * c).toFixed(2) + ';--c0:' + c.toFixed(2) + '"/></svg>' + lg(p.symbol, 46) + '<em>' + pct(p.w, p.w < 10 ? 1 : 0) + '</em></div>' +
      '<div class="hr-t"><b>' + esc(p.symbol) + '</b><span>' + esc((p.name || '').slice(0, 24)) + '</span></div><div class="hr-v serif">' + usd(p.value) + '</div>' +
      '<div class="hr-m">' + (p.type === 'cash' ? '<span>Cash</span>' : '<span class="' + cls(p.dayPct) + '">' + pct(p.dayPct, 2, true) + ' today</span><span class="' + cls(p.ret) + '">' + (p.ret == null ? 'No cost' : pct(p.ret, 1, true)) + '</span>') + '</div></div>';
  }
  function ringsHtml(list) { return list.map(ringHtml).join(''); }

  /* ---------- glowing line chart (options P&L) ---------- */
  function lineMount(id, pts, opt) {
    var host = document.getElementById(id); if (!host || pts.length < 2) return;
    function draw() {
      var W = Math.max(320, host.clientWidth || 900), H = W < 620 ? 240 : 300, M = { l: W < 620 ? 52 : 64, r: 18, t: 16, b: 30 }, lo = 0, hi = 0;
      pts.forEach(function (p) { if (p.v < lo) lo = p.v; if (p.v > hi) hi = p.v; }); var pad = (hi - lo) * 0.1 || 10; lo -= pad; hi += pad;
      var t0 = pts[0].t.getTime(), t1 = pts[pts.length - 1].t.getTime() || t0 + 1;
      function X(t) { return M.l + (t.getTime() - t0) / ((t1 - t0) || 1) * (W - M.l - M.r); } function Y(v) { return M.t + (H - M.t - M.b) * (1 - (v - lo) / (hi - lo)); }
      var xy = pts.map(function (p) { return [X(p.t), Y(p.v)]; }), path = smooth(xy), tk = niceTicks(lo, hi, 4), o = '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + CY + '" stop-opacity=".28"/><stop offset="1" stop-color="' + CY + '" stop-opacity="0"/></linearGradient><linearGradient id="' + id + 's" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + VIO + '"/><stop offset=".55" stop-color="' + CY + '"/><stop offset="1" stop-color="' + IV + '"/></linearGradient><filter id="' + id + 'f" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="6"/></filter></defs>';
      tk.t.forEach(function (t) { var yy = Y(t), z = Math.abs(t) < 1e-9; o += '<line x1="' + M.l + '" x2="' + (W - M.r) + '" y1="' + f1(yy) + '" y2="' + f1(yy) + '" stroke="' + IV + '" stroke-opacity="' + (z ? .4 : .08) + '"' + (z ? '' : ' stroke-dasharray="2 5"') + '/><text x="' + (M.l - 10) + '" y="' + f1(yy + 4) + '" text-anchor="end" font-size="12" fill="' + MUT + '" font-family="JetBrains Mono">' + sgn(t) + '</text>'; });
      for (var k = 0; k <= 4; k++) { var tt = new Date(t0 + (t1 - t0) * k / 4); o += '<text x="' + f1(X(tt)) + '" y="' + (H - 8) + '" text-anchor="' + (k === 0 ? 'start' : k === 4 ? 'end' : 'middle') + '" font-size="12" fill="' + MUT + '" font-family="JetBrains Mono">' + fdate(tt.getTime() / 1000) + '</text>'; }
      var last = xy[xy.length - 1];
      o += '<path d="' + path + ' L' + f1(last[0]) + ',' + f1(Y(Math.max(lo, 0))) + ' L' + f1(xy[0][0]) + ',' + f1(Y(Math.max(lo, 0))) + ' Z" fill="url(#' + id + 'g)"/><path d="' + path + '" fill="none" stroke="' + CY + '" stroke-width="7" opacity=".55" filter="url(#' + id + 'f)"/><path class="gl-line" d="' + path + '" fill="none" stroke="url(#' + id + 's)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<circle cx="' + f1(last[0]) + '" cy="' + f1(last[1]) + '" r="12" fill="' + CY + '" opacity=".25" class="gl-pulse"/><circle cx="' + f1(last[0]) + '" cy="' + f1(last[1]) + '" r="5" fill="' + IV + '" stroke="' + CY + '" stroke-width="2"/><g id="' + id + 'h"></g>';
      host.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" role="img" aria-label="' + esc(opt.label) + '">' + o + '</svg>';
      var svg = host.querySelector('svg');
      svg.addEventListener('pointermove', function (e) {
        var r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, bi = 0, bd = 1e9; xy.forEach(function (p, i) { var dd = Math.abs(p[0] - x); if (dd < bd) { bd = dd; bi = i; } });
        var p = xy[bi], pt = pts[bi]; document.getElementById(id + 'h').innerHTML = '<line x1="' + f1(p[0]) + '" x2="' + f1(p[0]) + '" y1="' + M.t + '" y2="' + (H - M.b) + '" stroke="' + CY + '" stroke-opacity=".7"/><circle cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" r="6" fill="' + IV + '" stroke="' + CY + '" stroke-width="2"/>';
        showTip(opt.tip(pt), e.clientX, e.clientY);
      });
      svg.addEventListener('pointerleave', function () { var h = document.getElementById(id + 'h'); if (h) h.innerHTML = ''; hideTip(); });
    }
    draw(); var rz; window.addEventListener('resize', function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { if (document.getElementById(id)) draw(); }); });
  }

  /* ---------- monthly bars (income and options) ---------- */
  function barsSvg(rows, o2) {
    // rows: [{a: gold part, b: cyan part (>=0), n: negative part (<=0), p: projected gold (dashed), tip}]
    var W = 900, H = 300, M = { l: 56, r: 12, t: 18, b: 30 }, hi = o2.goal || 0, lo = 0;
    rows.forEach(function (r) { var top = (r.a || 0) + Math.max(0, r.b || 0) + (r.p || 0); if (top > hi) hi = top; var neg = Math.min(0, r.n || 0); if (neg < lo) lo = neg; });
    hi = hi * 1.12 || 10; if (lo < 0) lo *= 1.15;
    function Y(v) { return M.t + (H - M.t - M.b) * (1 - (v - lo) / (hi - lo)); }
    var bw = (W - M.l - M.r) / rows.length, o = '', tk = niceTicks(lo, hi, 4), cur = new Date().getMonth();
    tk.t.forEach(function (t) { var yy = Y(t), z = Math.abs(t) < 1e-9; o += '<line x1="' + M.l + '" x2="' + (W - M.r) + '" y1="' + f1(yy) + '" y2="' + f1(yy) + '" stroke="' + IV + '" stroke-opacity="' + (z ? .35 : .07) + '"/><text x="' + (M.l - 10) + '" y="' + f1(yy + 4) + '" text-anchor="end" font-size="12" fill="' + MUT + '" font-family="JetBrains Mono">' + (t < 0 ? '−' : '') + usd(Math.abs(t)) + '</text>'; });
    rows.forEach(function (r, i) {
      var x = M.l + i * bw + bw * 0.2, w = bw * 0.6, y0 = Y(0), ya = Y(r.a || 0), yb = Y((r.a || 0) + Math.max(0, r.b || 0)), yp = Y((r.a || 0) + Math.max(0, r.b || 0) + (r.p || 0)), id = o2.id + i; TIPS[id] = r.tip;
      o += '<g class="bar" data-tipid="' + id + '"><rect x="' + f1(M.l + i * bw) + '" y="' + M.t + '" width="' + f1(bw) + '" height="' + (H - M.t - M.b) + '" fill="transparent"/>';
      if (r.p) o += '<rect x="' + f1(x) + '" y="' + f1(yp) + '" width="' + f1(w) + '" height="' + f1(Math.max(0, yb - yp)) + '" rx="4" fill="' + GOLD + '" fill-opacity=".08" stroke="' + GOLD + '" stroke-opacity=".7" stroke-dasharray="3 4"/>';
      if (r.b > 0) o += '<rect x="' + f1(x) + '" y="' + f1(yb) + '" width="' + f1(w) + '" height="' + f1(Math.max(0, ya - yb)) + '" rx="4" fill="' + (o2.bcol || CY) + '" filter="url(#' + o2.id + 'gl)"/>';
      if (r.a > 0) o += '<rect x="' + f1(x) + '" y="' + f1(ya) + '" width="' + f1(w) + '" height="' + f1(Math.max(0, y0 - ya)) + '" rx="4" fill="' + GOLD + '" filter="url(#' + o2.id + 'gl)"/>';
      if (r.n < 0) o += '<rect x="' + f1(x) + '" y="' + f1(y0) + '" width="' + f1(w) + '" height="' + f1(Math.max(0, Y(r.n) - y0)) + '" rx="4" fill="' + VIO + '" fill-opacity=".85"/>';
      o += '<text x="' + f1(M.l + i * bw + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="12" fill="' + (i === cur ? IV : MUT) + '" font-family="JetBrains Mono"' + (i === cur ? ' font-weight="700"' : '') + '>' + MONTHS[i] + '</text></g>';
    });
    if (o2.goal) { var gy = Y(o2.goal); o += '<line x1="' + M.l + '" x2="' + (W - M.r) + '" y1="' + f1(gy) + '" y2="' + f1(gy) + '" stroke="' + MINT + '" stroke-width="1.5" stroke-dasharray="6 6" opacity=".85"/><text x="' + (W - M.r) + '" y="' + f1(gy - 8) + '" text-anchor="end" font-size="12" fill="' + MINT + '" font-family="JetBrains Mono">GOAL ' + usd(o2.goal) + '/MO</text>'; }
    return '<div class="bars"><svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + esc(o2.label) + '"><defs><filter id="' + o2.id + 'gl" x="-40%" y="-20%" width="180%" height="140%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' + o + '</svg></div>';
  }

  /* ---------- page: Portfolio ---------- */
  function pagePortfolio() {
    TIPS = {}; var m = compute(), d = dividends(m), ser = m.ser; CUR = { m: m, d: d };
    var wr = ser ? windowRet(ser, 'YTD') : { p: null, s: null }, vs = wr.p != null && wr.s != null ? wr.p - wr.s : null;
    var hero = '<div class="hero"><div><div class="mono">Total value' + (S.demo ? ' · sample' : '') + '</div><div class="hero-v serif">' + usd(m.total) + '</div><div class="hero-c"><span class="pill ' + cls(m.day) + '">' + sgn(m.day) + ' (' + pct(m.dayPct, 2, true) + ') today</span>' + (m.retPct != null ? '<span class="pill ' + cls(m.retPct) + '">' + pct(m.retPct, 1, true) + ' all time</span>' : '') + '</div></div>' +
      '<div class="hero-b">' + (S.broker && S.broker.connected ? '<button class="btn" data-act="sync">Sync now</button>' : '<a class="btn" href="import.html">Connect broker</a>') + '<button class="btn" data-act="add">Add holdings</button><a class="btn pri" href="compare.html">Compare with the greats</a></div></div>' +
      '<div class="kps">' + kp('TOTAL RETURN', pct(m.retPct, 1, true), m.cost ? sgn(m.gain) + ' on your cost' : 'Add your average cost', cls(m.retPct)) + kp('VS S&amp;P 500', vs == null ? '—' : pct(vs, 1, true), 'This year, today’s holdings', cls(vs)) + kp('YEARLY DIVIDENDS', usd(m.income), pct(m.fwdYield, 2) + ' forward yield', 'gd') + kp('HOLDINGS', String(m.pos.filter(function (p) { return p.type !== 'cash'; }).length), d.payers + ' pay dividends', '') + '</div>';
    var srt = '<div class="pc-seg" id="hr-sort" role="group" aria-label="Sort holdings">' + [['value', 'Value'], ['dayPct', 'Today'], ['ret', 'Return'], ['symbol', 'A–Z']].map(function (x, i) { return '<button data-k="' + x[0] + '"' + (i ? '' : ' class="on"') + '>' + x[1] + '</button>'; }).join('') + '</div>';
    $root.innerHTML = banner() + hero + notes(m) +
      (ser ? sec('Performance vs the S&amp;P 500', 'What today’s holdings would have done', '<div id="pf-perf" class="glass"></div>') : '') +
      sec(MNAME[new Date().getMonth()] + ' payday runway', 'Every dividend landing this month', '<div class="glass">' + runwayHtml(m, d) + '</div>') +
      '<section class="pf-sec"><div class="top"><div class="h2">Holding rings</div>' + srt + '</div><div class="pf-cap" style="margin:-2px 0 14px">Each ring fills to that holding’s share of your portfolio. Click one for the full picture.</div><div class="hrs" id="hrs">' + ringsHtml(m.pos) + '</div></section>' + foot() + dlg();
    wire(); setSync(); perfMount(m);
    document.getElementById('hr-sort').addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]'); if (!b) return; var k = b.getAttribute('data-k');
      [].forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
      var list = m.pos.slice().sort(function (a, c) { if (k === 'symbol') return a.symbol.localeCompare(c.symbol); var x = a[k], y = c[k]; if (a.type === 'cash' && k !== 'value') return 1; if (c.type === 'cash' && k !== 'value') return -1; if (x == null) return 1; if (y == null) return -1; return y - x; });
      var box = document.getElementById('hrs'); box.classList.add('resort'); box.innerHTML = ringsHtml(list); requestAnimationFrame(function () { box.classList.remove('resort'); });
    });
  }

  /* ---------- page: Income (dividends + option premium) ---------- */
  function pageIncome() {
    TIPS = {}; var m = compute(), d = dividends(m), o = OPT && OPT.st, goal = Number(S.prefs.monthly_goal) || 0, now = new Date(), cm = now.getMonth(); CUR = { m: m, d: d };
    var om = o ? o.month : new Array(12).fill(0), hasOpt = !!(o && o.closed.length);
    var divYtd = d.recvYtd, optYtd = o ? o.ytdPnl : 0, monthsSoFar = cm + 1;
    var landedNow = d.month[cm], comingNow = d.proj[cm], optNow = om[cm], netNow = landedNow + optNow;
    var gScale = Math.max(goal, landedNow + Math.max(0, optNow) + comingNow, 1);
    function seg(v, c, extra) { return v > 0 ? '<div class="gb-s ' + c + '" style="width:' + (v / gScale * 100).toFixed(2) + '%"' + (extra || '') + '></div>' : ''; }
    var pctGoal = goal ? Math.max(0, netNow) / goal * 100 : null;
    var goalCard = '<div class="goal glass"><div class="goal-top"><div><div class="mono">' + MNAME[cm] + ' income goal</div><div class="goal-v serif">' + sgn(netNow, 0).replace('+', '') + (goal ? '<small> of ' + usd(goal) + '</small>' : '') + '</div></div>' +
      '<div class="goal-p">' + (goal ? '<b class="' + (pctGoal >= 100 ? 'up' : 'gd') + '">' + Math.round(pctGoal) + '%</b><span>' + (pctGoal >= 100 ? 'Goal reached this month' : usd(Math.max(0, goal - netNow)) + ' to go' + (comingNow ? ', ' + usd(comingNow) + ' more dividends expected' : '')) + '</span>' : '<span>Set a monthly goal below to track it here.</span>') + '</div></div>' +
      '<div class="gb" role="img" aria-label="' + esc('This month: ' + usd(landedNow, 2) + ' dividends, ' + sgn(optNow, 2) + ' options' + (goal ? ', goal ' + usd(goal) : '')) + '"><div class="gb-in">' + seg(landedNow, 'div') + seg(Math.max(0, optNow), 'opt') + seg(comingNow, 'exp') + '</div>' + (goal ? '<i class="gb-goal" style="left:' + Math.min(100, goal / gScale * 100).toFixed(2) + '%"><span>GOAL</span></i>' : '') + '</div>' +
      '<div class="gb-key"><span><i class="k div"></i>Dividends landed ' + usd(landedNow, 2) + '</span><span><i class="k opt"></i>Option premium kept ' + sgn(optNow, 2) + '</span><span><i class="k exp"></i>Dividends still expected ' + usd(comingNow, 2) + '</span></div>' +
      (optNow < 0 ? '<div class="pf-msg" style="color:' + VIO + '">Closed option trades are net ' + sgn(optNow, 2) + ' this month, which lowers the total.</div>' : '') +
      '<div class="goal-set"><label class="mono" for="pf-goal">Monthly goal</label><input id="pf-goal" inputmode="decimal" value="' + (goal || '') + '" placeholder="800"><button class="btn" id="pf-goalb">Save goal</button><span class="pf-msg" id="pf-goalm" style="margin:0"></span></div></div>';
    var rows = []; for (var i = 0; i < 12; i++) { var a = d.month[i], b = om[i]; rows.push({ a: a, b: Math.max(0, b), n: Math.min(0, b), p: d.proj[i], tip: '<b>' + MNAME[i] + '</b><div class="tr"><span>Dividends' + (d.estimated && i <= cm ? ' (est.)' : '') + '</span><b class="gd">' + usd(a, 2) + '</b></div>' + (d.proj[i] ? '<div class="tr"><span>Expected dividends</span><b class="gd">' + usd(d.proj[i], 2) + '</b></div>' : '') + '<div class="tr"><span>Options, net</span><b class="' + cls(b) + '">' + sgn(b, 2) + '</b></div><div class="tr"><span>Total</span><b>' + sgn(a + b + d.proj[i], 2) + '</b></div>' }); }
    var tape = d.upcoming.length ? d.upcoming.map(function (u) { var dt = new Date(u.t * 1000); return '<div data-sym="' + esc(u.s) + '" tabindex="0" role="button"><div style="display:flex;align-items:center;justify-content:space-between">' + mono(MONTHS[dt.getMonth()] + ' ' + String(dt.getDate()).padStart(2, '0'), GOLD) + lg(u.s, 34) + '</div><div class="serif" style="font-size:40px;margin-top:8px;line-height:1">' + usd(u.a, 2) + '</div><div style="font-size:16px;font-weight:700;margin-top:8px">' + esc(u.s) + '</div><div style="font-size:14px;color:' + MUT + '">Estimated' + (u.raised ? ', raised last time' : '') + '</div></div>'; }).join('') : '<div style="border:0;color:' + MUT + '">No dividends are expected in the next 30 days, based on each holding’s history.</div>';
    var src = d.bySym.map(function (x) { return { s: x.s, v: x.v, c: COL[x.cls] || GOLD, k: 'Dividends, next 12 months' }; }).concat(o ? o.bySym.filter(function (x) { return x.v > 0; }).map(function (x) { return { s: x.s, v: x.v, c: CY, k: 'Option premium kept, ' + o.yr + ' (' + x.n + ' trade' + (x.n === 1 ? '' : 's') + ')' }; }) : []).sort(function (a, b) { return b.v - a.v; }).slice(0, 12);
    var mx = src.length ? src[0].v : 1;
    var inc = src.map(function (x) { return '<div class="inc" data-sym="' + esc(x.s) + '" tabindex="0" role="button"><span class="incl">' + lg(x.s, 34) + '<span><b>' + esc(x.s) + '</b><small>' + x.k + '</small></span></span><div class="inc-b"><div style="width:' + (x.v / mx * 100).toFixed(0) + '%;background:' + x.c + ';box-shadow:0 0 12px ' + x.c + '"></div></div><span class="serif" style="font-size:26px">' + usd(x.v) + '</span></div>'; }).join('') || '<div style="color:' + MUT + ';padding:12px 0;border-top:1px solid ' + HAIR + '">No income yet from dividends or closed option trades.</div>';
    function tog(k, t, s2) { return '<label class="tog"><span><b>' + t + '</b><span>' + s2 + '</span></span><input type="checkbox" data-k="' + k + '"' + (S.prefs[k] ? ' checked' : '') + '></label>'; }
    var hero = '<div class="hero"><div><div class="mono">Income in ' + now.getFullYear() + (S.demo ? ' · sample' : '') + '</div><div class="hero-v serif gd">' + sgn(divYtd + optYtd).replace('+', '') + '</div><div class="hero-c"><span class="pill gd">' + usd(divYtd) + ' dividends' + (d.estimated ? ' (est.)' : '') + '</span><span class="pill ' + (optYtd >= 0 ? 'cy' : 'dn') + '">' + sgn(optYtd) + ' option premium</span></div></div><div class="hero-b"><a class="btn" href="options.html">Options tab</a><a class="btn" href="import.html">Import trades</a></div></div>' +
      '<div class="kps">' + kp('AVERAGE MONTH', sgn((divYtd + optYtd) / monthsSoFar).replace('+', ''), 'Dividends + options, this year', 'gd') + kp('NEXT 12 MONTHS', usd(m.income), 'Dividends, projected', 'gd') + kp('FORWARD YIELD', pct(m.fwdYield, 2), m.yoc == null ? 'On what you hold today' : pct(m.yoc, 2) + ' yield on cost', '') + kp('OPTIONS WIN RATE', o && o.winRate != null ? pct(o.winRate, 0) : '—', o ? o.ytd.length + ' closed trades this year' : 'No option trades yet', 'cy') + '</div>';
    $root.innerHTML = banner() + (OPT && OPT.demo ? '<div class="pf-msg">Option figures use sample trades until you import yours.</div>' : '') + hero + notes(m) + goalCard +
      sec('Month by month', d.estimated ? 'Dividends estimated from payment history' : 'Dividends from your broker', '<div class="glass">' + barsSvg(rows, { id: 'ib', goal: goal, label: 'Monthly income this year: dividends and option premium' }) + '<div class="gb-key"><span><i class="k div"></i>Dividends</span><span><i class="k opt"></i>Option premium kept</span><span><i class="k exp"></i>Expected dividends</span>' + (rows.some(function (r) { return r.n < 0; }) ? '<span><i class="k neg"></i>Options net loss</span>' : '') + '</div></div>') +
      sec('Landing in the next 30 days', '', '<div class="tape">' + tape + '</div>') +
      sec('Where it comes from', 'Top sources of income', inc) +
      sec('Dividend alerts', S.email ? 'By email to ' + esc(S.email) : 'By email', '<div class="alerts">' + tog('on_payout', 'Payout received', 'The day money lands') + tog('on_raise', 'Dividend raised', 'When a holding increases its payout') + tog('on_cut', 'Dividend cut', 'So you hear it before your balance shows it') + tog('on_exdiv', 'Payment coming up', 'About 3 days before, estimated from the usual schedule') + '<div class="pf-msg" id="pf-almsg"></div></div>') + foot() + dlg();
    wire(); setSync();
    function save(patch, el) {
      if (S.demo) { el.textContent = 'Sample portfolio: this saves once you add your own holdings.'; return; }
      var row = Object.assign({}, S.prefs, patch, { user_id: S.uid, updated_at: new Date().toISOString() });
      return sb.from('dividend_alerts').upsert(row).then(function (r) { if (r.error) { el.textContent = 'Could not save. Run supabase/portfolio.sql first.'; el.style.color = VIO; return false; } S.prefs = Object.assign(S.prefs, patch); el.textContent = 'Saved.'; el.style.color = MINT; return true; });
    }
    [].forEach.call(document.querySelectorAll('input[data-k]'), function (i) { i.addEventListener('change', function () { var p = {}; p[i.getAttribute('data-k')] = i.checked; save(p, document.getElementById('pf-almsg')); }); });
    document.getElementById('pf-goalb').addEventListener('click', function () {
      var v = parseFloat(document.getElementById('pf-goal').value), el = document.getElementById('pf-goalm'); if (!(v > 0)) { el.textContent = 'Enter a dollar amount.'; return; }
      if (S.demo) { S.prefs.monthly_goal = v; pageIncome(); document.getElementById('pf-goalm').textContent = 'Shown for the sample. Saves once you add holdings.'; return; }
      var r = save({ monthly_goal: v }, el); if (r) r.then(function (ok) { if (ok) { pageIncome(); document.getElementById('pf-goalm').textContent = 'Saved.'; } });
    });
  }

  /* ---------- page: Options ---------- */
  function pageOptions() {
    TIPS = {}; var o = OPT && OPT.st, now = new Date();
    if (!o || !OPT.list.length) {
      $root.innerHTML = '<div class="hero"><div><div class="mono">Options</div><div class="hero-v serif" style="font-size:clamp(44px,7vw,80px)">No option trades yet.</div><p style="color:' + MUT + ';font-size:17px;max-width:560px;line-height:1.55">Connect your broker or import a CSV, and your closed trades, win rate and premium show up here and on the Income tab.</p></div><div class="hero-b"><a class="btn pri" href="import.html">Import trades</a><a class="btn" href="dashboard.html">Open the full journal</a></div></div>' + foot(); setSync(); return;
    }
    var pl = o.ytdPnl, rows = []; for (var i = 0; i < 12; i++) rows.push({ b: Math.max(0, o.month[i]), n: Math.min(0, o.month[i]), tip: '<b>' + MNAME[i] + '</b><div class="tr"><span>Net realized</span><b class="' + cls(o.month[i]) + '">' + sgn(o.month[i], 2) + '</b></div><div class="tr"><span>Closed trades</span><b>' + o.mN[i] + '</b></div>' });
    var mxs = Math.max.apply(null, o.by.map(function (b) { return Math.abs(b.pnl); }).concat([1]));
    var strat = o.by.map(function (b) { return '<div class="st-r"><div><b>' + esc(b.name) + '</b><span>' + b.n + ' trade' + (b.n === 1 ? '' : 's') + ' · ' + Math.round(b.w / b.n * 100) + '% won</span></div><div class="inc-b"><div style="width:' + (Math.abs(b.pnl) / mxs * 100).toFixed(0) + '%;background:' + (b.pnl >= 0 ? MINT : VIO) + ';box-shadow:0 0 12px ' + (b.pnl >= 0 ? MINT : VIO) + '"></div></div><span class="serif ' + cls(b.pnl) + '" style="font-size:26px">' + sgn(b.pnl) + '</span></div>'; }).join('') || '<div style="color:' + MUT + '">No trades closed this year yet.</div>';
    var recent = o.closed.slice(-8).reverse().map(function (t) { return '<div class="tr-r">' + lg(t.sym, 34) + '<div><b>' + esc(t.sym) + '</b><span>' + esc(t.name) + (t.qty > 1 ? ' ×' + t.qty : '') + '</span></div><span class="mono">' + fdate(t.c.getTime() / 1000, t.c.getFullYear() !== now.getFullYear()) + '</span><b class="serif ' + cls(t.pnl) + '">' + sgn(t.pnl, 2) + '</b></div>'; }).join('');
    $root.innerHTML = (OPT.demo ? '<div class="pf-banner"><div><b>These are sample trades.</b> <span class="t">Import your trades to see your own numbers.</span></div><a class="btn pri" href="import.html">Import trades</a></div>' : '') +
      '<div class="hero"><div><div class="mono">Options · realized in ' + o.yr + '</div><div class="hero-v serif ' + cls(pl) + '">' + sgn(pl) + '</div><div class="hero-c"><span class="pill cy">' + (o.winRate == null ? '—' : pct(o.winRate, 0)) + ' win rate</span><span class="pill">' + o.ytd.length + ' closed</span><span class="pill">' + o.open.length + ' open</span></div></div><div class="hero-b"><a class="btn" href="import.html">Import trades</a><a class="btn" href="tracker.html">Open positions</a><a class="btn pri" href="dashboard.html">Full journal</a></div></div>' +
      '<div class="kps">' + kp('AVERAGE WIN', o.avgWin == null ? '—' : usd(o.avgWin), 'Per winning trade this year', 'up') + kp('AVERAGE LOSS', o.avgLoss == null ? '—' : sgn(o.avgLoss), 'Per losing trade this year', 'dn') + kp('ALL TIME', sgn(o.allPnl), o.closed.length + ' closed trades', cls(o.allPnl)) + kp('ON THE INCOME TAB', sgn(pl), 'Counted as option premium kept', 'cy') + '</div>' +
      sec('Running P&amp;L', o.cumYtd ? 'Closed trades this year' : 'All closed trades', '<div id="op-line" class="glass"></div>') +
      sec('Month by month', 'Net realized, by close date', '<div class="glass">' + barsSvg(rows, { id: 'ob', bcol: MINT, label: 'Monthly realized options profit and loss' }) + '</div>') +
      sec('By strategy', 'This year', strat) +
      sec('Recent closes', '', '<div class="trs">' + recent + '</div>') + foot();
    setSync();
    lineMount('op-line', o.cum, { label: 'Running total of realized options profit and loss', tip: function (p) { return '<b>' + fdate(p.t.getTime() / 1000, true) + '</b><div class="tr"><span>Running total</span><b class="' + cls(p.v) + '">' + sgn(p.v, 2) + '</b></div><div class="tr"><span>' + esc(p.tr.sym) + ' ' + esc(p.tr.name) + '</span><b class="' + cls(p.tr.pnl) + '">' + sgn(p.tr.pnl, 2) + '</b></div>'; } });
  }


  function pageCompare() {
    var m = compute();
    $root.innerHTML = banner() + '<div class="load mono">Loading the investors…</div>'; 
    invoke('compare-13f', { action: 'board' }).then(function (r) { drawCompare(m, r.investors || []); }, function () { drawCompare(m, null); });
  }
  function drawCompare(m, invs) {
    var have = (invs || []).filter(function (i) { return i.ret != null; });
    var o = banner();
    if (!have.length) {
      $root.innerHTML = o + '<div style="max-width:720px;padding:60px 0"><div class="h2" style="font-size:56px">The investors are on their way.</div><p style="font-size:17px;line-height:1.6;color:' + MUT + '">We build this board from the latest public 13F filings that big investors file with the SEC. The first batch has not loaded yet' + (invs ? '' : ' or could not be reached') + '. Check back soon.</p><p style="margin-top:20px"><a class="btn pri" href="portfolio.html">Back to your portfolio</a></p></div>' + foot() + dlg(); wire(); setSync(); return;
    }
    var counts = {}; have.forEach(function (i) { counts[i.period] = (counts[i.period] || 0) + 1; });
    var period = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || (a < b ? 1 : -1); })[0];
    var ts = new Date(period + 'T23:59:59Z').getTime() / 1000, me = m.ser ? sinceRet(m.ser, ts) : null;
    var spy = (have.filter(function (i) { return i.period === period && i.spy != null; })[0] || {}).spy;
    var rows = have.map(function (i) { return { n: i.name, p: i.manager, r: i.ret, per: i.period, cov: i.coverage, i: i }; });
    if (me != null) rows.push({ n: 'You', p: S.demo ? 'Sample portfolio' : 'Your portfolio', r: me, me: true });
    if (spy != null) rows.push({ n: 'S&amp;P 500', p: 'The market', r: spy });
    rows.sort(function (a, b) { return b.r - a.r; });
    var maxR = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.r); }).concat([1])), rank = rows.map(function (r) { return r.me; }).indexOf(true) + 1;
    var mine = {}; m.pos.forEach(function (p) { mine[p.symbol.replace(/\./g, '-')] = p.value; });
    var lanes = rows.map(function (r) {
      var w = Math.max(2, Math.abs(r.r) / maxR * 100), x = '';
      if (r.i && m.total) { var ov = 0; (r.i.allSyms || []).forEach(function (s) { if (mine[s.s]) ov += mine[s.s]; }); x = '<div class="x">' + (ov ? 'Overlap: ' + Math.round(ov / m.total * 100) + '% of your portfolio is in their top holdings. ' : '') + (r.cov != null && r.cov < 0.85 ? 'Priced ' + Math.round(r.cov * 100) + '% of their portfolio.' : '') + '</div><div class="chips">' + (r.i.top || []).slice(0, 5).filter(function (t) { return t.s; }).map(function (t) { return '<span class="chip">' + lg(t.s, 22) + esc(t.s) + '</span>'; }).join('') + '</div>'; }
      return '<div class="lane' + (r.me ? ' me' : '') + '"><div><div class="n">' + r.n + '</div><div class="p">' + esc(r.p) + '</div></div><div class="track"><div class="fill" style="width:' + w.toFixed(1) + '%' + (r.r < 0 ? ';background:linear-gradient(90deg,rgba(179,157,255,.15),' + VIO + ')' : '') + '"></div></div><div class="r ' + (r.me ? '' : cls(r.r)) + '">' + pct(r.r, 1, true) + '</div>' + x + '</div>';
    }).join('');
    var pd = new Date(period + 'T12:00:00'), pdl = pd.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    $root.innerHTML = o + '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:24px;margin-bottom:34px"><div>' + mono('YOUR PORTFOLIO VS THE GREATS · SINCE ' + pdl.toUpperCase()) + '<div class="serif" style="font-size:clamp(54px,8vw,104px);line-height:.95;margin-top:12px;letter-spacing:-.02em">' + (rank ? 'You’re <span class="gd" style="font-style:italic">#' + rank + '</span><br>of ' + rows.length + '.' : 'The greats,<br>ranked.') + '</div></div><div style="max-width:400px;font-size:16px;line-height:1.55;color:' + MUT + '">Each investor’s latest disclosed stock portfolio, valued from the end of ' + esc(pdl) + ' until today. Yours is today’s holdings over the same window.</div></div>' +
      '<section aria-label="Leaderboard" style="border-bottom:1px solid ' + HAIR + '">' + lanes + '</section>' +
      '<section style="margin-top:44px;border-top:1px solid ' + HAIR + ';padding-top:24px;font-size:15px;line-height:1.6;color:' + MUT + ';max-width:820px">Big investors report their holdings to the SEC every quarter, up to 45 days late, so this is how their last disclosed portfolio performed, not their live trading. We only price their largest positions, and options and non-US holdings are left out.</section>' + foot() + dlg();
    wire(); setSync(); hydrateHtml($root);
  }

  function start(quiet) {
    wireGlobal();
    var k = document.body.dataset.pf;
    if (!quiet) $root.innerHTML = '<div class="load mono">Loading your ' + (k === 'compare' ? 'comparison' : k) + '&hellip;</div>';
    if (!document.querySelector('.pf-aur')) { for (var q = 0; q < 3; q++) { var a = document.createElement('div'); a.className = 'pf-aur a' + q; a.setAttribute('aria-hidden', 'true'); document.body.insertBefore(a, document.body.firstChild); } }
    load().then(function (s) {
      if (!s) { $root.innerHTML = '<div class="load mono">Please sign in.</div>'; return; }
      S.loadedAt = Date.now(); setSync();
      if (k === 'income' || k === 'options') { OPT = null; return loadOptions().then(function () { if (k === 'income') pageIncome(); else pageOptions(); }); }
      if (k === 'portfolio') pagePortfolio(); else pageCompare();
    }).catch(function (e) { console.error(e); $root.innerHTML = '<div class="load mono">Something went wrong loading this page. Please refresh.</div>'; });
  }
  document.addEventListener('DOMContentLoaded', function () { $root = document.getElementById('pf-root'); start(); });
  window.QSPF = { _compute: function () { return compute(); }, _dividends: function (m) { return dividends(m); }, _state: function () { return S; }, _setState: function (x) { S = x; }, _stats: stats, _opt: function () { return OPT; } };
})();
