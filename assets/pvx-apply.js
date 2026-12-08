/* Pravix · what the hospital's published settings change on a page (cc2, Dec 8 2026 — Command Center, hospital and
   navigation). assets/pvx-config.js reads the settings; this file puts them on the page it is loaded in.
   - Hospital: the logo in the top bar (and on client check-in, the family tracker and the form-verification page),
     its name (the logo's text alternative) and the name and address in the shared footer. A page has a logo for dark
     bars and one for light bars; when only one was published, it is used for both.
   - Top bar: the order of the app links and which ones sit in More. Each page's own top bar code reads the two lists
     (pvxConfig.list('nav.bar.order' / 'nav.bar.more')); this file only asks it to lay the bar out again on a change.
   - Announcement: one line under the top bar of every staff page that has the shared top bar. Staff only (it is not in
     the public copy), gone at its end time, and for the two calmer tones each person can dismiss it for their session.
   Nothing here runs unless a setting is published: with none, every page is exactly what it was. This file never
   throws and never blocks a page; anything it can't find on a page is left alone.
   Loaded after assets/pvx-config.js by assets/pvx-appearance.js (every staff page), by Yakuri's shell, and by the pages
   without a sign-in. */
(function () {
  'use strict';
  if (window.pvxApply) return;
  var doc = document, watching = null, timer = 0, annTimer = 0, last = '[null,null]';
  function cfg() { return window.pvxConfig || null; }
  function isMap(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function text(v, max) { return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : ''; }
  function all(sel) { try { return [].slice.call(doc.querySelectorAll(sel)); } catch (e) { return []; } }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) {} return null; }

  /* ── the hospital's logo ── */
  var DARK = 'nav.topnav img.logo-dark, .brand img.vca.drk';
  var LIGHT = 'nav.topnav img.logo-light, .brand img.vca.lite';
  var ONE = 'header.top .brand img.vca:not(.drk):not(.lite), img.hdr-logo';   /* check-in and the tracker have one picture: the surface behind it decides */
  function lin(c) { c = c / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function onDark(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(n).backgroundColor || ''); if (!m) continue;
      var p = m[1].split(',').map(parseFloat); if (p.length > 3 && p[3] < 0.5) continue;
      return 0.2126 * lin(p[0]) + 0.7152 * lin(p[1]) + 0.0722 * lin(p[2]) < 0.4;
    }
    return true;
  }
  function relayout() { try { if (window.pvxTopbar && pvxTopbar.layout) pvxTopbar.layout(); } catch (e) {} }
  function setLogo(img, url, name) {
    if (!('pvx0' in img.dataset)) { img.dataset.pvx0 = img.getAttribute('src') || ''; img.dataset.pvxAlt0 = img.getAttribute('alt') || ''; }
    if (url) {
      if (img.getAttribute('src') !== url) { img.addEventListener('load', relayout, { once: true }); img.src = url; }
      img.dataset.pvxLogo = '1';
    } else if (img.dataset.pvxLogo) {
      delete img.dataset.pvxLogo; img.addEventListener('load', relayout, { once: true }); img.src = img.dataset.pvx0;
    }
    if (img.dataset.pvxAlt0) { var alt = name || img.dataset.pvxAlt0; if (img.getAttribute('alt') !== alt) img.alt = alt; }
  }
  function css() {
    if (doc.getElementById('pvx-apply-css')) return;
    var st = doc.createElement('style'); st.id = 'pvx-apply-css';
    st.textContent = 'img[data-pvx-logo]{max-width:min(240px,46vw)!important;object-fit:contain}'
      /* the announcement: one flat strip under the top bar, in the page's flow (it pushes the page down, it never covers it) */
      + '.pvx-ann{box-sizing:border-box;display:flex;align-items:center;gap:10px;flex:none;width:100%;min-height:44px;margin:0;'
      + 'padding:6px max(16px,env(safe-area-inset-right,0px)) 6px max(16px,env(safe-area-inset-left,0px));text-align:left;'
      + 'font:600 0.875rem/1.35 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,"Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:0;'
      + 'background:#E6ECF8;color:#1A2F6B}'
      + '.pvx-ann[data-tone="warning"]{background:#FFF1CC;color:#5C3A00}'
      + '.pvx-ann[data-tone="critical"]{background:#FBE3E3;color:#8A0F14}'
      + 'body.dark .pvx-ann,html[data-theme="dark"] .pvx-ann{background:#0F2E3A;color:#D8F3F8}'
      + 'body.dark .pvx-ann[data-tone="warning"],html[data-theme="dark"] .pvx-ann[data-tone="warning"]{background:#3A2E0A;color:#FBE9A6}'
      + 'body.dark .pvx-ann[data-tone="critical"],html[data-theme="dark"] .pvx-ann[data-tone="critical"]{background:#4A1512;color:#FFD9D3}'
      + '.pvx-ann>svg{flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}'
      + '.pvx-ann>p{flex:1 1 auto;min-width:0;margin:0;padding:0;font:inherit;color:inherit;overflow-wrap:anywhere}'
      + '.pvx-ann>button{all:unset;box-sizing:border-box;flex:none;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;margin:-6px -10px -6px 0;border-radius:10px;color:inherit;cursor:pointer}'
      + '.pvx-ann>button svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}'
      + '.pvx-ann>button:focus-visible{outline:2px solid currentColor;outline-offset:-6px}'
      + '@media (hover:hover){.pvx-ann>button:hover{background:rgba(127,127,127,.18)}}'
      + '@media print{.pvx-ann{display:none!important}}'
      + '@media (forced-colors:active){.pvx-ann{border-bottom:1px solid CanvasText}}';
    (doc.head || doc.documentElement).appendChild(st);
  }
  function logos(c, name) {
    var d = c.get('hospital.logo_dark', null), l = c.get('hospital.logo_light', null);
    if (!d && !l && !name && !doc.querySelector('img[data-pvx0]')) return false;    /* nothing published and nothing to put back: the page isn't touched */
    css();
    var slots = all(DARK).map(function (i) { return [i, d || l]; }).concat(all(LIGHT).map(function (i) { return [i, l || d]; }))
      .concat(all(ONE).map(function (i) { return [i, onDark(i) ? (d || l) : (l || d)]; }));
    slots.forEach(function (s) {
      var img = s[0], v = s[1], now = v ? c.assetNow(v) : null;
      if (!v || now) { setLogo(img, now, name); return; }
      setLogo(img, img.dataset.pvxLogo ? img.getAttribute('src') : null, name);    /* keep what is there while the picture is fetched */
      c.asset(v).then(function (url) { if (url && img.isConnected) setLogo(img, url, name); });
    });
    return !!(d || l);
  }

  /* ── the shared footer: the hospital's full name, then its address before " · Managed by …" ── */
  function footer(full, addr) {
    if (!full && !addr && !doc.querySelector('footer.site-footer strong[data-pvx0]')) return;
    all('footer.site-footer .footer-text, footer.site-footer .footer-left').forEach(function (box) {
      var st = box.querySelector('strong'); if (!st) return;
      if (!('pvx0' in st.dataset)) st.dataset.pvx0 = st.textContent;
      var want = full || st.dataset.pvx0; if (st.textContent !== want) st.textContent = want;
      for (var n = st.nextSibling; n; n = n.nextSibling) {
        if (n.nodeType !== 3 || !/\S/.test(n.nodeValue)) continue;
        if (n.__pvx0 === undefined) n.__pvx0 = n.nodeValue;
        var cut = n.__pvx0.indexOf('·'), head = cut < 0 ? n.__pvx0 : n.__pvx0.slice(0, cut), tail = cut < 0 ? '' : n.__pvx0.slice(cut);
        var next = addr ? /^\s*/.exec(head)[0] + addr + /[\s ]*$/.exec(head)[0] + tail : n.__pvx0;
        if (n.nodeValue !== next) n.nodeValue = next;
        break;
      }
    });
  }

  /* ── the announcement ── */
  var ICON = { info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5M12 7.6v.2', warning: 'M12 4 2.8 19.5h18.4zM12 10v4.2M12 16.8v.2', critical: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7.5v5.5M12 16v.2' };
  function annKey(v) { return [v.text, v.tone, v.until || ''].join('\u0001'); }
  function announcement(c) {
    var v = c.get('announce.banner', null), nav = doc.querySelector('nav.topnav'), el = doc.getElementById('pvxAnnouncement');
    var msg = isMap(v) ? text(v.text, 200) : '', tone = isMap(v) && (v.tone === 'warning' || v.tone === 'critical') ? v.tone : 'info';
    var end = isMap(v) && v.until ? Date.parse(v.until) : NaN, left = isNaN(end) ? Infinity : end - Date.now();
    clearTimeout(annTimer);
    var show = !!msg && !!nav && left > 0 && !(tone !== 'critical' && ss('pvx:ann:x') === annKey(v));
    if (!show) { if (el) el.remove(); return !!msg && left > 0; }
    if (left !== Infinity) annTimer = setTimeout(run, Math.min(left + 250, 2147000000));   /* it goes at its end time, without a reload */
    css();
    if (!el) {
      el = doc.createElement('div'); el.id = 'pvxAnnouncement'; el.className = 'pvx-ann'; el.setAttribute('aria-label', 'Announcement');
      var NS = 'http://www.w3.org/2000/svg', svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
      svg.appendChild(doc.createElementNS(NS, 'path')); el.appendChild(svg); el.appendChild(doc.createElement('p'));
    }
    if (el.previousElementSibling !== nav) nav.insertAdjacentElement('afterend', el);
    el.dataset.tone = tone; el.setAttribute('role', tone === 'critical' ? 'alert' : 'status');
    el.firstChild.firstChild.setAttribute('d', ICON[tone]);
    var p = el.querySelector('p'); if (p.textContent !== msg) p.textContent = msg;
    var x = el.querySelector('button');
    if (tone === 'critical') { if (x) x.remove(); }
    else if (!x) {
      x = doc.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Dismiss announcement');
      var NS2 = 'http://www.w3.org/2000/svg', s2 = doc.createElementNS(NS2, 'svg'), p2 = doc.createElementNS(NS2, 'path');
      s2.setAttribute('viewBox', '0 0 14 14'); s2.setAttribute('aria-hidden', 'true'); p2.setAttribute('d', 'M3 3l8 8M11 3l-8 8'); s2.appendChild(p2); x.appendChild(s2);
      x.addEventListener('click', function () { var cur = cfg() && cfg().get('announce.banner', null); if (isMap(cur)) ss('pvx:ann:x', annKey(cur)); run(); });
      el.appendChild(x);
    }
    return true;
  }

  /* ── one pass over the page ── */
  function run() {
    var c = cfg(); if (!c || !doc.body) return;
    try {
      var name = text(c.get('hospital.name', ''), 60), full = text(c.get('hospital.full_name', ''), 120), addr = text(c.get('hospital.address', ''), 160);
      var any = logos(c, name);
      footer(full, addr);
      var ann = announcement(c);
      var nav = JSON.stringify([c.list('nav.bar.order', null), c.list('nav.bar.more', null)]);
      if (nav !== last) { last = nav; relayout(); }
      watch(!!(name || full || addr || any || ann));
    } catch (e) {}
  }
  /* pages that draw their header again (the tracker, the form-verification page, Flow's footer) get the settings again.
     Only while a setting is in use: with none published, nothing is watched. */
  function watch(on) {
    if (on && !watching && window.MutationObserver) {
      watching = new MutationObserver(function () { if (!timer) timer = setTimeout(function () { timer = 0; run(); }, 200); });
      watching.observe(doc.documentElement, { childList: true, subtree: true });
    } else if (!on && watching) { watching.disconnect(); watching = null; }
  }

  doc.addEventListener('pvx-config', run);
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { setTimeout(run, 60); }); } catch (e) {}   /* a page that follows the device picks its logo again */
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', run);
  addEventListener('load', function () { run(); setTimeout(run, 1500); });
  run();
  window.pvxApply = { run: run, version: 'cc2' };
})();
