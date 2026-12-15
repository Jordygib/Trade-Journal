/* Bundled company logos (vendor/logos). QS_LOGO_MAP: ticker -> file name; '|l' means the logo needs a light disc behind it.
   ETFs use their fund issuer's logo. Tickers not listed here show their letters instead. */
(function () {
  if (window.QS_LOGO_MAP) return;
  var s = document.currentScript, src = s && s.src ? s.src : '';
  window.QS_LOGO_BASE = src ? src.replace(/[^\/]*$/, '') + 'logos/' : 'vendor/logos/';
  window.QS_LOGO_MAP = {"AAPL":"AAPL","ABBV":"ABBV","ABNB":"ABNB","ABT":"ABT","ACN":"ACN","ADBE":"ADBE","ADI":"ADI","ADM":"ADM","ADP":"ADP","AEP":"AEP","AFL":"AFL","AGG":"BLK","AGNC":"AGNC","ALL":"ALL","AMD":"AMD","AMGN":"AMGN","AMT":"AMT","AMZN":"AMZN","ANET":"ANET","APH":"APH","APO":"APO","ARCC":"ARCC","ARM":"ARM","ASML":"ASML","AVGO":"AVGO","AXP":"AXP","BA":"BA","BABA":"BABA","BAC":"BAC","BKNG":"BKNG","BLK":"BLK","BMY":"BMY","BRK-B":"BRK-B|l","BSX":"BSX","BTI":"BTI","BX":"BX","C":"C","CAG":"CAG","CAT":"CAT","CB":"CB","CCI":"CCI","CDNS":"CDNS","CHD":"CHD","CL":"CL","CLX":"CLX","CMCSA":"CMCSA","CME":"CME","COF":"COF","COIN":"COIN","COP":"COP","COST":"COST","CPB":"CPB","CRM":"CRM","CRWD":"CRWD","CSCO":"CSCO","CSX":"CSX","CVS":"CVS","CVX":"CVX","D":"D","DDOG":"DDOG","DE":"DE","DELL":"DELL","DFS":"DFS","DGRO":"BLK","DHR":"DHR","DIA":"STT","DIS":"DIS","DKNG":"DKNG","DLR":"DLR","DOW":"DOW","DUK":"DUK","DVY":"BLK","ED":"ED","EEM":"BLK","EFA":"BLK","ELV":"ELV","EMR":"EMR|l","ENB":"ENB","EPD":"EPD","EQIX":"EQIX","ET":"ET","ETN":"ETN","F":"F","FDX":"FDX","FI":"FI","GD":"GD","GE":"GE","GILD":"GILD","GIS":"GIS","GLD":"STT","GM":"GM","GOOG":"GOOG","GOOGL":"GOOGL","GS":"GS","HD":"HD","HDV":"BLK","HON":"HON","HOOD":"HOOD","HPQ":"HPQ","HSY":"HSY","IBM":"IBM","ICE":"ICE","IEFA":"BLK","IEMG":"BLK","IJH":"BLK","IJR":"BLK","INTC":"INTC","INTU":"INTU","ISRG":"ISRG","ITOT":"BLK","ITW":"ITW","IVV":"BLK","IWM":"BLK","JEPI":"JPM","JEPQ":"JPM","JNJ":"JNJ","JPM":"JPM","K":"K","KHC":"KHC","KKR":"KKR","KLAC":"KLAC","KMB":"KMB","KMI":"KMI","KO":"KO","LCID":"LCID","LIN":"LIN","LLY":"LLY","LMT":"LMT","LOW":"LOW","LRCX":"LRCX","LYB":"LYB","MA":"MA","MAIN":"MAIN","MCD":"MCD","MCK":"MCK","MDLZ":"MDLZ","MDT":"MDT","MET":"MET","META":"META","MMC":"MMC","MMM":"MMM","MO":"MO","MPW":"MPW","MRK":"MRK","MS":"MS","MSFT":"MSFT","MSTR":"MSTR","MU":"MU","NEE":"NEE","NET":"NET","NFLX":"NFLX","NIO":"NIO","NKE":"NKE","NLY":"NLY","NOW":"NOW","NSC":"NSC|l","NVDA":"NVDA","NVO":"NVO","O":"O","OKE":"OKE","ORCL":"ORCL","PANW":"PANW","PEG":"PEG","PEP":"PEP","PFE":"PFE","PG":"PG","PGR":"PGR","PINS":"PINS","PLD":"PLD","PLTR":"PLTR","PM":"PM","PNC":"PNC","PRU":"PRU","PSA":"PSA|l","PYPL":"PYPL","QCOM":"QCOM","QQQ":"IVZ","QQQM":"IVZ","RBLX":"RBLX","REGN":"REGN","RIVN":"RIVN","ROKU":"ROKU","RTX":"RTX","SBUX":"SBUX","SCHA":"SCHW","SCHB":"SCHW","SCHD":"SCHW","SCHF":"SCHW","SCHG":"SCHW","SCHW":"SCHW","SCHX":"SCHW","SCHY":"SCHW","SHOP":"SHOP","SHW":"SHW","SJM":"SJM","SLV":"BLK","SMCI":"SMCI","SNAP":"SNAP","SNOW":"SNOW","SNPS":"SNPS","SO":"SO","SOFI":"SOFI","SPG":"SPG","SPGI":"SPGI","SPLG":"STT","SPOT":"SPOT","SPY":"STT","SPYD":"STT","SPYG":"STT","SPYV":"STT","SQ":"SQ","SRE":"SRE","STAG":"STAG","SYK":"SYK","T":"T","TFC":"TFC","TGT":"TGT","TJX":"TJX","TLT":"BLK","TMO":"TMO","TROW":"TROW","TRV":"TRV","TSLA":"TSLA","TSM":"TSM","TXN":"TXN","UBER":"UBER","UNH":"UNH","UNP":"UNP","UPS":"UPS","USB":"USB","V":"V","VICI":"VICI","VRTX":"VRTX","VZ":"VZ","WBA":"WBA","WFC":"WFC","WM":"WM","WMT":"WMT","WPC":"WPC|l","WY":"WY|l","XEL":"XEL|l","XLE":"STT","XLF":"STT","XLI":"STT","XLK":"STT","XLP":"STT","XLRE":"STT","XLU":"STT","XLV":"STT","XLY":"STT","XOM":"XOM","XYZ":"XYZ","ZM":"ZM","ZTS":"ZTS"};
  window.QSLogoInfo = function (sym) { var k = String(sym || '').trim().toUpperCase().replace(/^\$/, '').replace(/[.\/]/g, '-'), v = window.QS_LOGO_MAP[k]; if (!v) return null; var p = v.split('|'); return { src: window.QS_LOGO_BASE + p[0] + '.png', light: p[1] === 'l' }; };
})();

