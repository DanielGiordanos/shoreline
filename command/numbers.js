/* Pravix Command Center · how figures move (Dec 10 2026).
   Daniel: "Is there a way to make the numbers motion look more premium?", then "Across the command center".
   Two motions, one place, for every figure on every tab:
   - A figure that changes rolls only the digits that changed, the way iOS changes a number in place: the old digit leaves and the
     new one arrives, up when the figure rose and down when it fell, with a slight blur and settle. $4,200 → $4,350 moves the
     hundreds and the tens; "$4," stays put.
   - A large figure counts up once, the first time it comes into view in a sign-in, quickly then slowing to its value.
   What it never does:
   - Count a vital sign. Readings roll from the last one written down to the next; a count would show heart rates nobody recorded.
   - Change what the page says. The element's text is the final figure from the first moment; the count and the old digits are
     drawn by the stylesheet alone, so a screen reader, a copy, and every check read the real figure.
   - Move with "Reduce motion" on, in an automated browser unless a check asks for it (window.ccNumMotion), or for a figure that is
     anything but a number with its $, %, k or M.
   The page calls ccNum.scan(root) after each drawing, and ccNum.one(el) for a figure it changes in place. */
(function () {
  'use strict';
  /* which figures: the large ones count up and roll; the rest only roll */
  var BIG = '.cc-stat-value, .cc-now-big, .cc-mo-big';
  var ROLL = BIG + ', .cc-mo-mvamt, .cc-ledger dd, .cc-fl-wardn, .cc-vital dd > b, .cc-count';
  var NEVER_COUNT = '.cc-vital dd > b';
  var COUNT_MS = 650, ROLL_MS = 460, STEP_MS = 28;
  var shown = {}, counted = {}, io = null, timers = [];

  function motion() {
    if (window.ccNumMotion === false) return false;
    if (navigator.webdriver && window.ccNumMotion !== true) return false;
    return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  /* "$15,700", "−$3,500", "11%", "$15.7k", "48": the parts of a figure, or null for anything else */
  var FIG = /^([+−-]?)(\$?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(%|k|M)?$/;
  function parse(t) {
    var m = FIG.exec(t); if (!m) return null;
    var n = parseFloat(m[3].replace(/,/g, '') + (m[4] || ''));
    return { sign: m[1], cur: m[2], n: m[1] === '-' || m[1] === '−' ? -n : n, grouped: m[3].indexOf(',') > -1 || n >= 1000 && m[3].length > 3, dec: m[4] ? m[4].length - 1 : 0, unit: m[5] || '' };
  }
  function format(p, n) {
    var a = Math.abs(n), s = a.toLocaleString('en-US', { minimumFractionDigits: p.dec, maximumFractionDigits: p.dec, useGrouping: p.grouped });
    return (n < 0 ? '\u2212' : p.sign === '+' && n > 0 ? '+' : '') + p.cur + s + p.unit;
  }
  function plain(el) { return el.childNodes.length === 1 && el.firstChild.nodeType === 3 || el.classList.contains('cc-num-done'); }
  /* a figure's name across drawings: its own id, else its section's id, the vital it belongs to, and its place there */
  function keyOf(el) {
    if (el.id) return el.id;
    var a = el.parentElement && el.parentElement.closest('[id]'), k = el.closest('[data-k]');
    var list = a ? a.querySelectorAll(ROLL) : [], i = [].indexOf.call(list, el);
    return (a ? a.id : '') + '|' + (k ? k.getAttribute('data-k') : '') + '|' + i;
  }

  /* ── the count, drawn over the real figure. A section that draws itself again mid-count hands the count to its new figure ── */
  var active = {};
  function dress(el, A, show) {
    if (!el.classList.contains('cc-num-count')) { el.style.setProperty('--num-ink', getComputedStyle(el).color); el.classList.add('cc-num-count'); }
    el.setAttribute('data-num-show', show); A.show = show;
  }
  function undress(el) { if (!el) return; el.classList.remove('cc-num-count'); el.removeAttribute('data-num-show'); }
  function count(el, key, final) {
    var p = parse(final); if (!p || !el.isConnected) return;
    var A = active[key] = { el: el, final: final, t0: 0, p: p };
    dress(el, A, format(p, 0));
    function frame(t) {
      if (active[key] !== A) return;
      if (!A.t0) A.t0 = t;
      var x = Math.min(1, (t - A.t0) / COUNT_MS), e = 1 - Math.pow(1 - x, 4);      /* fast, then slowing to the figure */
      var cur = A.el;
      if (cur.isConnected && cur.textContent !== A.final) { undress(cur); delete active[key]; return; }
      if (cur.isConnected) dress(cur, A, format(p, p.n * e));
      if (x < 1) requestAnimationFrame(frame); else { undress(cur); delete active[key]; }
    }
    requestAnimationFrame(frame);
  }
  function watch(el, key, final) {
    if (!('IntersectionObserver' in window)) { counted[key] = 1; count(el, key, final); return; }
    if (!io) io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io.unobserve(e.target);
        var k = e.target.getAttribute('data-num-key');
        if (k && !counted[k] && e.target.isConnected) { counted[k] = 1; count(e.target, k, e.target.textContent); }
      });
    }, { threshold: 0.6 });
    el.setAttribute('data-num-key', key); io.observe(el);
  }

  /* ── the roll: each changed character, aligned from the right, with the old one drawn leaving ── */
  function roll(el, before, after, up) {
    var h = document.createDocumentFragment(), n = after.length, m = before.length, order = 0, spans = [];
    for (var i = 0; i < n; i++) {
      var ch = after.charAt(i), j = m - (n - i), old = j >= 0 ? before.charAt(j) : '';
      if (ch === old) { h.appendChild(document.createTextNode(ch)); continue; }
      var s = document.createElement('span'); s.className = 'cc-num-r ' + (up ? 'is-up' : 'is-down');
      if (old) s.setAttribute('data-o', old);
      var inner = document.createElement('span'); inner.className = 'cc-num-n'; inner.textContent = ch; s.appendChild(inner);
      spans.push(s); h.appendChild(s);
    }
    /* the rightmost digit moves first, like a counter turning over */
    for (var k = spans.length - 1; k >= 0; k--) spans[k].style.setProperty('--num-d', (order++ * STEP_MS) + 'ms');
    el.replaceChildren(h); el.classList.add('cc-num-done');
    var t = setTimeout(function () { if (el.isConnected && el.textContent === after) { el.textContent = after; } el.classList.remove('cc-num-done'); }, ROLL_MS + order * STEP_MS + 80);
    timers.push(t);
  }

  function one(el) {
    if (!el || !plain(el)) return;
    var final = el.textContent, key = keyOf(el), prev = shown[key];
    shown[key] = final;
    if (!motion()) return;
    var A = active[key];
    if (A) { if (A.final === final) { A.el = el; dress(el, A, A.show); return; } undress(A.el); delete active[key]; }
    if (!counted[key] && (prev === undefined || prev === final) && el.matches(BIG) && !el.matches(NEVER_COUNT) && parse(final)) { watch(el, key, final); return; }
    counted[key] = 1;
    if (prev === undefined || prev === final) return;
    var a = parse(prev), b = parse(final);
    if (el.matches(NEVER_COUNT) && !(a && b)) return;      /* a vital rolls only from one reading to another */
    roll(el, prev, final, a && b ? b.n >= a.n : true);
  }
  function scan(root) { if (!root) return; [].forEach.call(root.querySelectorAll(ROLL), one); }
  function reset() { shown = {}; counted = {}; active = {}; timers.forEach(clearTimeout); timers = []; if (io) { io.disconnect(); io = null; } }

  window.ccNum = { scan: scan, one: one, reset: reset, parse: parse, format: format, state: function () { return { shown: Object.assign({}, shown), counted: Object.keys(counted) }; } };
})();
