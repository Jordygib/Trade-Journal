/* Adds Portfolio / Dividends / Compare links to the older Options-era pages. */
(function () {
  var nav = document.querySelector('.hdr-nav'); if (!nav || nav.querySelector('a[href="portfolio.html"]')) return;
  var first = nav.querySelector('a'); if (!first) return;
  var st = first.getAttribute('style') || '';
  var base = st.replace(/box-shadow:[^;]*;?/g, '').replace(/font-weight:\s*\d+/, 'font-weight: 600').replace(/color:\s*#[0-9A-Fa-f]+/, 'color: #E8C468');
  var html = [['portfolio.html', 'Portfolio'], ['dividends.html', 'Dividends'], ['compare.html', 'Compare']].map(function (x) { return '<a href="' + x[0] + '" style="' + base + '">' + x[1] + '</a>'; }).join('') + '<span aria-hidden="true" style="width:1px;height:20px;background:#21304A;margin:0 6px;flex:none"></span>';
  nav.insertAdjacentHTML('afterbegin', html);
})();