/* Company logos next to tickers, from the bundled vendor/logos folder. Any element with class "qs-logo" and data-sym gets a logo, with a lettered badge as fallback. */
(function () {
  var INDEX = { SPX: 'S&P', XSP: 'S&P', NDX: 'NDX', RUT: 'RUT', DJI: 'DOW', VIX: 'VIX', SPXW: 'S&P', RUTW: 'RUT', NDXP: 'NDX', DXY: 'DXY' };
  var PAL = ['#38BDF8', '#57E3B5', '#C792EA', '#E0AF68', '#9ECE6A', '#F7A8C0', '#8FD6E8', '#D8B25A'];
  var bad = {};
  function color(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return PAL[h % PAL.length]; }
  function badge(el, sym) {
    var t = INDEX[sym] || sym.replace(/[^A-Z]/g, '').slice(0, sym.length > 3 ? 2 : 3);
    el.textContent = t; el.style.background = INDEX[sym] ? 'linear-gradient(135deg,#38BDF8,#D8B25A)' : color(sym);
    el.style.fontSize = (t.length > 2 ? 7 : 8) * (el.offsetWidth ? el.offsetWidth / 20 : 1) + 'px';
  }
  function paint(el) {
    var sym = String(el.getAttribute('data-sym') || '').trim().toUpperCase().replace(/^\$/, '');
    if (el.__sym === sym) return; el.__sym = sym; el.innerHTML = ''; el.style.background = '';
    if (!sym) return;
    if (INDEX[sym] || bad[sym]) return badge(el, sym);
    var li = window.QSLogoInfo && window.QSLogoInfo(sym);
    if (!li) return badge(el, sym);
    var img = new Image(); img.alt = ''; img.decoding = 'async';
    img.onload = function () { if (el.__sym === sym) { el.innerHTML = ''; el.style.background = li.light ? '#F3EEE2' : '#0E1726'; el.style.boxShadow = 'inset 0 0 0 1px rgba(243,238,226,.18)'; el.appendChild(img); } };
    img.onerror = function () { bad[sym] = 1; if (el.__sym === sym) badge(el, sym); };
    badge(el, sym);
    img.src = li.src;
  }
  function css() {
    if (document.getElementById('qs-logo-css')) return;
    var s = document.createElement('style'); s.id = 'qs-logo-css';
    s.textContent = '.qs-logo{display:inline-flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;margin-right:7px;border-radius:50%;overflow:hidden;vertical-align:middle;background:#121C2C;color:#05090C;font:800 8px Barlow,system-ui,sans-serif;letter-spacing:-.02em;line-height:1;box-shadow:0 0 0 1px rgba(255,255,255,.08)}' +
      '.qs-logo img{width:100%;height:100%;object-fit:contain;padding:2px;box-sizing:border-box;display:block}.qs-logo.lg{width:28px;height:28px;margin-right:10px}.qs-logo.sm{width:16px;height:16px;margin-right:5px}' +
      '.qs-symwrap{display:inline-flex;align-items:center;white-space:nowrap}';
    document.head.appendChild(s);
  }
  function scan(root) { (root || document).querySelectorAll('.qs-logo[data-sym]').forEach(paint); }
  function start() {
    css(); scan();
    new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === 'attributes' && m.target.classList && m.target.classList.contains('qs-logo')) { paint(m.target); return; } m.addedNodes && m.addedNodes.forEach(function (n) { if (n.nodeType !== 1) return; if (n.classList.contains('qs-logo')) paint(n); else if (n.querySelectorAll) scan(n); }); }); })
      .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-sym'] });
  }
  if (document.readyState !== 'loading') start(); else document.addEventListener('DOMContentLoaded', start);
  window.QSLogos = { scan: scan };
})();
