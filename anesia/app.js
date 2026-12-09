/* cc6 · Watch (view only): ?watch=1 shows a record exactly as the team sees it, for the owner's Command Center (Pulse).
   Nothing can be pressed, typed or dragged, and the page writes nothing anywhere: not the record, not the treatment sheet,
   not that someone is watching (presence), not this browser's storage. It scrolls, and the minutes per column can change.
   This listener is first on the page, so the apps' own key and click handlers never see an event. */
(function () {
  if (!/(?:^\?|&)watch=1(?:&|$)/.test(location.search)) return;
  window.ANESIA_WATCH = true; document.documentElement.classList.add('an-watch');
  var OK = '[data-zoom]', SCROLL = /^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|PageUp|PageDown|Home|End| )$/;
  var told = 0, up = function (m) { try { if (parent !== window) parent.postMessage(m, location.origin); } catch (e) { } };
  var awake = function () { var t = Date.now(); if (t - told > 2000) { told = t; up({ anesia: 'watch-awake' }); } };   /* the Command Center's idle lock counts this as use */
  var stop = function (e) { var t = e.target, ok = t && t.closest && t.closest(OK);
    if (ok && (e.type === 'click' || e.type === 'pointerdown' || e.type === 'pointerup' || e.type === 'mousedown' || e.type === 'mouseup')) return;
    e.stopImmediatePropagation(); if (e.cancelable && e.type !== 'pointerdown' && e.type !== 'touchstart' && e.type !== 'touchmove') e.preventDefault(); };
  ['click', 'dblclick', 'auxclick', 'contextmenu', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dragstart', 'drop', 'paste', 'cut', 'beforeinput', 'input', 'change', 'submit', 'keyup', 'keypress'].forEach(function (t) {
    addEventListener(t, stop, { capture: true, passive: false });
  });
  addEventListener('keydown', function (e) {
    awake(); e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); up({ anesia: 'watch-close' }); return; }
    if (e.key === 'Tab') { e.preventDefault(); up({ anesia: 'watch-tab', back: e.shiftKey }); return; }   /* focus goes back to the Command Center's controls */
    if (!SCROLL.test(e.key) || e.metaKey || e.ctrlKey || e.altKey) e.preventDefault();   /* the arrows and page keys still scroll */
  }, true);
  ['pointerdown', 'wheel', 'touchstart'].forEach(function (t) { addEventListener(t, awake, { capture: true, passive: true }); });
  addEventListener('focusin', function (e) { var t = e.target; if (t && t !== document.body && t.blur && !(t.closest && t.closest(OK))) t.blur(); }, true);
})();
/* PVX-CTX n201 (n204: checked options) - one Pravix context menu (HIG Context menus; claude/hig-audit-context-menus.md).
   Shared by Flow and Anesia. Self-contained: it injects its own styles on first use.
   PvxCtx.open({items, x, y | anchor, label, preview, onClose}) -> opens a menu
     items: [{label, act(), danger, sub:[items], disabled}, {sep:1}, ...]; falsy entries are dropped (context menus hide);
       n207: {disabled:true} shows the item dimmed and inert (pull-downs keep the same items, HIG The menu bar)
     - destructive items always end the menu, after a separator; at most one level of submenu
     - no title and no keyboard shortcuts; arrow keys, Home/End, Return, Esc; focus returns to the item
     - on a phone (under 600 px) it is an action sheet from the bottom with Cancel
     - preview (HTML) shows above the commands, over a dimmed screen (touch and hold)
   PvxCtx.bind(selector, build(el) -> {items, preview, label} | null, {holdMs, touchOnly, holdPreview})
     right-click / Control-click / two-finger click / the keyboard's context-menu key, plus touch and hold */
(function () {
  if (window.PvxCtx) return;
  var CSS = [
    '.pvx-cx{position:fixed;inset:0;z-index:100000;-webkit-tap-highlight-color:transparent}',
    '.pvx-cx.dim{background:rgba(6,10,22,.42);animation:pvxCxFade .16s ease both}',
    '.pvx-cx-panel{position:absolute;display:flex;flex-direction:column;gap:8px;width:max-content;min-width:220px;max-width:min(320px,calc(100vw - 16px));transform-origin:var(--ox,0) var(--oy,0);animation:pvxCxIn .16s cubic-bezier(.2,.8,.2,1) both}',
    '.pvx-cx-pv{padding:12px 14px;border-radius:14px;background:#1A2438;color:#EEF3F8;border:1px solid rgba(255,255,255,.10);box-shadow:0 18px 40px rgba(0,0,0,.35);font:600 .9375rem/1.35 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif}',
    '.pvx-cx-pv small{display:block;margin-top:2px;font-weight:500;font-size:.8125rem;opacity:.72}',
    '.pvx-cx-list{display:flex;flex-direction:column;padding:5px;border-radius:14px;background:#1A2438;border:1px solid rgba(255,255,255,.10);box-shadow:0 18px 40px rgba(0,0,0,.35);overflow-y:auto;overscroll-behavior:contain;max-height:calc(100vh - 16px)}',
    '.pvx-cx-list button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;min-height:36px;padding:7px 12px;border-radius:9px;color:#EEF3F8;cursor:pointer;font:500 .875rem/1.25 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;white-space:nowrap}',
    '.pvx-cx-list button .l{flex:1;overflow:hidden;text-overflow:ellipsis}',
    '.pvx-cx-list button .c{flex:none;opacity:.6;font-size:1rem;line-height:1}',
    '.pvx-cx-list button .k{flex:none;width:16px;height:16px;fill:none;stroke:#38BDD2;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}',
    '.pvx-cx-list button:hover,.pvx-cx-list button:focus-visible{background:rgba(56,189,210,.16);outline:none}',
    '.pvx-cx-list button:active{filter:brightness(.88)}',
    '.pvx-cx-list button.danger{color:#FF6B6B}',
    '.pvx-cx-list button.off{opacity:.42;cursor:default}.pvx-cx-list button.off:hover{background:none}',
    '.pvx-cx-list button.back{font-weight:700}',
    '.pvx-cx-list [role=separator]{height:1px;margin:4px 6px;background:rgba(255,255,255,.12);flex:none}',
    'body:not(.dark) .pvx-cx-list,body:not(.dark) .pvx-cx-pv{background:#FFFFFF;border-color:rgba(15,23,42,.10);box-shadow:0 18px 40px rgba(15,23,42,.18)}',
    'body:not(.dark) .pvx-cx-list button,body:not(.dark) .pvx-cx-pv{color:#14181F}',
    'body:not(.dark) .pvx-cx-list button.danger{color:#D92B22}',
    'body:not(.dark) .pvx-cx-list [role=separator]{background:rgba(15,23,42,.10)}',
    '@media (pointer:coarse){.pvx-cx-list button{min-height:44px}}',
    '.pvx-cx.sheet .pvx-cx-panel{left:8px!important;right:8px;top:auto!important;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:auto;max-width:none;min-width:0;transform-origin:50% 100%;animation-name:pvxCxUp}',
    '.pvx-cx.sheet .pvx-cx-list{max-height:62vh}',
    '.pvx-cx.sheet .pvx-cx-list button{justify-content:center;min-height:48px;font-size:1.0625rem}',
    '.pvx-cx-cancel{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:14px;background:#1A2438;border:1px solid rgba(255,255,255,.10);color:#EEF3F8;font:700 1.0625rem/1 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;cursor:pointer}',
    'body:not(.dark) .pvx-cx-cancel{background:#FFFFFF;border-color:rgba(15,23,42,.10);color:#14181F}',
    '.pvx-cx-cancel:focus-visible{outline:2px solid #38BDD2;outline-offset:2px}',
    '.pvx-cx.out{opacity:0;transition:opacity .12s ease}',
    '.pvx-cx-lift{scale:1.02;transition:scale .16s ease}',
    '@keyframes pvxCxIn{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}',
    '@keyframes pvxCxUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}',
    '@keyframes pvxCxFade{from{opacity:0}to{opacity:1}}',
    '@media (prefers-reduced-motion:reduce){.pvx-cx-panel,.pvx-cx.dim{animation:none}.pvx-cx-lift{scale:none}}',
    '@media (forced-colors:active){.pvx-cx-list,.pvx-cx-pv,.pvx-cx-cancel{border:1px solid CanvasText}}'
  ].join('\n');
  var cur = null, lastOpen = 0;
  function css() { if (document.getElementById('pvx-ctx-css')) return; var s = document.createElement('style'); s.id = 'pvx-ctx-css'; s.textContent = CSS; document.head.appendChild(s); }
  function rmo() { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(items) {
    var a = [], d = [];
    (items || []).forEach(function (i) {
      if (!i) return; if (i.sep) { a.push(i); return; }
      if (i.sub) { i = Object.assign({}, i, { sub: norm(i.sub) }); if (!i.sub.length) return; }
      (i.danger ? d : a).push(i);
    });
    if (d.length) { a.push({ sep: 1 }); a = a.concat(d); }
    var out = []; a.forEach(function (i) { if (i.sep && (!out.length || out[out.length - 1].sep)) return; out.push(i); });
    while (out.length && out[out.length - 1].sep) out.pop();
    return out;
  }
  function focusEl(el) { if (!el) return; try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
  function close(back) {
    if (!cur) return; var c = cur; cur = null;
    document.removeEventListener('keydown', c.key, true); window.removeEventListener('resize', c.away); window.removeEventListener('wheel', c.sc, true); window.removeEventListener('touchmove', c.sc, true);
    if (c.lift) c.lift.classList.remove(c.liftCls);
    c.root.classList.add('out'); setTimeout(function () { c.root.remove(); }, rmo() ? 0 : 130);
    if (c.onClose) try { c.onClose(); } catch (e) { }
    if (back !== false && c.anchor && c.anchor.isConnected) focusEl(c.anchor);
  }
  function open(o) {
    close(false); css();
    var items = norm(o.items);
    if (!items.length) return null;
    var phone = window.innerWidth < 600;
    var root = document.createElement('div');
    root.className = 'pvx-cx' + (phone ? ' sheet dim' : '') + (o.preview && !phone ? ' dim' : '');
    var panel = document.createElement('div'); panel.className = 'pvx-cx-panel';
    root.appendChild(panel);
    if (o.preview) { var pv = document.createElement('div'); pv.className = 'pvx-cx-pv'; pv.setAttribute('aria-hidden', 'true'); pv.innerHTML = o.preview; panel.appendChild(pv); }
    var list = document.createElement('div'); list.className = 'pvx-cx-list'; list.setAttribute('role', 'menu'); list.setAttribute('aria-label', o.label || 'Actions');
    panel.appendChild(list);
    var cancel = null;
    if (phone) { cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'pvx-cx-cancel'; cancel.textContent = 'Cancel'; panel.appendChild(cancel); }
    var c = { root: root, panel: panel, list: list, anchor: o.anchor || null, onClose: o.onClose, lift: o.lift || null, liftCls: o.liftClass || 'pvx-cx-lift', stack: [] };
    function draw(level, title) {
      var h = '';
      if (title) h += '<button type="button" role="menuitem" class="back" data-back="1"><span class="c" aria-hidden="true">‹</span><span class="l">' + esc(title) + '</span></button><div role="separator"></div>';
      level.forEach(function (it, i) {
        if (it.sep) { h += '<div role="separator"></div>'; return; }
        var ck = it.checked !== undefined;   /* n204: an option can show a checkmark (the current choice) */
        h += '<button type="button" role="' + (ck ? 'menuitemradio' : 'menuitem') + '"' + (ck ? ' aria-checked="' + !!it.checked + '"' : '') + ' data-i="' + i + '"' + ((it.danger || it.disabled) ? ' class="' + (it.danger ? 'danger' : '') + (it.disabled ? ' off' : '') + '"' : '') + (it.disabled ? ' aria-disabled="true"' : '') + (it.sub ? ' aria-haspopup="menu"' : '') + '>' + (ck ? '<svg class="k" viewBox="0 0 24 24" aria-hidden="true"' + (it.checked ? '' : ' style="visibility:hidden"') + '><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : '') + '<span class="l">' + esc(it.label) + '</span>' + (it.sub ? '<span class="c" aria-hidden="true">›</span>' : '') + '</button>';
      });
      list.innerHTML = h; list.scrollTop = 0; c.level = level;
      focusEl(list.querySelector('button[data-i]:not([aria-disabled])') || list.querySelector('button'));
    }
    function enter(it) { c.stack.push(c.level); draw(it.sub, it.label); }
    function back() { if (!c.stack.length) return false; draw(c.stack.pop(), null); return true; }
    function pick(btn) {
      if (btn.hasAttribute('data-back')) { back(); return; }
      var it = c.level[+btn.getAttribute('data-i')]; if (!it || it.disabled) return;
      if (it.sub) { enter(it); return; }
      close(false); var a = c.anchor;
      try { it.act && it.act(); } finally { setTimeout(function () { var f = document.activeElement; if ((!f || f === document.body) && a && a.isConnected) focusEl(a); }, 0); }
    }
    list.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; e.stopPropagation(); pick(b); });
    if (cancel) cancel.addEventListener('click', function (e) { e.stopPropagation(); close(true); });
    root.addEventListener('pointerdown', function (e) { if (e.target === root) { e.preventDefault(); e.stopPropagation(); close(true); } });
    root.addEventListener('click', function (e) { if (e.target === root) { e.stopPropagation(); close(true); } });
    root.addEventListener('contextmenu', function (e) { e.preventDefault(); if (e.target === root) close(true); });
    c.key = function (e) {
      if (!cur || cur !== c) return;
      var bs = [].slice.call(list.querySelectorAll('button')); if (cancel) bs.push(cancel);
      var i = bs.indexOf(document.activeElement), n = null;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
      if (e.key === 'Tab') { e.preventDefault(); close(true); return; }
      if (e.key === 'ArrowDown') n = (i + 1) % bs.length; else if (e.key === 'ArrowUp') n = (i - 1 + bs.length) % bs.length;
      else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = bs.length - 1;
      else if (e.key === 'ArrowRight') { var b = document.activeElement; if (b && b.getAttribute('aria-haspopup')) { e.preventDefault(); pick(b); } return; }
      else if (e.key === 'ArrowLeft') { if (back()) e.preventDefault(); return; }
      if (n !== null) { e.preventDefault(); e.stopPropagation(); focusEl(bs[n]); }
    };
    c.away = function () { close(false); };
    c.sc = function (e) { if (cur === c && !(e.target && e.target.nodeType === 1 && c.panel.contains(e.target))) close(false); };
    document.body.appendChild(root);
    cur = c; lastOpen = Date.now();
    if (c.lift) c.lift.classList.add(c.liftCls);
    draw(items, null);
    if (!phone) {
      var W = window.innerWidth, H = window.innerHeight, pw = panel.offsetWidth, ph = panel.offsetHeight, x, y, ox = '0', oy = '0';
      if (o.anchor && (o.x == null || o.y == null)) {
        var r = o.anchor.getBoundingClientRect();
        x = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), W - pw - 8); ox = '50%';
        if (r.bottom + 8 + ph <= H - 8 || r.top - 8 - ph < 8) { y = Math.min(r.bottom + 8, H - ph - 8); oy = '0'; } else { y = r.top - 8 - ph; oy = '100%'; }
      } else {
        x = o.x; y = o.y;
        if (x + pw > W - 8) { x = Math.max(8, x - pw); ox = '100%'; }
        if (y + ph > H - 8) { y = Math.max(8, y - ph); oy = '100%'; }
      }
      panel.style.left = Math.round(x) + 'px'; panel.style.top = Math.round(Math.max(8, y)) + 'px';
      panel.style.setProperty('--ox', ox); panel.style.setProperty('--oy', oy);
      list.style.maxHeight = (H - 16 - (o.preview ? panel.querySelector('.pvx-cx-pv').offsetHeight + 8 : 0)) + 'px';
    }
    document.addEventListener('keydown', c.key, true);
    window.addEventListener('resize', c.away); window.addEventListener('wheel', c.sc, { capture: true, passive: true }); window.addEventListener('touchmove', c.sc, { capture: true, passive: true });   /* a scroll by the person closes it; programmatic smooth scrolls don't */
    return c;
  }
  function editable(t) { return !!(t && t.closest && t.closest('input,textarea,select,[contenteditable=""],[contenteditable=true]')); }
  function bind(sel, build, opt) {
    opt = opt || {};
    function show(el, e, how) {
      var o = build(el, how); if (!o || !o.items) return false;
      var m = open(Object.assign({ anchor: el }, o, how === 'hold' ? { x: null, y: null, preview: opt.holdPreview ? o.preview : null, lift: o.lift === undefined ? el : o.lift } : how === 'key' ? { x: null, y: null, preview: null } : { x: e.clientX, y: e.clientY, preview: null, lift: null }));
      return !!m;
    }
    document.addEventListener('contextmenu', function (e) {
      if (editable(e.target)) return;
      var el = e.target.closest && e.target.closest(sel); if (!el) return;
      if (opt.skip && opt.skip(el, e)) return;
      if (Date.now() - lastOpen < 700 && cur) { e.preventDefault(); return; }   /* a touch hold already opened it */
      var how = (!e.clientX && !e.clientY) ? 'key' : 'click';
      if (show(el, e, how)) e.preventDefault();
    }, true);
    var t = 0, sx = 0, sy = 0, eat = 0;
    function clear() { clearTimeout(t); t = 0; }
    document.addEventListener('pointerdown', function (e) {
      clear(); if (e.button > 0 || editable(e.target)) return;
      if (opt.touchOnly && e.pointerType === 'mouse') return;
      var el = e.target.closest && e.target.closest(sel); if (!el) return;
      if (opt.skip && opt.skip(el, e)) return;
      sx = e.clientX; sy = e.clientY;
      t = setTimeout(function () {
        t = 0; if (cur && Date.now() - lastOpen < 700) return; if (opt.beforeHold) try { opt.beforeHold(el); } catch (x) { }
        if (show(el, e, 'hold')) { eat = Date.now(); try { if (navigator.vibrate && matchMedia('(pointer:coarse)').matches) navigator.vibrate(6); } catch (x) { } }
      }, opt.holdMs || 500);
    }, true);
    document.addEventListener('pointermove', function (e) { if (t && (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8)) clear(); }, { passive: true, capture: true });
    ['pointerup', 'pointercancel', 'dragstart'].forEach(function (k) { document.addEventListener(k, function (e) { clear(); if (k === 'dragstart' && cur && Date.now() - lastOpen < 1500) close(false); }, true); });
    document.addEventListener('click', function (e) { if (eat && Date.now() - eat < 900) { eat = 0; e.preventDefault(); e.stopPropagation(); } }, true);
  }
  window.PvxCtx = { open: open, close: close, bind: bind, isOpen: function () { return !!cur; } };
})();
/* PVX-KEYS n207 - the Keyboard shortcuts sheet, shared by Flow and Anesia (HIG The menu bar; claude/hig-audit-menu-bar.md).
   A web app can't put its commands in the Mac menu bar, so this sheet does the menu bar's other job: it lists every
   shortcut, by group, next to the command it runs. Self-contained: it injects its own styles on first use.
   PvxKeys.bind(groups())        -> "?" opens / closes the sheet (not while typing, not over another dialog or menu)
   PvxKeys.open(groups(), from)  -> opens it; ✕ Close, Esc, Command-Period or ? closes it (n211: a view-only sheet closes with ✕, not Done) and focus returns to `from`
   PvxKeys.cap(keys)             -> keycap HTML for ['alt','V'], ['mod','K'] (Mac: ⌥ ⌘; Windows: Alt, Ctrl)
   PvxKeys.aria(keys)            -> the aria-keyshortcuts value ("Alt+V", "Meta+K Control+K")
   groups: [{title, items:[{keys:['alt','V'], label:'Vitals now'}, ...]}, ...] */
(function () {
  if (window.PvxKeys) return;
  var MAC = /mac|iphone|ipad|ipod/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent);
  var NAME = MAC ? { alt: '⌥', mod: '⌘', shift: '⇧', ctrl: '⌃', esc: 'Esc', 'return': 'Return' } : { alt: 'Alt', mod: 'Ctrl', shift: 'Shift', ctrl: 'Ctrl', esc: 'Esc', 'return': 'Enter' };
  var ARIA = { alt: 'Alt', shift: 'Shift', ctrl: 'Control' };
  var CSS = [
    '.pvx-ks{position:fixed;inset:0;z-index:100001;display:grid;place-items:center;padding:16px;background:rgba(6,10,22,.46);animation:pvxKsFade .16s ease both}',
    '.pvx-ks-box{width:min(520px,100%);max-height:min(760px,calc(100vh - 32px));display:flex;flex-direction:column;border-radius:18px;background:#1A2438;color:#EEF3F8;border:1px solid rgba(255,255,255,.10);box-shadow:0 24px 60px rgba(0,0,0,.40);font:500 .875rem/1.35 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;animation:pvxKsIn .18s cubic-bezier(.2,.8,.2,1) both}',
    '.pvx-ks-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 20px 10px}',
    '.pvx-ks-head h2{margin:0;font:700 1.0625rem/1.25 -apple-system,BlinkMacSystemFont,"SF Pro Display",system-ui,sans-serif}',
    '.pvx-ks-body{overflow-y:auto;overscroll-behavior:contain;padding:0 20px 8px}',
    '.pvx-ks-body h3{margin:14px 0 6px;font:800 .6875rem/1 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8AA2BB}',
    '.pvx-ks-body dl{margin:0;display:grid;grid-template-columns:1fr auto;gap:0}',
    '.pvx-ks-body dt,.pvx-ks-body dd{margin:0;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.07)}',
    '.pvx-ks-body dd{text-align:right;white-space:nowrap}',
    '.pvx-ks-body{padding-bottom:18px}',
    '.pvx-ks-x{all:unset;box-sizing:border-box;flex:0 0 auto;display:inline-grid;place-items:center;width:36px;height:36px;border-radius:999px;background:rgba(255,255,255,.08);color:inherit;cursor:pointer}',
    '.pvx-ks-x svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}',
    '.pvx-ks-x:hover{background:rgba(255,255,255,.14)}',
    '.pvx-ks-x:focus-visible{outline:2px solid #38BDD2;outline-offset:2px}',
    '.pvx-ks-x:active{filter:brightness(.88)}',
    'kbd.pvx-kc{display:inline-block;letter-spacing:.02em;min-width:1.6em;padding:1px 6px;margin-left:4px;border-radius:6px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);font:600 .75rem/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;text-align:center;color:inherit}',
    'body:not(.dark) .pvx-ks-box{background:#FFFFFF;color:#14181F;border-color:rgba(15,23,42,.10);box-shadow:0 24px 60px rgba(15,23,42,.20)}',
    'body:not(.dark) .pvx-ks-body h3{color:#5B6B80}',
    'body:not(.dark) .pvx-ks-body dt,body:not(.dark) .pvx-ks-body dd{border-bottom-color:rgba(15,23,42,.08)}',
    'body:not(.dark) kbd.pvx-kc{border-color:rgba(15,23,42,.16);background:rgba(15,23,42,.04)}',
    'body:not(.dark) .pvx-ks-x{background:rgba(15,23,42,.06)}',
    'body:not(.dark) .pvx-ks-x:hover{background:rgba(15,23,42,.10)}',
    '@media (pointer:coarse){.pvx-ks-x{width:44px;height:44px}}',
    '@keyframes pvxKsIn{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}',
    '@keyframes pvxKsFade{from{opacity:0}to{opacity:1}}',
    '@media (prefers-reduced-motion:reduce){.pvx-ks,.pvx-ks-box{animation:none}}',
    '@media (forced-colors:active){.pvx-ks-box,kbd.pvx-kc,.pvx-ks-x{border:1px solid CanvasText}}'
  ].join('\n');
  var cur = null;
  function css() { if (document.getElementById('pvx-keys-css')) return; var s = document.createElement('style'); s.id = 'pvx-keys-css'; s.textContent = CSS; document.head.appendChild(s); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function word(k) { return NAME[k] || k; }
  function text(keys) { return keys.map(word).join(MAC ? '' : '+'); }   /* for tooltips: ⌥2 / Alt+2 */
  function cap(keys) { return keys.map(function (k) { return '<kbd class="pvx-kc">' + esc(word(k)) + '</kbd>'; }).join(''); }
  function said(keys) { return keys.map(function (k) { return { alt: MAC ? 'Option' : 'Alt', mod: MAC ? 'Command' : 'Control', shift: 'Shift', ctrl: 'Control', esc: 'Escape', 'return': MAC ? 'Return' : 'Enter', '↑': 'Up arrow', '↓': 'Down arrow', '?': 'Question mark' }[k] || k; }).join(' '); }
  function aria(keys) {
    function one(mod) { return keys.map(function (k) { return k === 'mod' ? mod : (ARIA[k] || k); }).join('+'); }
    return keys.indexOf('mod') > -1 ? one('Meta') + ' ' + one('Control') : one();
  }
  function typing() { var a = document.activeElement; return !!(a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)); }
  function shown(el) { var r = el.getBoundingClientRect(); if (!r.width || !r.height) return false; var c = getComputedStyle(el); return c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0.05; }
  function busy() {
    if (window.PvxCtx && PvxCtx.isOpen()) return true;
    if (document.querySelector('.rd-menu,.pvx-menu')) return true;
    return [].some.call(document.querySelectorAll('[role=dialog][aria-modal=true],[role=alertdialog]'), function (d) { return !d.closest('.pvx-ks') && shown(d); });
  }
  function close() {
    if (!cur) return; var c = cur; cur = null;
    window.removeEventListener('keydown', c.key, true); c.root.remove();
    if (c.from && c.from.isConnected) try { c.from.focus({ preventScroll: true }); } catch (e) { }
  }
  function open(groups, from) {
    close(); css();
    var root = document.createElement('div'); root.className = 'pvx-ks';
    var body = (groups || []).filter(function (g) { return g && g.items && g.items.length; }).map(function (g) {
      return '<h3>' + esc(g.title) + '</h3><dl>' + g.items.map(function (i) {
        return '<dt>' + esc(i.label) + '</dt><dd aria-label="' + esc(said(i.keys)) + '">' + cap(i.keys) + '</dd>';
      }).join('') + '</dl>';
    }).join('');
    root.innerHTML = '<div class="pvx-ks-box" role="dialog" aria-modal="true" aria-labelledby="pvxKsT"><div class="pvx-ks-head"><h2 id="pvxKsT">Keyboard shortcuts</h2>' +
      '<button type="button" class="pvx-ks-x" aria-label="Close" title="Close (Esc)"><svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>' +
      '<div class="pvx-ks-body">' + body + '</div></div>';
    var done = root.querySelector('.pvx-ks-x');   /* n211: ✕ Close, not Done */
    var c = { root: root, from: from || document.activeElement };
    c.key = function (e) {
      if (cur !== c) return;
      if (e.key === 'Escape' || (e.key === '?' && !typing())) { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key === 'Tab') { e.preventDefault(); done.focus(); return; }   /* one control: focus stays on Close */
      e.stopPropagation();   /* the app's own shortcuts wait until the sheet closes (Return and Space still press Close) */
    };
    done.addEventListener('click', close);
    root.addEventListener('click', function (e) { if (e.target === root) close(); });
    window.addEventListener('keydown', c.key, true);   /* window capture runs before the apps' own key handlers */
    document.body.appendChild(root); cur = c;
    try { done.focus({ preventScroll: true }); } catch (e) { done.focus(); }
    return root;
  }
  function bind(groups, opts) {
    opts = opts || {};
    document.addEventListener('keydown', function (e) {
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey || cur) return;
      if (typing() || busy() || (opts.skip && opts.skip())) return;
      e.preventDefault(); open(typeof groups === 'function' ? groups() : groups, document.activeElement);
    });
  }
  /* n209: Command-Period cancels wherever Esc does (HIG Alerts) - it is passed on as an Esc press */
  window.addEventListener('keydown', function (e) {
    if (!(e.metaKey && !e.ctrlKey && !e.altKey && (e.key === '.' || e.code === 'Period'))) return;
    e.preventDefault(); e.stopPropagation();
    var t = document.activeElement && document.activeElement !== document.body ? document.activeElement : document;
    var ev = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true });
    t.dispatchEvent(ev);
  }, true);
  window.PvxKeys = { open: open, close: close, bind: bind, cap: cap, aria: aria, word: word, text: text, mac: MAC, isOpen: function () { return !!cur; } };
})();

/* Pravix Anesia (n151) — the page: records list, the shared-clock chart, sheets, and saving.
   Uses window.Anesia (engine.js) for every calculation and every change. Training records only. */
(function () {
  'use strict';   /* PVX-N155: HIG audit fixes */
  var A = window.Anesia, MIN = A.MIN, sig = A.sig, num = A.num;
  var COL = 'anesia_records', TENANT = 'shoreline', LOBBY = ['au733@vca.com'];
  var WATCH = !!window.ANESIA_WATCH;   /* cc6: view only (see the first block of this file); every write below stops here */
  var FB_CONFIG = { apiKey: 'AIzaSyCf8iXW_wWRLvHi1G4YnYRH-iLpaDufZQE', authDomain: 'shoreline-flow.firebaseapp.com', projectId: 'shoreline-flow',
    storageBucket: 'shoreline-flow.firebasestorage.app', messagingSenderId: '237404385636', appId: '1:237404385636:web:1ee3ba27f22c946f748a71' };

  /* Drug list for training cases: common anesthesia drugs at their usual stock concentrations (mg/mL).
     Always check the vial — the concentration can be changed when a drug is first added to a record. No dose ranges are suggested. */
  var LIB = [
    ['Acepromazine', 'drug', 10, 'IV'], ['Alfaxalone', 'drug', 10, 'IV'], ['Atropine', 'drug', 0.54, 'IV'], ['Buprenorphine', 'drug', 0.3, 'IV'],
    ['Butorphanol', 'drug', 10, 'IV'], ['Cefazolin', 'drug', 100, 'IV'], ['Dexmedetomidine', 'drug', 0.5, 'IV'], ['Diazepam', 'drug', 5, 'IV'],
    ['Dobutamine', 'drug', 12.5, 'IV'], ['Dopamine', 'drug', 40, 'IV'], ['Ephedrine', 'drug', 50, 'IV'], ['Fentanyl', 'drug', 0.05, 'IV'],
    ['Glycopyrrolate', 'drug', 0.2, 'IV'], ['Hydromorphone', 'drug', 2, 'IV'], ['Ketamine', 'drug', 100, 'IV'], ['Lidocaine', 'drug', 20, 'IV'],
    ['Maropitant', 'drug', 10, 'IV'], ['Methadone', 'drug', 10, 'IV'], ['Midazolam', 'drug', 5, 'IV'], ['Norepinephrine', 'drug', 1, 'IV'],
    ['Propofol', 'drug', 10, 'IV'],
    /* n177: emergency drugs, at Pravix's stock strengths (vasopressin is in units, so it has no mg/mL) */
    ['Epinephrine', 'drug', 1, 'IV'], ['Vasopressin', 'drug', null, 'IV'], ['Amiodarone', 'drug', 50, 'IV'], ['Esmolol', 'drug', 10, 'IV'],
    ['Naloxone', 'drug', 0.4, 'IV'], ['Flumazenil', 'drug', 0.1, 'IV'], ['Atipamezole', 'drug', 5, 'IM'], ['Calcium gluconate', 'drug', 100, 'IV'], ['Dextrose', 'drug', 500, 'IV'],
    ['Lactated Ringer’s', 'fluid', null, 'IV'], ['Plasma-Lyte A', 'fluid', null, 'IV'], ['0.9% sodium chloride', 'fluid', null, 'IV']
  ].map(function (d) { return { name: d[0], kind: d[1], conc: d[2], route: d[3] }; })
   .sort(function (a, b) { return (a.kind === b.kind ? 0 : a.kind === 'fluid' ? 1 : -1) || (a.kind === 'fluid' ? 0 : a.name.localeCompare(b.name)); });
  var ROUTES = ['IV', 'IM', 'SC', 'PO', 'Epidural', 'Local'];
  /* Drug classes coloured as the international syringe-label standard (ISO 26825): induction agents yellow, opioids blue,
     benzodiazepines orange, vasopressors violet, local anesthetics grey, anticholinergics green, antiemetics salmon.
     Drugs the standard doesn't group (alpha-2 agonists, phenothiazines, antibiotics) stay neutral. Shown as a dot or an edge, never as the only cue. */
  var CLASS = { induction: 'Induction', opioid: 'Opioid', benzo: 'Benzodiazepine', vaso: 'Vasopressor', local: 'Local anesthetic', anticho: 'Anticholinergic', antiemetic: 'Antiemetic' };
  var CLASS_OF = { propofol: 'induction', alfaxalone: 'induction', ketamine: 'induction', etomidate: 'induction', fentanyl: 'opioid', hydromorphone: 'opioid', methadone: 'opioid', butorphanol: 'opioid', buprenorphine: 'opioid', morphine: 'opioid', remifentanil: 'opioid',
    midazolam: 'benzo', diazepam: 'benzo', dopamine: 'vaso', dobutamine: 'vaso', norepinephrine: 'vaso', ephedrine: 'vaso', phenylephrine: 'vaso', vasopressin: 'vaso', epinephrine: 'vaso', lidocaine: 'local', bupivacaine: 'local', ropivacaine: 'local', mepivacaine: 'local',
    atropine: 'anticho', glycopyrrolate: 'anticho', maropitant: 'antiemetic', ondansetron: 'antiemetic' };
  function drugClass(d) { if (!d) return 'other'; if (d.kind === 'fluid') return 'fluid'; var n = String(d.name || '').toLowerCase().split(/[\s(]/)[0]; return CLASS_OF[n] || 'other'; }
  function classLabel(d) { return CLASS[drugClass(d)] || ''; }
  function dot(d) { return '<i class="an-cdot c-' + drugClass(d) + '" aria-hidden="true"></i>'; }
  var AGENT = { iso: { name: 'Isoflurane', unit: '%', step: 0.25 }, sevo: { name: 'Sevoflurane', unit: '%', step: 0.25 }, o2: { name: 'Oxygen', unit: 'L/min', step: 0.5 } };
  var MON = [['hr', 'HR', 'bpm'], ['rr', 'RR', 'br/min'], ['bp', 'BP', 'SAP/DAP (MAP)'], ['spo2', 'SpO₂', '%'], ['etco2', 'EtCO₂', 'mmHg'], ['temp', 'Temp', '°F']];
  var DUE_MIN = 5;   /* vitals are due every 5 minutes under anesthesia */

  var S = { loaded: false, undoStack: [], redoStack: [], histAll: false, presence: {}, mode: 'local', fb: null, db: null, auth: null, user: null, me: '', ready: false, gate: null,
    server: {}, local: {}, cur: null, fresh: null, opening: null, prevTiles: {}, inspector: null, vOpen: null, vTime: null, keep: {}, undo: null, filter: 'active', colMin: 5, pxCol: 64, pumpNotice: null, toastT: 0, unsubList: null };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var REWIND = null;   /* cc8: a moment the Command Center is rewinding a watched record to (see rewindCut) */
  function now() { return REWIND !== null ? REWIND : window.__anNow ? window.__anNow() : Date.now(); }
  function fmtTime(t) { return new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
  function fmtDate(t) { return new Date(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); }
  function hhmm(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function dur(ms) { var m = Math.max(0, Math.floor(ms / MIN)); return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }
  /* amounts: under 1 mg reads as mcg (0.2 mg → 200 mcg) */
  function amt(mg) { if (mg === null || mg === undefined) return '—'; return mg > 0 && mg < 1 ? sig(mg * 1000) + ' mcg' : sig(mg) + ' mg'; }
  function amtKg(mgkg) { if (mgkg === null || mgkg === undefined) return ''; return mgkg > 0 && mgkg < 1 ? sig(mgkg * 1000) + ' mcg/kg' : sig(mgkg) + ' mg/kg'; }
  function conc(c) { if (!c) return ''; return c < 1 ? sig(c * 1000) + ' mcg/mL' : sig(c) + ' mg/mL'; }
  /* ---- Pravix Symbols (n171): one family on a 24-pt grid, drawn to SF Symbols' rules.
     Layers: .s = secondary (hierarchical), .b = body (filled in the fill variant), .bf = fill-only area, .k = detail hidden when filled.
     Weight follows the label's font weight (syncSymbols); size is small / medium / large relative to the text. */
  var SYM = {
    more: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',   /* n204 */
    plus: '<path d="M12 5v14M5 12h14"/>',
    emer: '<rect class="b s" x="3.5" y="7.25" width="17" height="12.75" rx="3"/><path d="M9 7.25V5.75A1.5 1.5 0 0 1 10.5 4.25h3A1.5 1.5 0 0 1 15 5.75v1.5"/><path d="M12 10.75v6M9 13.75h6"/>',   /* n208: a medical case */
    back: '<path d="M15 5l-7 7 7 7"/>',
    heart: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
    syringe: '<path class="b s" d="M14.6 4.6l4.8 4.8-9.2 9.2H5.4v-4.8z"/><path d="M17.4 2.6l4 4M19.4 4.6l-2.6 2.6M5.4 18.6l-2.8 2.8"/><path class="s k" d="M12.3 9.1l1.8 1.8M9.7 11.7l1.8 1.8"/>',
    drip: '<path class="b" d="M12 3.2s6.2 6.6 6.2 11.1a6.2 6.2 0 0 1-12.4 0C5.8 9.8 12 3.2 12 3.2z"/><path class="s k" d="M9.3 14.6a2.8 2.8 0 0 0 2.6 2.7"/>',
    output: '<path class="b s" d="M12 3.2s6.2 6.6 6.2 11.1a6.2 6.2 0 0 1-12.4 0C5.8 9.8 12 3.2 12 3.2z"/><path d="M12 10.4v6.2M9.4 14l2.6 2.6 2.6-2.6"/>',
    compose: '<path class="s" d="M11 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V13"/><path class="b" d="M17.8 3.7a1.9 1.9 0 0 1 2.7 2.7l-7.6 7.6-3.6.9.9-3.6z"/>',
    airway: '<path d="M10 3v6.5a5.5 5.5 0 0 0 1 3.2L12 14v7M14 3v6.5M8 21h8"/><circle class="b s" cx="12" cy="14" r="2"/>',
    idcheck: '<rect class="b s" x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16c.6-1.4 1.5-2 2.5-2s1.9.6 2.5 2"/><path class="s" d="M14 10h4M14 13.5h3"/>',
    gas: '<rect class="b" x="7.5" y="7" width="9" height="14" rx="3.5"/><path class="s" d="M10 7V5h4v2M12 3v2M9 3h6"/>',
    share: '<path class="s" d="M8 10H6.5A1.5 1.5 0 0 0 5 11.5v7A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16"/><path d="M12 3.5v11M8.2 7.3L12 3.5l3.8 3.8"/>',
    print: '<path class="s" d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    trend: '<path d="M4 4.5v15.5h16"/><path d="M7.5 15.25l3.5-4 3 2.5 4.75-6"/>', search: '<circle cx="10.75" cy="10.75" r="6.25"/><path d="M15.4 15.4l4.85 4.85"/>',   /* PVX-N440 */
    flag: '<path d="M5.5 21V3.5"/><path class="b s" d="M5.5 4h12l-2.6 4.25 2.6 4.25h-12z"/>',
    scale: '<circle cx="12" cy="5" r="2.2"/><path class="b s" d="M7 8.5h10a1.8 1.8 0 0 1 1.75 1.4l1.9 8.1A2 2 0 0 1 18.7 20.5H5.3A2 2 0 0 1 3.35 18l1.9-8.1A1.8 1.8 0 0 1 7 8.5z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    checkd: '<path pathLength="1" class="dr" d="M5 12.5l4.5 4.5L19 7"/>',
    info: '<circle class="b s" cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2"/>',
    sidebar: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path class="bf" d="M14.5 4.5h4A2.5 2.5 0 0 1 21 7v10a2.5 2.5 0 0 1-2.5 2.5h-4z"/><path d="M14.5 4.5v15"/>',
    stop: '<rect class="b" x="6" y="6" width="12" height="12" rx="2.5"/>',
    pen: '<path class="b" d="M4 20h4L19 9l-4-4L4 16v4z"/><path class="s" d="M13 7l4 4"/>',
    lockd: '<rect class="b s" x="5" y="10.5" width="14" height="10" rx="2.5"/><path pathLength="1" class="dr" d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    timer: '<circle class="b s" cx="12" cy="13.5" r="7"/><path d="M12 10v3.5l2.2 1.4M10 3h4M12 3v3.5"/>',
    expand: '<path d="M14 4h6v6M20 4l-6.5 6.5M10 20H4v-6M4 20l6.5-6.5"/>',
    collapse: '<path d="M19 10h-5V5M14 10l6-6M5 14h5v5M10 14l-6 6"/>',
    /* vitals: same grid and weight, shown in their fill variant on the tiles */
    'v-hr': '<path class="b" d="M12 20.3s-7.8-4.6-7.8-10.4A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.8 2.5c0 5.8-7.8 10.4-7.8 10.4z"/>',
    'v-spo2': '<path class="b" d="M12 3.2s6.2 6.6 6.2 11.1a6.2 6.2 0 0 1-12.4 0C5.8 9.8 12 3.2 12 3.2zM12 12.2a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 1 0 0-4.8z"/>',
    'v-bp': '<path class="b" d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 1 0 0-17zM10.3 13.2l5.3-6.1 1.3 1.1-4.2 6.6a2.1 2.1 0 1 1-2.4-1.6z"/>',
    'v-etco2': '<path d="M12 3v7"/><path class="b" d="M10.6 7.8v5.4c0 3.6-1.6 6.6-4.3 7.2-2 .4-3-1.3-3-3.9 0-4.4 2.5-9.1 4.9-9.1 1.3 0 2.4.2 2.4.4zM13.4 7.8v5.4c0 3.6 1.6 6.6 4.3 7.2 2 .4 3-1.3 3-3.9 0-4.4-2.5-9.1-4.9-9.1-1.3 0-2.4.2-2.4.4z"/>',
    'v-rr': '<path d="M3 9h11a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7"/>',
    'v-temp': '<path class="b" d="M9.5 14.2V5.5a2.5 2.5 0 0 1 5 0v8.7a4.5 4.5 0 1 1-5 0z"/><path class="s k" d="M12 9v7"/>'
  };
  var SYMOPT = {"search":[1,-0.12,-0.12],"trend":[1,1,-1.39],"more":[1.38,0.01,0.01],"plus":[1.114,0.01,0.01],"emer":[0.956,0.01,0.07],"back":[1.18,0.33,0.01],"heart":[1.033,0.2,0.01],"syringe":[0.915,-0.36,0.42],"drip":[0.98,0.06,-0.35],"output":[1.014,0.01,-0.52],"airway":[1.039,0.06,-0.39],"idcheck":[0.941,0.46,-0.07],"gas":[1.007,0.01,-0.31],"share":[1.004,0.01,0.48],"print":[0.893,0.01,-0.89],"close":[1.18,0.01,0.01],"flag":[1.016,1.8,0.61],"scale":[0.95,0.01,0.58],"check":[1.18,-0.01,-0.26],"checkd":[1.18,-0.01,-0.26],"info":[0.947,0.01,-0.07],"sidebar":[0.896,-0.23,0.01],"stop":[1.166,0.01,0.01],"pen":[1.021,0.66,-0.64],"lockd":[1.028,0.01,-0.06],"timer":[0.989,-0.05,0.58],"expand":[0.991,0.01,0.01],"collapse":[1.004,0.01,0.01],"v-hr":[1.0,0.01,-0.33],"v-spo2":[0.957,0.01,-0.52],"v-bp":[0.894,-0.12,-0.07],"v-etco2":[0.89,0.01,-0.47],"v-rr":[0.936,0.24,0.57],"v-temp":[0.961,0.01,-0.96],"compose":[0.95,-1.13,1.03]};   /* [scale, dx, dy] from tests/optical_measure.py */
  var SYMFLIP = { back: 1 };   /* directional symbols mirror in right-to-left layouts */
  var symN = 0;
  /* icon(name, {fill, slash, scale: 's'|'m'|'l', cls}) */
  function icon(n, o) {
    o = o || {}; var d = SYM[n] || '', op = SYMOPT[n];
    if (op && (op[0] !== 1 || op[1] || op[2])) d = '<g class="os" style="--an-os:' + op[0] + '" transform="translate(12 12) scale(' + op[0] + ') translate(-12 -12) translate(' + op[1] + ' ' + op[2] + ')">' + d + '</g>';
    var cls = 'an-ico' + (SYMFLIP[n] ? ' flip' : '') + (o.fill ? ' fill' : '') + (o.slash ? ' slash' : '') + (o.scale ? ' sc-' + o.scale : '') + (o.cls ? ' ' + o.cls : '');
    if (o.slash) { var id = 'anSl' + (++symN); d = '<defs><mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><path d="M3 3.6l17.4 17.4" stroke="#000" stroke-width="4.6" stroke-linecap="round"/></mask></defs><g mask="url(#' + id + ')">' + d + '</g><path class="sl" d="M4 4l16 16"/>'; }
    return '<svg class="' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  }
  /* weight matching: a symbol's stroke follows the font weight of the label beside it, like SF Symbols */
  var SYMW = { 100: 1.2, 200: 1.3, 300: 1.45, 400: 1.6, 500: 1.8, 600: 2, 700: 2.25, 800: 2.5, 900: 2.7 };
  function symWeightFor(fw) { fw = Math.round((parseInt(fw, 10) || 400) / 100) * 100; return SYMW[Math.min(900, Math.max(100, fw))]; }
  function syncSymbols(root) {
    $$('svg.an-ico', root || document).forEach(function (svg) {
      var host = svg.parentElement; while (host && host.tagName !== 'BUTTON' && host.tagName !== 'A' && host.tagName !== 'LABEL' && !/^(B|STRONG|SPAN|EM|H\d|P|DIV|LI)$/.test(host.tagName)) host = host.parentElement;
      if (!host) return; var w = symWeightFor(getComputedStyle(host).fontWeight);
      if (svg.__w !== w) { svg.style.setProperty('--an-symw', w + 'px'); svg.__w = w; }
    });
  }
  (function () {   /* everything that appears later (sheets, toasts) is matched too, once per frame */
    var q = 0; try { new MutationObserver(function () { if (q) return; q = requestAnimationFrame(function () { q = 0; syncSymbols(); }); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) { }
  })();

  /* ---------------- saving ---------------- */
  /* Each record = {base (last server copy), pending changes}. The screen shows the pending changes replayed on the base.
     A save replays the pending changes on the server copy inside a transaction, so two people charting at once never
     overwrite each other. "Saved" shows only once the server has confirmed (n148). */
  var LKEY = 'anesia:v1:';
  function lsGet(k) { try { var v = localStorage.getItem(LKEY + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function lsSet(k, v) { if (WATCH) return; try { localStorage.setItem(LKEY + k, JSON.stringify(v)); } catch (e) { } }
  function lsDel(k) { if (WATCH) return; try { localStorage.removeItem(LKEY + k); } catch (e) { } }
  /* PVX-N434 · Privacy: an unsaved Vitals draft is kept for this tab only (it survives a reload, not the next person) */
  function dGet(k) { var v = null; try { v = JSON.parse(sessionStorage.getItem(LKEY + k) || 'null'); } catch (e) { } var old = lsGet(k); if (old) { lsDel(k); if (!v) { v = old; dSet(k, v); } } return v; }
  function dSet(k, v) { if (WATCH) return; try { sessionStorage.setItem(LKEY + k, JSON.stringify(v)); } catch (e) { } }
  function dDel(k) { try { sessionStorage.removeItem(LKEY + k); } catch (e) { } lsDel(k); }
  if (!WATCH) try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(LKEY + 'draft:') === 0) { var d = k.slice(LKEY.length); if (!sessionStorage.getItem(k)) sessionStorage.setItem(k, localStorage.getItem(k)); localStorage.removeItem(k); } }); } catch (e) { }   /* drafts left by earlier versions move to this tab */
  function localIndex() { return lsGet('index') || []; }
  function slot(id) {
    if (!S.local[id]) S.local[id] = (WATCH ? null : lsGet('rec:' + id)) || { base: null, pending: [] };   /* cc6: the watcher sees the saved record only */
    return S.local[id];
  }
  function persistSlot(id) { if (WATCH) return; var s = slot(id);
    if (S.mode === 'server' && !s.pending.length && s.base && s.base.status === 'signed') { lsDel('rec:' + id); lsSet('index', localIndex().filter(function (k) { return k !== id; })); return; }   /* PVX-N434 · Privacy: a signed record isn't kept on this computer */
    lsSet('rec:' + id, { base: s.base, pending: s.pending, at: Date.now() }); var ix = localIndex(); if (ix.indexOf(id) < 0) { ix.push(id); lsSet('index', ix); } }
  function replay(base, pending, onDrop) {
    var r = base;
    pending.forEach(function (p) {
      if (p.create) { if (!r) r = JSON.parse(JSON.stringify(p.create)); return; }
      if (!r) return;
      try { r = A.apply(r, p.op, p.ctx); } catch (e) { if (onDrop) onDrop(p, e); }
    });
    return r;
  }
  function recOf(id) {
    var s = slot(id), base = S.mode === 'server' ? (S.server[id] || s.base) : s.base;
    var r = replay(base, s.pending);
    return REWIND !== null && r ? rewindCut(r, REWIND) : r;
  }
  /* cc8 · Rewind (Dec 9). Daniel: "Every Anesia entry has a time, so you could scrub back through any case and watch it
     unfold, like a flight recorder." The record as it stood on the screen at moment T: an entry shows once it was charted
     (its ca, else its own time), a strike-through once it was struck, an end once it was ended; the anesthesia time, the
     grid and every due time are worked out at T. Only a watched page (?watch=1) is ever rewound, and it writes nothing. */
  function rewindCut(r0, T) {
    var r = JSON.parse(JSON.stringify(r0));
    function when(x) { return typeof x.ca === 'number' ? x.ca : typeof x.at === 'number' ? x.at : typeof x.from === 'number' ? x.from : typeof x.start === 'number' ? x.start : null; }
    function keep(list) {
      return (list || []).filter(function (x) { var w = x && when(x); return x && (w === null || w <= T); }).map(function (x) {
        if (x.void && typeof x.void === 'object' && x.void.at > T) delete x.void;
        if (x.to && (x.toCa || x.to) > T) x.to = null;
        if (x.end && (x.endCa || x.end) > T) { x.end = null; delete x.endBy; delete x.endCa; }
        if (x.changes) x.changes = keep(x.changes);
        return x;
      });
    }
    ['vitals', 'events', 'doses', 'gases', 'vents', 'timeouts', 'staff', 'outputs', 'devices', 'addenda', 'infusions', 'drugs', 'audit'].forEach(function (k) { if (Array.isArray(r[k])) r[k] = keep(r[k]); });
    if (r.patient && Array.isArray(r.patient.weights)) r.patient.weights = keep(r.patient.weights);
    if (r.confirmed && r.confirmed.at > T) r.confirmed = null;
    if (r.start && r.start > T) r.start = null;
    if (r.end && r.end > T) r.end = null;
    if (r.recovery) {
      if (r.recovery.start > T || !r.end) r.recovery = null;
      else {
        r.recovery.checks = keep(r.recovery.checks);
        Object.keys(r.recovery.marks || {}).forEach(function (k) { var m = r.recovery.marks[k]; if (m && (m.ca || m.at) > T) delete r.recovery.marks[k]; });
        if (r.recovery.end && r.recovery.end > T) { r.recovery.end = null; r.recovery.endBy = ''; r.recovery.dest = ''; }
      }
    }
    if (r.signed && r.signed.at > T) r.signed = null;
    r.status = r.signed ? 'signed' : r.end ? 'ended' : r.start ? 'active' : 'planned';
    return r;
  }
  function allIds() {
    var ids = {}; Object.keys(S.server).forEach(function (k) { ids[k] = 1; });
    localIndex().forEach(function (k) { var s = slot(k); if (S.mode === 'local' || s.pending.length) ids[k] = 1; });
    return Object.keys(ids);
  }

  var save = { state: 'idle', inflight: false, waitT: 0, retryT: 0 };
  function chipNow() { var st = save.state; if (WATCH) return 'watch'; if (S.mode === 'local') return 'local'; if (S.denied) return 'noaccess';   /* PVX-N436 */
    if (st === 'idle' || st === 'saved' || st === 'loading') return S.mode === 'server' && !S.loaded ? 'loading' : 'saved'; return st; }
  function saveChip(st, txt) {
    save.state = st; var el = $('#anSave'); if (!el) return;
    var T = { loading: 'Loading…', saving: 'Saving…', saved: 'Saved', offline: 'Offline · saves when connected', noaccess: 'No access', error: 'Not saved · retrying', denied: 'Not saved · no access', local: 'Saved on this device', watch: 'View only' };
    el.textContent = txt || T[st] || '';
    el.classList.toggle('bad', st === 'offline' || st === 'error' || st === 'denied');
    var live = $('#anSaveLive'); if (live) live.textContent = (st === 'offline' || st === 'error' || st === 'denied') ? el.textContent : '';   /* saving stays silent */
  }
  var UNDO = { dose: 'dose', infusion: 'infusion', rate: 'rate', stop: 'stop', gas: 'gas', vitals: 'vitals', event: 'event', weight: 'weight', output: 'output', device: 'device', vent: 'vent', timeout: 'timeout', staff: 'staff', rcheck: 'rcheck', rmark: 'rmark' };
  function change(id, op, extra) {
    if (WATCH) return recOf(id);
    var s = slot(id), ctx = { by: S.me, at: now() };
    var cur = recOf(id), uk = UNDO[op.type];
    if (uk && uk !== 'stop' && !op.eid) op.eid = A.uid(uk.charAt(0));
    S.fresh = op.eid || op.infusionId || null;   /* the entry just made gets a short appear animation */
    var next = A.apply(cur, op, ctx);   /* throws on anything refused — the sheet shows it */
    if (uk && !(extra && extra.noUndo)) {
      var said = next.audit[next.audit.length - 1].detail;
      var entry = { rid: id, kind: uk, op: JSON.parse(JSON.stringify(op)), uop: { type: 'undo', kind: uk, id: uk === 'stop' ? op.infusionId : op.eid }, label: said === 'Vitals' ? 'Vitals recorded' : said, t: op.at || ctx.at, ts: ctx.at };
      S.undoStack.push(entry); if (S.undoStack.length > 30) S.undoStack.shift();
      if (!(extra && extra.fromRedo)) S.redoStack = [];
      offerUndo(entry.label);
    }
    if (S.mode === 'local') { s.base = next; s.pending = []; persistSlot(id); saveChip('local'); }
    else { s.pending.push({ op: op, ctx: ctx }); persistSlot(id); flush(); }
    if (!extra || !extra.quiet) render();
    return next;
  }
  function createRecord(rec) {
    if (WATCH) return;
    var s = slot(rec.id);
    if (S.mode === 'local') { s.base = rec; s.pending = []; }
    else { s.base = null; s.pending = [{ create: rec }]; }
    persistSlot(rec.id); if (S.mode === 'server') flush(); else saveChip('local');
  }
  function flush() {
    if (WATCH || S.mode !== 'server' || save.inflight) return;
    var id = Object.keys(S.local).filter(function (k) { return S.local[k].pending.length; })[0];
    if (!id) { if (save.state !== 'idle') saveChip('saved'); return; }
    var s = slot(id), n = s.pending.length, batch = s.pending.slice(0, n), ref = S.db.collection(COL).doc(id), dropped = [];
    save.inflight = true; if (['offline', 'error', 'denied'].indexOf(save.state) < 0) saveChip('saving');   /* a retry keeps saying why it isn't saved */
    clearTimeout(save.waitT); save.waitT = setTimeout(function () { if (save.inflight) saveChip('offline'); }, 4000);
    S.db.runTransaction(function (tx) {
      return tx.get(ref).then(function (snap) {
        dropped = [];
        var cur = snap.exists ? snap.data() : null;
        var next = replay(cur, batch, function (p, e) { dropped.push(e.message); });
        if (!next) throw Object.assign(new Error('missing'), { code: 'not-found' });
        tx.set(ref, JSON.parse(JSON.stringify(next)));
        return next;
      });
    }).then(function (next) {
      save.inflight = false; clearTimeout(save.waitT);
      s.pending.splice(0, n); s.base = next; S.server[id] = next; persistSlot(id);
      if (dropped.length) toast('A change couldn’t be saved: ' + dropped[0], { error: true });   /* PVX-N429 */
      saveChip('saved'); softRender(); syncSheet(id);
      if (Object.keys(S.local).some(function (k) { return S.local[k].pending.length; })) flush();
    }).catch(function (e) {
      save.inflight = false; clearTimeout(save.waitT);
      var code = e && e.code || '';
      if (code === 'permission-denied') { saveChip('denied'); clearTimeout(save.retryT); save.retryT = setTimeout(flush, 15000); return; }
      saveChip(navigator.onLine === false || code === 'unavailable' ? 'offline' : 'error');
      clearTimeout(save.retryT); save.retryT = setTimeout(flush, 5000);
    });
  }
  window.addEventListener('online', function () { flush(); });

  /* n178: Flow's pill motion (Flow's CprEcg): the live stroke draws on behind the dot, one beat every 2.75 s. Reduce Motion: a still, full line. */
  (function () {
    var DUR = 2750, raf = null, t0 = null, RMQ = null;
    try { RMQ = matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) { }
    function lines() { return Array.prototype.slice.call(document.querySelectorAll('.cpr-pill .ecg-live, .dnr-pill .flatline-live')); }
    function prep(live) { if (live.__len) return live.__len; var len = 0; try { len = live.getTotalLength(); } catch (e) { } if (len) { live.__len = len; live.style.strokeDasharray = len; live.style.strokeDashoffset = len; } return len; }
    function frame(ts) {
      raf = null; if (document.hidden) return;
      var L = lines(); if (!L.length) { t0 = null; return; }
      if (RMQ && RMQ.matches) { L.forEach(function (l) { l.style.strokeDasharray = ''; l.style.strokeDashoffset = '0'; }); return; }
      if (t0 === null) t0 = ts; var prog = ((ts - t0) % DUR) / DUR;
      L.forEach(function (live) {
        var len = prep(live); if (!len || !live.getClientRects().length) return;
        var dot = live.parentNode.querySelector('.ecg-dot, .flatline-dot'), pt = live.getPointAtLength(prog * len);
        if (dot) { dot.setAttribute('cx', pt.x.toFixed(2)); dot.setAttribute('cy', pt.y.toFixed(2)); }
        live.style.strokeDashoffset = (len * (1 - prog)).toFixed(2);
      });
      raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
    try { new MutationObserver(kick).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) { }
    document.addEventListener('visibilitychange', kick); if (RMQ && RMQ.addEventListener) RMQ.addEventListener('change', kick);
    window.anesiaPillMotion = function () { return { running: !!raf }; };
    kick();
  })();

  /* ---------------- start-up and sign-in ---------------- */
  function nameOf(u) {
    if (!u) return '';
    if (u.displayName) return u.displayName;
    return String(u.email || '').split('@')[0].split(/[._]+/).filter(Boolean).map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
  }
  /* n166 — opened inside a Treatment Sheet: ?embed=1&sheet=<sheet id>&pre=<patient from the sheet, JSON> */
  var Q = (function () { var o = {}; location.search.replace(/^\?/, '').split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); o[decodeURIComponent(kv.slice(0, i < 0 ? kv.length : i))] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); }); return o; })();
  var EMBED = Q.embed === '1', SHEET = Q.sheet || null, PRE = null, SH = null;   /* SH: the treatment sheet document, live (n176) */
  try { PRE = Q.pre ? JSON.parse(Q.pre) : null; } catch (e) { PRE = null; }
  var CODE_LABEL = { ALS: 'advanced life support', BLS: 'basic life support', CPR: 'CPR', DNR: 'do not resuscitate' };
  /* n177 — Pravix's code status pill: the one Flow and Treatment Sheets draw (an ECG trace; flat for DNR), same motion */
  var RESUS_NAME = { DNR: 'Do not resuscitate', CPR: 'Resuscitate (CPR)', ALS: 'Advanced life support', BLS: 'Basic life support' };
  function resusPill(code, size) {
    var n = String(code || '').toUpperCase(); if (!RESUS_NAME[n]) return '';
    var dnr = n === 'DNR', tip = 'Code status: ' + RESUS_NAME[n] + (size === 'flow' ? ' · set in Flow' : '');
    var mini = size === 'mini' ? ' mini' : '';
    if (dnr) return '<span class="dnr-pill' + mini + '" title="' + esc(tip) + '"><span class="flatline" aria-hidden="true"><svg class="flatline-svg" viewBox="0 0 76 26" preserveAspectRatio="xMidYMid meet"><path class="flatline-base" d="M1 13 H75"/><path class="flatline-live" d="M1 13 H75"/><circle class="flatline-dot" cx="1" cy="13" r="1.7"/></svg></span><span class="label">DNR</span></span>';
    var d = 'M1 13 C4 13,5 13,7 13 C8 13,9 11.8,10.2 11.3 C11.4 10.8,12.2 12.1,13.4 13 L16 13 L17.2 14.3 L18.5 10.5 L20.1 2.7 L21.6 21.4 L23.2 12.2 L26 13 C28 13,29 12.8,30 12.5 C32 11.2,33.4 9.8,35 10.2 C37 10.7,38 12.5,40 13 L42 13 C45 13,46 13,48 13 C49 13,50 11.8,51.2 11.3 C52.4 10.8,53.2 12.1,54.4 13 L57 13 L58.2 14.3 L59.5 10.5 L61.1 2.7 L62.6 21.4 L64.2 12.2 L67 13 C69 13,70 12.8,71 12.5 C72.5 11.4,73.5 10.4,75 10.8';
    return '<span class="cpr-pill' + mini + '" title="' + esc(tip) + '"><span class="ecg" aria-hidden="true"><svg class="ecg-svg" viewBox="0 0 76 26" preserveAspectRatio="xMidYMid meet"><path class="ecg-base" d="' + d + '"/><path class="ecg-live" d="' + d + '"/><circle class="ecg-dot" cx="1" cy="13" r="1.7"/></svg></span><span class="label">' + n + '</span></span>';
  }
  /* the code status to show: for a sheet record, the treatment sheet's (Flow's) as it is now; otherwise the record's */
  function sheetCode() { var c = SH && SH.patient ? String(SH.patient.code || '').toUpperCase() : ''; return CODE_LABEL[c] ? c : ''; }
  function codeOf(r) { return (r && r.kind === 'case' && r.sheet_id === SHEET && sheetCode()) || (r && r.patient.cpr) || ''; }
  function sheetSex(x) { x = String(x || '').toLowerCase(); if (/neut|castr|^mn$/.test(x)) return 'Male neutered'; if (/spay|^fs$/.test(x)) return 'Female spayed'; if (/^m|male/.test(x)) return 'Male'; if (/^f|female/.test(x)) return 'Female'; return ''; }
  /* the patient as the sheet has it now — the same reading Treatment Sheets' own tab makes (treatment/anes.js) */
  function preFromSheet(sh) {
    var v = (sh && sh.patient) || {}, code = String(v.code || '').toUpperCase(), alg = String(v.allergies || '').trim();
    var nka = !alg || /^(none|none known|nka|no known allergies|—|-)$/i.test(alg);
    return { name: v.name && v.name !== 'Unnamed patient' ? String(v.name) : '', species: /^(cat|fel)/i.test(v.species || '') ? 'cat' : /^(dog|can)/i.test(v.species || 'dog') ? 'dog' : 'other',
      breed: v.breed && v.breed !== '—' ? String(v.breed) : '', sex: sheetSex(v.sex), age: v.age && v.age !== '—' ? String(v.age) : '', kg: Number(v.weight) || '',
      cpr: CODE_LABEL[code] ? code : '', allergies: nka ? '' : alg, nka: nka };
  }
  /* 4. what the sheet (and through it the OR) learns from this record: one small field, rewritten after each save */
  var SHEET_SYNC = {};
  function sheetSummary(r) {
    var lv = r.vitals.filter(function (v) { return !v.void; }).sort(function (a, b) { return b.at - a.at; })[0] || null, last = null;
    if (lv) { last = { at: lv.at }; ['hr', 'rr', 'sap', 'map', 'dap', 'spo2', 'etco2', 'temp'].forEach(function (k) { if (lv[k] !== undefined && lv[k] !== null && lv[k] !== '') last[k] = lv[k]; }); }
    var to = A.timeoutStatus(r), w = A.weightAt(r, now());
    return { v: 1, rec: r.id, status: r.status, procedure: r.procedure || '', start: r.start || null, end: r.end || null, signed: r.signed ? { at: r.signed.at, by: r.signed.by || '' } : null,
      recovery: r.recovery ? (function (rc) { var lc = rc.checks.filter(function (c) { return !c.void; }).slice(-1)[0] || null, mk = {}; Object.keys(rc.marks || {}).forEach(function (k) { mk[k] = rc.marks[k].at; });
        return { start: rc.start, end: rc.end || null, dest: rc.dest || '', marks: mk, last: lc ? { at: lc.at, temp: lc.temp === undefined ? null : lc.temp, hr: lc.hr === undefined ? null : lc.hr, pain: lc.pain === undefined ? null : lc.pain, mentation: lc.mentation || '' } : null }; })(r.recovery) : null,
      confirmed: !!r.confirmed, asa: r.patient.asa ? r.patient.asa + (r.patient.emergency ? 'E' : '') : '', timeout: !!(to && to.complete), kg: w || null, last: last, doses: r.doses.filter(function (d) { return !d.void; }).length,
      at: r.updated_at || now(), by: r.updated_by || '' };
  }
  function syncSheet(id) {
    if (WATCH || S.mode !== 'server' || !S.db) return;
    var r = recOf(id); if (!r || r.kind !== 'case' || !r.sheet_id) return;
    /* the sheet shows its latest record: a second record for the same visit replaces the first */
    var latest = allIds().map(recOf).filter(function (x) { return x && x.kind === 'case' && x.sheet_id === r.sheet_id; })
      .sort(function (a, b) { return (b.start || b.created_at) - (a.start || a.created_at); })[0];
    if (!latest || latest.id !== r.id) return;
    var sum = sheetSummary(r), j = JSON.stringify(sum); if (SHEET_SYNC[r.sheet_id] === j) return;
    SHEET_SYNC[r.sheet_id] = j;
    S.db.collection('sheets').doc(r.sheet_id).update({ anesthesia: JSON.parse(j) }).catch(function (e) { delete SHEET_SYNC[r.sheet_id]; console.warn('[Anesia → sheet]', e); });
  }
  if (EMBED) {
    document.documentElement.classList.add('an-embed');
    /* the frame's colour scheme must equal the iframe element's, or the browser paints an opaque grey canvas behind the record */
    var syncScheme = function () { try { document.documentElement.style.colorScheme = document.body && document.body.classList.contains('dark') ? 'dark' : 'light'; } catch (e) { } };
    syncScheme(); try { new MutationObserver(syncScheme).observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) { }
  }
  /* Expand (n169): the record fills the window — no top bar, and inside Treatment Sheets no sheet around it */
  var XP = false;
  /* n194: what the person chose, for this session (the list turns Expanded off without changing it) */
  function wantXP(v) { try { if (v === undefined) return sessionStorage.getItem('anesia:xp') === '1'; sessionStorage.setItem('anesia:xp', v ? '1' : '0'); } catch (e) { } return false; }
  function setExpanded(on, fromHost, auto) {
    on = !!on; if (!auto && !fromHost) wantXP(on); if (on === XP) return;
    var apply = function () {
      XP = on; document.documentElement.classList.toggle('an-expanded', on);
      var b = document.getElementById('anExpand');
      if (b) { b.classList.remove('rep'); void b.offsetWidth; b.classList.add('rep'); setTimeout(function () { b.classList.remove('rep'); }, 450); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Exit expanded view' : 'Expand record'); b.title = on ? 'Return to the usual view (' + kt('F') + ' or Esc)' : 'Fill the window with the record (' + kt('F') + ')';   /* PVX-N449 */ }
    };
    if (EMBED) { if (!fromHost) try { parent.postMessage({ anesia: 'expand', on: on }, location.origin); } catch (e) { } apply(); return; }   /* the sheet animates the frame */
    if (document.startViewTransition && !fromHost && !auto) { try { var vtx = document.startViewTransition(apply); /* PVX-N431 */ vtx.ready.catch(function () { }); vtx.finished.catch(function () { }); return; } catch (e) { } }
    apply();
  }
  window.addEventListener('message', function (e) { if (e.origin !== location.origin || !e.data || e.data.anesiaHost !== 'expanded') return; setExpanded(e.data.on, true); });
  var autoOpened = false;
  function sheetRecs() { return allIds().map(recOf).filter(function (r) { return r && SHEET && r.sheet_id === SHEET; }).sort(function (a, b) { return (b.start || b.created_at) - (a.start || a.created_at); }); }
  function kindPill(r, link) {
    if (r.kind !== 'case') return '<span class="an-pill training">Training</span>';
    if (!link || EMBED || !r.sheet_id) return '<span class="an-pill sheet">Treatment sheet</span>';
    return '<a class="an-pill sheet" href="/treatment/#sheet=' + encodeURIComponent(r.sheet_id) + '&tab=anes" title="Open the treatment sheet">Treatment sheet</a>';
  }
  function boot() {
    /* remembered per device (Launching): zoom and the list filter */
    var z0 = lsGet('zoom'), f0 = lsGet('filter'); if ([5, 10, 15].indexOf(z0) > -1) S.colMin = z0; if (['active', 'ended', 'signed'].indexOf(f0) > -1) S.filter = f0;
    var fb = window.firebase;
    if (!fb || !fb.initializeApp) { S.mode = 'local'; S.me = 'This device'; S.ready = true; route(); return; }
    try { if (!fb.apps.length) fb.initializeApp(FB_CONFIG); S.db = fb.firestore(); S.auth = fb.auth(); } catch (e) { S.mode = 'local'; S.ready = true; route(); return; }
    S.auth.onAuthStateChanged(function (u) {
      S.user = u; S.ready = true;
      if (S.unsubList) { S.unsubList(); S.unsubList = null; }
      if (!u) { S.gate = 'signin'; render(); return; }
      if (LOBBY.indexOf(String(u.email || '').toLowerCase()) > -1) { S.gate = 'lobby'; render(); return; }
      S.gate = null; S.mode = 'server'; S.me = nameOf(u);
      if (SHEET && !S.unsubSheet) S.unsubSheet = S.db.collection('sheets').doc(SHEET).onSnapshot(function (d) {
        if (!d.exists) return; SH = d.data(); PRE = preFromSheet(SH); S.dirtyUi = true; softRender();
      }, function (e) { console.warn('[Anesia ← sheet]', e); });
      var got = function (q) {
        var pw = S.loaded && S.cur ? stWord(recOf(S.cur)) : '';   /* PVX-N462 */
        var m = {}; q.forEach(function (d) { m[d.id] = d.data(); }); S.server = m; S.loaded = true;
        if (pw) { var nr = recOf(S.cur), nw = stWord(nr); if (nw && nw !== pw) srSay('This record is now ' + nw + (nw === 'signed' && nr.signed && nr.signed.by ? ', by ' + nr.signed.by : '') + '.'); }
        localIndex().forEach(function (k) { var c = lsGet('rec:' + k); if (m[k] && !(c && c.pending && c.pending.length) && (!c || !c.at || Date.now() - c.at > 12 * 3600000 || m[k].status === 'signed')) { lsDel('rec:' + k); lsSet('index', localIndex().filter(function (x) { return x !== k; })); } });   /* PVX-N434 · Privacy: a saved copy is kept for the case only (signed, or 12 h since it was last changed here, and it goes); copies left by earlier versions go */
        softRender();
      }, lost = function (e) { if (e && e.code === 'permission-denied') { S.denied = true; render(); } };   /* PVX-N436: say so, instead of loading for ever */
      var wid = WATCH && (location.hash.match(/^#r=([^&]+)/) || [])[1];
      if (wid) {   /* cc6: a watcher listens to its one record, not the whole list */
        wid = decodeURIComponent(wid);
        S.unsubList = S.db.collection(COL).doc(wid).onSnapshot(function (d) { got({ forEach: function (f) { if (d.exists && d.data().tenant_id === TENANT) f(d); } }); }, lost);
      } else S.unsubList = S.db.collection(COL).where('tenant_id', '==', TENANT).onSnapshot(got, lost);
      clearTimeout(S.slowT); S.slow = false; S.slowT = setTimeout(function () { if (!S.loaded && !S.denied) { S.slow = true; render(); } }, 6000);
      flush(); route();
    });
  }
  /* PVX-N462 · HIG VoiceOver: a record's status in words, to say when another computer changes it */
  function stWord(r) { if (!r) return ''; if (r.status === 'signed') return 'signed'; if (A.inRecovery(r)) return 'in recovery'; if (r.status === 'ended') return 'ended and not signed'; if (r.status === 'active') return 'under anesthesia'; return 'planned'; }
  /* n197: a polite announcement (VoiceOver), once */
  function srSay(t) { var el = document.getElementById('anSr'); if (!el) { el = document.createElement('div'); el.id = 'anSr'; el.className = 'an-vh'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.textContent = ''; setTimeout(function () { el.textContent = t; }, 60); }
  window.anesiaSay = srSay;
  /* PVX-N459 · HIG Notifications: a reminder is said once when it falls due, not each time its minutes change */
  var SAID = {};
  function dueSay(k, t) { if (!SAID[k]) { SAID[k] = 1; srSay(t); } return ''; }
  /* PVX-N442 · HIG Collections: a record that arrives while the list is open shows itself */
  function listArrive() {
    var cards = $$('.an-list .an-card[data-open]'), ids = cards.map(function (a) { return a.getAttribute('data-open'); }), key = S.filter + '|' + String(S.find || '').trim().toLowerCase();
    var ready = S.mode !== 'server' || !!S.loaded;   /* the first load isn't an arrival */
    if (S.lsIds && S.lsKey === key && S.lsReady && ready) {
      var fresh = cards.filter(function (a) { return S.lsIds.indexOf(a.getAttribute('data-open')) < 0; });
      fresh.forEach(function (a) { var li = a.parentElement; li.classList.add('an-arrive'); setTimeout(function () { li.classList.remove('an-arrive'); }, 1700); });
      if (fresh.length && fresh.length <= 3) srSay('New record: ' + fresh.map(function (a) { var b = $('b', a); return b ? b.textContent : ''; }).join(', '));
    }
    S.lsIds = ids; S.lsKey = key; S.lsReady = ready;
  }
  /* PVX-N441 · HIG Text views: a note grows with its text, then scrolls */
  function taGrow(t) { if (!t || !t.classList || !t.classList.contains('an-ta')) return; t.style.height = 'auto'; var cs = getComputedStyle(t), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35, pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth), mx = Math.round(lh * 8 + pad); t.style.height = Math.min(t.scrollHeight + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth), mx) + 'px'; t.style.overflowY = t.scrollHeight + 2 > mx ? 'auto' : 'hidden'; }
  document.addEventListener('input', function (e) { taGrow(e.target); });
  /* PVX-N438 · Offering help: tooltips say what happens, in this computer's keys (⌥V / Alt+V, ⌘P / Ctrl+P) */
  function kt(k, mod) { try { return window.PvxKeys.text([mod ? 'mod' : 'alt', k]); } catch (e) { return (mod ? '⌘' : '⌥') + k; } }
  function kc(k) { return '<kbd>' + kt(k) + '</kbd>'; }
  /* n196: tips - one simple feature each, only for people who would benefit, at most one a day */
  function tipHTML(r, signed, conf) {
    if (WATCH || signed || !conf || lsGet('tips')) return '';   /* dismissed the old all-in-one banner: seen it all */
    var c = [], coarse = matchMedia('(pointer:coarse)').matches;
    var charted = (r.vitals || []).concat(r.doses || [], r.events || []).some(function (x) { return x && !x.void; });
    if (!lsGet('tip:value') && charted) c.push('value');
    if (!lsGet('tip:kb') && (lsGet('tip:kbclicks') || 0) >= 3 && !coarse && matchMedia('(hover:hover)').matches && window.innerWidth > 600) c.push('kb');
    if (!c.length) return '';
    var day = new Date().toDateString(), sh = lsGet('tip:shown'), id = sh && sh.day === day ? (c.indexOf(sh.id) > -1 ? sh.id : null) : c[0];
    if (!id) return '';
    if (!sh || sh.day !== day) lsSet('tip:shown', { id: id, day: day });
    var txt = id === 'value' ? (coarse ? 'Tap' : 'Click') + ' any value on the chart to see who charted it, or to strike it through'
      : 'Press ' + kc('V') + ' for vitals — ' + kc('D') + ' drug, ' + kc('E') + ' event · <kbd>?</kbd> all shortcuts';   /* PVX-N438 */   /* n207 */
    return '<div class="an-tips an-hint" role="note" aria-label="Tip"><span>' + txt + '</span><button type="button" class="an-btn plain strong" id="anTipsOk" data-tip="' + id + '">Got it</button></div>';
  }
  document.addEventListener('click', function (e) {   /* toolbar clicks with a mouse (a shortcut's own click has no pointer) */
    var b = e.target && e.target.closest && e.target.closest('[data-act]'); if (!b || !e.detail || lsGet('tip:kb')) return;
    if (!/^(vitals|dose|infusion|gas|event|output|airway)$/.test(b.getAttribute('data-act'))) return;
    lsSet('tip:kbclicks', (lsGet('tip:kbclicks') || 0) + 1);
  }, true);
  /* n195: the case you had open comes back at launch (while it is still live) */
  var LASTK = 'anesia:last', bootRoute = true, pendingLast = null;
  function lastGet() { try { var o = JSON.parse(localStorage.getItem(LASTK) || 'null'); return o && o.id && Date.now() - o.at < 432e5 ? o : null; } catch (e) { return null; } }
  function lastSet(id) { if (WATCH) return; try { if (id) localStorage.setItem(LASTK, JSON.stringify({ id: id, at: Date.now() })); else localStorage.removeItem(LASTK); } catch (e) { } }
  function tryLast() {
    if (!pendingLast) return false; if (Date.now() > pendingLast.until || location.hash) { pendingLast = null; return false; }
    var r = recOf(pendingLast.id); if (!r) return false;
    var id = pendingLast.id, live = r.status === 'active' || A.inRecovery(r); pendingLast = null;
    if (!live) { lastSet(null); return false; }
    try { history.replaceState(null, '', location.pathname + location.search + '#r=' + id); } catch (e) { return false; }
    route(); return true;
  }
  function route() {
    var h = location.hash.replace(/^#/, '');
    if (h === 'new') { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } h = ''; bootRoute = false; S.openNew = true; }   /* n207: File › New training record */
    if (h === 'records') { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } h = ''; bootRoute = false; }   /* PVX-N459 · HIG App Shortcuts: the icon's "All records" opens the list, not the case under way */
    var m = /(?:^|&)r=([\w-]+)/.exec(h);
    if (bootRoute) { bootRoute = false; if (!m && !EMBED) { var l0 = lastGet(); if (l0) pendingLast = { id: l0.id, until: Date.now() + 8000 }; } }
    else if (!m) lastSet(null);   /* back to Records on purpose */
    if (m && !EMBED) lastSet(m[1]);
    if (S.skipHash !== undefined) { var sk = S.skipHash; S.skipHash = undefined; if (sk === h) return; }   /* a morph already rendered this route */
    if (!m && S.cur) S.was = { id: S.cur, at: Date.now() };   /* PVX-N444: the list marks the record you came back from */
    S.cur = m ? m[1] : null; if (!S.cur || S.cur !== presRec) stopPresence(); render();
    if (S.openNew && !S.cur) { S.openNew = false; setTimeout(function () { var nb = $('#anNew'); if (nb && !nb.disabled) nb.click(); }, 0); }
    if (S.cur) setTimeout(scrollToNow, 0);
  }
  window.addEventListener('hashchange', route);
  /* n207: ? shows every shortcut (HIG The menu bar) */
  if (window.PvxKeys) PvxKeys.bind(function () {
    var tools = [['V', 'Vitals now'], ['D', 'Give drug'], ['I', 'Infusion'], ['G', 'Gas'], ['E', 'Event'], ['O', 'Output'], ['A', 'Airway']];
    return [
      { title: 'Records (on the list)', items: [{ keys: ['alt', 'N'], label: 'New training record' }, { keys: ['/'], label: 'Search the records (once there are 7 or more)' }] },   /* PVX-N440 */
      { title: 'Charting (in a record)', items: tools.map(function (t) { return { keys: ['alt', t[0]], label: t[1] }; }).concat([{ keys: ['alt', 'R'], label: 'Emergency drugs' }, { keys: ['T'], label: 'Show the trend of the focused vital' }]) },   /* PVX-N449: ⌥R */
      { title: 'View', items: [{ keys: ['alt', 'F'], label: 'Expand or exit expanded view' }, { keys: ['alt', 'T'], label: 'Show or hide totals and history' }, { keys: ['esc'], label: 'Exit expanded view, or close the sheet' }] },
      { title: 'Edit', items: [{ keys: ['mod', 'Z'], label: 'Undo the last change (within 2 minutes)' }, { keys: ['shift', 'mod', 'Z'], label: 'Redo' }] },
      { title: 'Help', items: [{ keys: ['?'], label: 'Show keyboard shortcuts' }] }
    ];
  }, { skip: function () { return !!$('#anSheet'); } });

  /* ---------------- n170 motion helpers ---------------- */
  var MO = { at: {}, from: {}, seg: {} };
  function rmo() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function fire(k) { MO.at[k] = performance.now(); }
  function fired(k) { return MO.at[k] !== undefined; }
  /* a one-shot animation survives re-renders: it resumes where it is (negative delay) and ends on time */
  function playing(k, ms) { var t0 = MO.at[k]; if (t0 === undefined) return null; var e = performance.now() - t0; return e < ms ? Math.round(e) : null; }
  /* the tapped thing grows into what it opens (View Transitions; instant where unsupported) */
  function morph(fromEl, update, to) {
    var clear = function () { $$('.an-vt').forEach(function (x) { x.style.viewTransitionName = ''; x.classList.remove('an-vt'); }); };
    if (!document.startViewTransition || !fromEl || !fromEl.isConnected) { update(); return; }
    clear(); fromEl.style.viewTransitionName = 'an-hero'; fromEl.classList.add('an-vt');
    var vt;
    try {
      vt = document.startViewTransition(function () {
        fromEl.style.viewTransitionName = ''; update();
        var t = typeof to === 'function' ? to() : $(to); if (t) { t.style.viewTransitionName = 'an-hero'; t.classList.add('an-vt'); }
      });
    } catch (e) { clear(); update(); return; }
    vt.ready.catch(function () { });   /* PVX-N431: cut short when the window changes size; the change itself still happens */
    vt.finished.then(clear, clear);
  }
  /* rolling numbers: only the characters that changed roll in, upward when the value rose */
  function rollHTML(from, to, ms) {
    var a = String(from || ''), b = String(to), up = parseFloat(b) >= parseFloat(a), n = Math.max(a.length, b.length);
    a = Array(n - a.length + 1).join(' ') + a;
    var pb = Array(n - b.length + 1).join(' ') + b, out = '', k = 0;
    for (var i = 0; i < n; i++) {
      var c = pb[i]; if (c === ' ') continue;
      if (c !== a[i]) { out += '<span class="an-dg ' + (up ? 'up' : 'dn') + '" style="animation-delay:' + ((n - 1 - i) * 35 - ms) + 'ms">' + c + '</span>'; k++; }
      else out += c;
    }
    return out;
  }
  /* the selection pill slides (and stretches) from where it was to the chosen segment */
  function snapSegs() { $$('.an-seg[role=radiogroup]').forEach(function (g) { var pl = $('.an-segpill', g); if (!pl) return; var gr = g.getBoundingClientRect(), r = pl.getBoundingClientRect(); MO.seg[g.getAttribute('aria-label')] = { l: r.left - gr.left, w: r.width }; }); }
  function pillSegs() {
    $$('.an-seg[role=radiogroup]').forEach(function (g) {
      var on = $('[aria-checked="true"]', g); if (!on) return;
      var key = g.getAttribute('aria-label'), pl = document.createElement('span'); pl.className = 'an-segpill'; pl.setAttribute('aria-hidden', 'true');
      g.classList.add('has-pill'); g.insertBefore(pl, g.firstChild);
      var l = on.offsetLeft, w = on.offsetWidth; pl.style.cssText = 'left:0;top:' + on.offsetTop + 'px;height:' + on.offsetHeight + 'px;width:' + w + 'px;transform:translateX(' + l + 'px)';
      var pv = MO.seg[key]; MO.seg[key] = { l: l, w: w };
      if (!pv || Math.abs(pv.l - l) < 1 || rmo() || !pl.animate) return;
      var lo = Math.min(pv.l, l), span = Math.max(pv.l + pv.w, l + w) - lo;
      pl.animate([{ transform: 'translateX(' + pv.l + 'px)', width: pv.w + 'px' }, { transform: 'translateX(' + (lo + (span - (span * .72 + Math.min(pv.w, w) * .28)) / 2) + 'px)', width: (span * .72 + Math.min(pv.w, w) * .28) + 'px', offset: .45 }, { transform: 'translateX(' + l + 'px)', width: w + 'px' }],
        { duration: 520, easing: 'linear(0, 0.04, 0.136, 0.26, 0.391, 0.518, 0.632, 0.73, 0.811, 0.875, 0.924, 0.96, 0.985, 1.002, 1.012, 1.018, 1.02, 1.02, 1.018, 1.016, 1.013, 1.01, 1.008, 1.006, 1.004, 1.003, 1.002, 1.001, 1)' });
    });
  }
  /* the now line glides: it is always aimed at where "now" will be at the next tick, so it moves continuously */
  var TICK = 15000;
  function glideNow() {
    var nl = $('.an-now'), cm = S.cm; if (!nl || !cm) return;
    var base = parseFloat(nl.style.left) || 0, t = now();
    if (rmo()) { nl.style.transition = 'none'; nl.style.transform = 'translateX(' + Math.round((t - cm.from) * cm.px - base) + 'px)'; return; }
    nl.style.transform = 'translateX(' + ((t + TICK - cm.from) * cm.px - base).toFixed(1) + 'px)';
  }


  /* ---------------- n175 motion ---------------- */
  var ZK = ['data-entry', 'data-inf', 'data-gas', 'data-dev'];
  function zkey(el) { for (var i = 0; i < ZK.length; i++) { var v = el.getAttribute(ZK[i]); if (v) return ZK[i] + '=' + v + (el.classList.contains('an-bar') ? ':' + Array.prototype.indexOf.call(el.parentNode.children, el) : ''); } return el.classList.contains('an-now') ? 'now' : null; }
  function zoomSnap() {
    var ch = $('.an-chart'); if (!ch || rmo()) return null; var out = {}, cr = ch.getBoundingClientRect();
    $$('.an-mk,.an-mon,.an-bar,.an-now', ch).forEach(function (el) { var k = zkey(el); if (!k) return; var r = el.getBoundingClientRect(); if (r.right < cr.left - 400 || r.left > cr.right + 400) return; out[k] = { l: r.left, w: r.width }; });
    return out;
  }
  function zoomPlay(snap) {
    var ch = $('.an-chart'); if (!snap || !ch) return;
    $$('.an-mk,.an-mon,.an-bar,.an-now', ch).forEach(function (el) {
      var k = zkey(el), o = k && snap[k]; if (!o || !el.animate) return; var r = el.getBoundingClientRect(), dx = o.l - r.left; if (Math.abs(dx) < 1 && Math.abs(o.w - r.width) < 1) return;
      var opt = { duration: 460, easing: 'linear(0, 0.04, 0.136, 0.26, 0.391, 0.518, 0.632, 0.73, 0.811, 0.875, 0.924, 0.96, 0.985, 1.002, 1.012, 1.018, 1.02, 1.018, 1.013, 1.008, 1.004, 1.002, 1)' };
      if (el.classList.contains('an-bar')) el.animate([{ marginLeft: dx + 'px', width: o.w + 'px' }, { marginLeft: '0px', width: r.width + 'px' }], opt);
      else { var base = getComputedStyle(el).transform; base = base === 'none' ? '' : ' ' + base; el.animate([{ transform: 'translateX(' + dx + 'px)' + base }, { transform: (base || 'none') }], opt); }
    });
    $$('.an-graph', ch).forEach(function (g) { if (g.animate) g.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' }); });
  }
  /* 3. a sparkline grows into the vital's trend */
  var VNAME = { hr: ['Heart rate', 'bpm'], spo2: ['SpO₂', '%'], bp: ['Mean arterial pressure', 'mmHg'], etco2: ['EtCO₂', 'mmHg'], rr: ['Respiratory rate', 'br/min'], temp: ['Temperature', '°F'] };
  function trendFacts(r, k) {   /* PVX-N433: what the trend says, for its headline and its VoiceOver label */
    var key = k === 'bp' ? 'map' : k, vs = liveVitals(r).filter(function (v) { return v[key] !== undefined; });
    if (vs.length < 2) return null;
    var vals = vs.map(function (v) { return v[key]; });
    return { vs: vs, key: key, vals: vals, last: vals[vals.length - 1], lo: Math.min.apply(null, vals), hi: Math.max.apply(null, vals), t0: vs[0].at, t1: vs[vs.length - 1].at, u: VNAME[k][1] };
  }
  function trendSum(r, k) {
    var f = trendFacts(r, k); if (!f) return '';
    return '<div class="an-trendsum"><p class="now"><b>' + esc(String(f.last)) + '</b> <small>' + esc(f.u) + '</small> <span>at ' + esc(fmtTime(f.t1)) + '</span></p>' +
      '<p class="rng">Lowest ' + esc(String(f.lo)) + ' · Highest ' + esc(String(f.hi)) + ' · ' + f.vals.length + ' readings</p></div>';
  }
  function trendSVG(r, k, Wpx) {   /* PVX-N433: drawn at the width it's shown at, so its labels are text-sized (0.75 rem, never under 11 pt) */
    var f = trendFacts(r, k);
    if (!f) return '<p class="an-trend-empty">Not enough readings for a trend yet.</p>';
    var vs = f.vs, key = f.key, vals = f.vals, t0 = f.t0, t1 = f.t1, rg = vRange(vals, k), lo = rg[0], hi = rg[1];
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, fs = Math.max(11, rem * .75);
    var W = Math.max(240, Math.round(Wpx || 560)), H = Math.round(Math.max(170, Math.min(240, W * .4)) + fs * 2), PL = Math.round(fs * 2.9 + 8), PR = Math.round(fs * .75 + 6), PT = Math.round(fs * .7), PB = Math.round(fs * 2.1);
    var pad = (hi - lo) * .15; lo -= pad; hi += pad; if (VCAP[k] !== undefined && hi > VCAP[k] + pad) { lo -= hi - VCAP[k] - pad; hi = VCAP[k] + pad; }
    var X = function (t) { return PL + (t - t0) / Math.max(1, t1 - t0) * (W - PL - PR); }, Y = function (v) { return PT + (1 - (v - lo) / (hi - lo)) * (H - PT - PB); };
    var pts = vs.map(function (v) { return X(v.at).toFixed(1) + ',' + Y(v[key]).toFixed(1); }).join(' ');
    var area = 'M' + X(t0).toFixed(1) + ',' + (H - PB) + ' L' + pts.split(' ').join(' L') + ' L' + X(t1).toFixed(1) + ',' + (H - PB) + 'Z';
    var label = VNAME[k][0] + ', ' + vals.length + ' readings from ' + fmtTime(t0) + ' to ' + fmtTime(t1) + '; lowest ' + f.lo + ', highest ' + f.hi + ', latest ' + f.last + ' ' + f.u + '. In order: ' + vals.join(', ') + '.';
    return '<svg class="an-trend v-' + k + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '">' +
      (function () { var gs = [hi - pad, (hi + lo) / 2, lo + pad], st = [1, 0.5, 0.1], q = 1;   /* n191: labels never repeat */
        for (var i = 0; i < st.length; i++) { q = st[i]; var lab = gs.map(function (g) { return Math.round(g / q) * q; }); if (lab[0] !== lab[1] && lab[1] !== lab[2]) break; }
        return gs.map(function (g) { var t = Math.round(g / q) * q; return '<line x1="' + PL + '" x2="' + (W - PR) + '" y1="' + Y(g).toFixed(1) + '" y2="' + Y(g).toFixed(1) + '" class="g"/><text x="' + (PL - 8) + '" y="' + (Y(g) + fs * .35).toFixed(1) + '" text-anchor="end">' + sig(q < 1 ? Math.round(t * 10) / 10 : t) + '</text>'; }).join(''); })() +
      '<path class="a" d="' + area + '"/><polyline class="l" points="' + pts + '"/>' + vs.map(function (v) { return '<circle cx="' + X(v.at).toFixed(1) + '" cy="' + Y(v[key]).toFixed(1) + '" r="3.5"/>'; }).join('') +
      '<text x="' + PL + '" y="' + (H - fs * .45).toFixed(1) + '">' + fmtTime(t0) + '</text><text x="' + (W - PR) + '" y="' + (H - fs * .45).toFixed(1) + '" text-anchor="end">' + fmtTime(t1) + '</text></svg>';
  }
  /* PVX-N441 · HIG Charts: pick a vital, scrub the trend, and see new readings arrive */
  var TKEYS = ['hr', 'bp', 'spo2', 'etco2', 'rr', 'temp'], TSHORT = { hr: 'HR', bp: 'MAP', spo2: 'SpO₂', etco2: 'EtCO₂', rr: 'RR', temp: 'Temp' };
  function trendSig(r, k) { var f = trendFacts(r, k); return f ? f.vals.length + ':' + f.t1 + ':' + f.last + ':' + f.vals.join(',') : '0'; }
  function trendPick(r, k) {
    var ks = TKEYS.filter(function (x) { return !!trendFacts(r, x); }); if (ks.length < 2) return '';
    return '<div class="an-tpick">' + chips('trendk', ks.map(function (x) { return [x, TSHORT[x]]; }), k).replace('role="group"', 'role="group" aria-label="Vital"') + '</div>';
  }
  function trendBox(r, k) { return trendSum(r, k) + '<div class="an-trendwrap">' + trendSVG(r, k) + '</div>'; }
  function trendFill(r, k, keepAt) {
    var tw = $('#anSheet .an-trendwrap'); if (!tw) return;
    if (tw.clientWidth) tw.innerHTML = trendSVG(r, k, tw.clientWidth);   /* PVX-N433 */
    S.trend = { rec: r.id, k: k, sig: trendSig(r, k) };
    bindTrend(r, k, keepAt);
  }
  function bindTrend(r, k, keepAt) {
    var f = trendFacts(r, k), tw = $('#anSheet .an-trendwrap'), svg = tw && $('svg.an-trend', tw); if (!f || !svg) return;
    var pts = $$('circle', svg).map(function (c) { return [parseFloat(c.getAttribute('cx')), parseFloat(c.getAttribute('cy'))]; });
    if (pts.length !== f.vals.length) return;
    var vb = svg.viewBox.baseVal, n = pts.length, last = n - 1, cur = last;
    var NS = 'http://www.w3.org/2000/svg', ln = document.createElementNS(NS, 'line'), ring = document.createElementNS(NS, 'circle');
    ln.setAttribute('class', 'sl'); ln.setAttribute('y1', String(pts.reduce(function (m, p) { return Math.min(m, p[1]); }, 1e9) - 12)); ln.setAttribute('y2', String(vb.height - Math.round(Math.max(11, (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) * .75) * 2.1)));
    ring.setAttribute('class', 'sr'); ring.setAttribute('r', '6.5');
    svg.appendChild(ln); svg.appendChild(ring);
    var sc = document.createElement('div'); sc.className = 'an-scrub'; sc.tabIndex = 0; sc.setAttribute('role', 'slider');
    sc.setAttribute('aria-label', VNAME[k][0] + ', reading by reading'); sc.setAttribute('aria-valuemin', '1'); sc.setAttribute('aria-valuemax', String(n));
    tw.appendChild(sc);
    var head = $('#anSheet .an-trendsum .now'), pos = document.createElement('span'); pos.className = 'pos';
    var say = function (i) { return f.vals[i] + ' ' + f.u + ' at ' + fmtTime(f.vs[i].at) + (i === last ? ', the latest' : ', reading ' + (i + 1) + ' of ' + n); };
    var show = function (i) {
      cur = i; var p = pts[i], on = i !== last; if (S.trend) S.trend.selAt = on ? f.vs[i].at : null;
      svg.classList.toggle('scrub', on);
      ln.setAttribute('x1', String(p[0])); ln.setAttribute('x2', String(p[0])); ring.setAttribute('cx', String(p[0])); ring.setAttribute('cy', String(p[1]));
      sc.setAttribute('aria-valuenow', String(i + 1)); sc.setAttribute('aria-valuetext', say(i));
      if (head) { head.innerHTML = '<b>' + esc(String(f.vals[i])) + '</b> <small>' + esc(f.u) + '</small> <span>at ' + esc(fmtTime(f.vs[i].at)) + '</span>'; if (on) { pos.textContent = 'Reading ' + (i + 1) + ' of ' + n; head.appendChild(pos); } }   /* at the latest, the headline is as it was (n433) */
    };
    var near = function (cx) { var rc = svg.getBoundingClientRect(), x = (cx - rc.left) * vb.width / Math.max(1, rc.width), b = 0; pts.forEach(function (p, i) { if (Math.abs(p[0] - x) < Math.abs(pts[b][0] - x)) b = i; }); return b; };
    var drag = false;
    sc.addEventListener('pointerdown', function (e) { drag = true; try { sc.setPointerCapture(e.pointerId); } catch (x) { } show(near(e.clientX)); });
    sc.addEventListener('pointermove', function (e) { if (drag || e.pointerType === 'mouse') show(near(e.clientX)); });
    var done = function () { drag = false; };   /* a finger's reading stays until you tap elsewhere */
    sc.addEventListener('pointerup', done); sc.addEventListener('pointercancel', done);
    sc.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !drag && document.activeElement !== sc) show(last); });
    sc.addEventListener('blur', function () { show(last); });
    sc.addEventListener('keydown', function (e) {
      var to = { ArrowLeft: cur - 1, ArrowDown: cur - 1, ArrowRight: cur + 1, ArrowUp: cur + 1, Home: 0, End: last, PageUp: cur + 5, PageDown: cur - 5 }[e.key];
      if (to === undefined) return; e.preventDefault(); e.stopPropagation(); show(Math.max(0, Math.min(last, to)));
    });
    var ki = keepAt ? f.vs.map(function (v) { return v.at; }).indexOf(keepAt) : -1;
    show(ki > -1 ? ki : last);
    if (S.trendNew) { ring.classList.add('new'); svg.classList.add('fresh'); S.trendNew = false; }
  }
  function trendFollow(r) {   /* a reading charted while the trend is open (here or on another device) */
    var tr = S.trend, sh = $('#anSheet'); if (!tr || tr.rec !== r.id) return;
    if (!sh || !$('.an-trendbox', sh)) { S.trend = null; return; }
    var g = trendSig(r, tr.k); if (g === tr.sig) return;
    var f = trendFacts(r, tr.k), old = (tr.sig.split(':')[1] || 0) * 1, sc = $('.an-scrub', sh), fo = !!sc && document.activeElement === sc, keepAt = fo ? tr.selAt : null;
    $('.an-trendbox', sh).innerHTML = trendBox(r, tr.k);
    S.trendNew = !!(f && f.t1 > old);
    trendFill(r, tr.k, keepAt);
    if (fo && $('.an-scrub', sh)) $('.an-scrub', sh).focus({ preventScroll: true });
    if (f && f.t1 > old) srSay('New reading: ' + f.last + ' ' + f.u + ' at ' + fmtTime(f.t1));
  }
  function openTrend(r, k, fromEl) {
    var go = function () { openSheet({ title: VNAME[k][0], body: trendPick(r, k) + '<div class="an-trendbox">' + trendBox(r, k) + '</div>', anchor: null }); var w = $('#anSheet'); if (w) w.classList.add('vtin', 'an-tsheet');
      trendFill(r, k);
      bindChips(w, function (name, v) { if (name !== 'trendk' || !VNAME[v]) return; var rr = recOf(r.id) || r; $('#anShT').textContent = VNAME[v][0]; $('#anSheet .an-trendbox').innerHTML = trendBox(rr, v); trendFill(rr, v); setTimeout(function () { w.dirty = false; }, 0); }); };   /* choosing a vital isn't a change to discard */
    var spark = fromEl && $('.an-spark', fromEl);
    if (spark) morph(spark, go, '#anSheet .an-trend'); else go();
  }
  /* 4. light catches the glass toolbar (follows the pointer; off on slow devices and with Reduce Transparency) */
  (function () {
    var raf = 0, last = null;
    document.addEventListener('pointermove', function (e) {
      last = e; if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0; var bar = $('.an-tools'); if (!bar) return;
        var on = last.target && last.target.closest && last.target.closest('.an-tools');
        bar.classList.toggle('lit', !!on);
        if (!on) return;
        $$('.an-tools>.an-group,.an-tools>.an-zoomseg', bar).forEach(function (g) { var r = g.getBoundingClientRect(); g.style.setProperty('--lx', (last.clientX - r.left).toFixed(0) + 'px'); g.style.setProperty('--ly', (last.clientY - r.top).toFixed(0) + 'px'); });
      });
    }, { passive: true });
  })();
  /* 7. totals count up when the panel opens */
  function countUp(root) {
    if (rmo() || !root) return;
    var els = $$('.an-tot td:nth-child(2),.an-tot td:nth-child(3),.an-bal td', root), t0 = performance.now(), D = 650, items = [];
    els.forEach(function (el) {
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); var n;
      while ((n = w.nextNode())) { var txt = n.nodeValue; if (!/\d/.test(txt)) continue; items.push({ n: n, txt: txt }); }
    });
    var fmt = function (txt, f) { return txt.replace(/\d+(?:\.\d+)?/g, function (m) { var dec = (m.split('.')[1] || '').length, v = parseFloat(m) * f; return dec ? v.toFixed(dec) : String(Math.round(v)); }); };
    var step = function (now) {
      var e = Math.min(1, (now - t0) / D), f = 1 - Math.pow(1 - e, 3);
      items.forEach(function (it) { if (it.n.isConnected) it.n.nodeValue = e >= 1 ? it.txt : fmt(it.txt, f); });
      if (e < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  /* 9. n201: chart values have a context menu (HIG Context menus): touch and hold shows the value with its commands;
     right-click / Control-click opens the same commands. Tapping a value still opens its sheet. */
  (function () {
    /* n193: a clipped single-line field shows its full text on hover (Mac expansion tooltip) */
    document.addEventListener('mouseover', function (e) { var el = e.target; if (!el || el.tagName !== 'INPUT' || !/^(text|search|email|tel|url|)$/.test(el.type || '')) return;
      if (el.title && !el.__anTip) return; var clip = el.scrollWidth > el.clientWidth + 1 && el.value;
      if (clip) { el.title = el.value; el.__anTip = 1; } else if (el.__anTip) { el.removeAttribute('title'); el.__anTip = 0; } }, true);
    /* PVX-N461 · HIG Pointing devices: the pointer held over a chart mark shows what it is and when (a graph's X and Y);
       mouse and trackpad only, hidden from VoiceOver (its label already says it) */
    (function () {
      var an = null, tm = 0, cur = null, px = 0, SEL = '.an-chart .an-mk,.an-chart .an-mon,.an-chart .an-bar';
      function hide() { clearTimeout(tm); tm = 0; cur = null; if (an) an.classList.remove('on'); }
      function show(el) {
        var t = el.getAttribute('aria-label'); if (!t || cur !== el || !document.body.contains(el) || document.getElementById('anSheet')) return;
        if (!an) { an = document.createElement('div'); an.className = 'an-anno'; an.id = 'anAnno'; an.setAttribute('aria-hidden', 'true'); document.body.appendChild(an); }
        an.textContent = t; var r = el.getBoundingClientRect(), w = an.offsetWidth, h = an.offsetHeight;
        var x = Math.max(8, Math.min(window.innerWidth - w - 8, Math.max(r.left, Math.min(r.right, px)) - w / 2)), y = r.top - h - 6; if (y < 8) y = r.bottom + 6;
        an.style.left = Math.round(x) + 'px'; an.style.top = Math.round(y) + 'px'; an.classList.add('on');
      }
      document.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || e.buttons) return; px = e.clientX; var el = e.target.closest ? e.target.closest(SEL) : null;
        if (el && el === cur) return; hide(); if (!el) return; cur = el; tm = setTimeout(function () { show(el); }, 350); }, { capture: true, passive: true });
      document.addEventListener('pointerout', function (e) { if (!cur) return; var to = e.relatedTarget; if (to && cur.contains(to)) return; if (e.target.closest && e.target.closest(SEL) === cur) hide(); }, true);
      ['pointerdown', 'keydown', 'wheel', 'scroll'].forEach(function (ev) { document.addEventListener(ev, hide, { capture: true, passive: true }); });
      window.anHideAnno = hide;
    })();
    if (!window.PvxCtx) return;
    var MK = '.an-chart .an-mk,.an-chart .an-mon,.an-chart .an-bar';
    var LISTS = { dose: 'doses', vitals: 'vitals', event: 'events', gas: 'gases', output: 'outputs', vent: 'vents' };
    function titleOf(r, list, x) {
      if (list === 'dose') return (A.drug(r, x.drugId) || {}).name || 'Dose';
      if (list === 'vitals') return 'Vitals'; if (list === 'event') return A.EVENTS[x.kind]; if (list === 'vent') return 'Ventilation';
      if (list === 'output') return A.OUTPUTS[x.kind]; if (list === 'gas') return AGENT[x.agent].name; return 'Entry';
    }
    PvxCtx.bind(MK, function (m) {
      var r = recOf(S.cur); if (!r) return null;
      var signed = r.status === 'signed', items = [], label = m.getAttribute('aria-label') || m.textContent.trim(), by = '';
      var e = m.getAttribute('data-entry'), dev = m.getAttribute('data-dev'), inf = m.getAttribute('data-inf'), gas = m.getAttribute('data-gas');
      if (e) {
        var p = e.split(':'), L = r[LISTS[p[0]]] || [], x = L.filter(function (y) { return y.id === p[1]; })[0]; if (!x) return null;
        var t = titleOf(r, p[0], x); by = x.by || '';
        var canVoid = !x.void && !signed && !(p[0] === 'event' && /anesthesia_(start|end)/.test(x.kind));
        items = [{ label: 'Show details', act: function () { entrySheet(r, p[0], p[1], m); } },
          canVoid && { label: 'Strike through…', danger: true, act: function () { voidSheet(r, p[0], p[1], t); } }];
      } else if (dev) {
        var d = (r.devices || []).filter(function (y) { return y.id === dev; })[0]; if (!d) return null;
        var can = !signed && !d.void; by = d.by || '';
        items = [{ label: 'Show details', act: function () { deviceSheet(r, dev, m); } },
          can && !d.end && { label: 'Remove…', act: function () { timeSheet(r, 'Remove ' + devShort(d).toLowerCase(), 'Removed', function (tt) { change(r.id, { type: 'remove', deviceId: d.id, at: tt }); }); } },
          can && { label: 'Strike through…', danger: true, act: function () { voidSheet(r, 'device', d.id, devShort(d)); } }];
      } else if (inf) {
        var f = (r.infusions || []).filter(function (y) { return y.id === inf; })[0]; if (!f) return null;
        var dn = (A.drug(r, f.drugId) || {}).name || 'Infusion'; by = f.by || '';
        var runs = !f.end && !f.void && !signed;   /* PVX-N446 · HIG Context menus: the likeliest commands first */
        items = [runs ? { label: 'Change rate…', act: function () { infusionDetail(r, inf); } } : { label: 'Show details', act: function () { infusionDetail(r, inf); } },
          runs && { label: 'Stop…', act: function () { timeSheet(r, 'Stop ' + dn + (A.drug(r, f.drugId) && A.drug(r, f.drugId).kind === 'fluid' ? '' : ' infusion'), 'Stop', function (tt) { change(r.id, { type: 'stop', infusionId: f.id, at: tt }); }); } },
          !f.void && !signed && { label: 'Strike through…', danger: true, act: function () { voidSheet(r, 'infusion', f.id, dn + ' infusion'); } }];
      } else if (gas) {
        if (signed) return null;
        items = [{ label: 'Change setting…', act: function () { gasSheet(r, gas); } }];
      } else return null;
      return { items: items, label: label, liftClass: 'an-lifted', preview: '<b>' + esc(label) + '</b>' + (by ? '<small>Charted by ' + esc(by) + '</small>' : '') };
    }, { holdMs: 450, holdPreview: true });
  })();

  /* ---------------- render ---------------- */
  var lastScroll = 0;
  /* PVX-N449 · HIG Toolbars (Titles): the window's title names what's on screen, not the app (the suite's rule, n284 and n412) */
  var BASE_T = document.title;
  function winTitle() {
    if (EMBED) return;
    var t = BASE_T, r;
    if (S.ready && !S.gate && !(S.denied && !S.loaded)) {
      if (!S.cur) t = 'Records';
      else if ((r = recOf(S.cur))) t = 'Anesthesia record';   /* never the patient's name: shared computers keep titles in their history (n432) */
    }
    if (document.title !== t) document.title = t;
  }
  function render(soft) { renderIn(soft); winTitle(); }
  function renderIn(soft) {
    var root = $('#anApp'); if (!root) return; if (window.anHideAnno) window.anHideAnno();   /* PVX-N461 */
    if (!S.ready) { root.innerHTML = '<div class="an-loading an-skelrec" role="status"><span class="an-vh">Loading…</span><div class="sk-h"><i></i><i></i></div><div class="sk-chips"><i></i><i></i><i></i><i></i></div><div class="sk-tools"><i></i><i></i><i></i></div><div class="sk-body"><div class="sk-chart"><i></i><i></i><i></i><i></i><i></i></div><div class="sk-now"><i></i><i></i><i></i><i></i></div></div></div>'; return; }
    if (S.gate) { root.innerHTML = gateHTML(); bindGate(); if (EMBED) $$('.an-gate a').forEach(function (x) { x.target = '_top'; }); return; }
    if (pendingLast && !S.cur && tryLast()) return;   /* n195 */
    if (XP && !S.cur) setExpanded(false, false, true);   /* Expand belongs to a record; the list never stays expanded */
    else if (!XP && S.cur && !EMBED && wantXP()) setExpanded(true, false, true);   /* n194: and comes back with the next record */
    var ch = $('.an-chart'); if (ch) lastScroll = ch.scrollLeft;
    snapSegs();
    var fa = root.contains(document.activeElement) ? document.activeElement : null, fk = fa ? keyOf(fa) : null, fkb = !!fa && kbFocused(fa), fti = fa ? tabbables(root).indexOf(fa) : -1;   /* PVX-N460 */
    if (S.vOpen) $$('[data-keep] input', root).forEach(function (el) { if (el.id) S.keep[el.id] = { v: el.value, filled: el.classList.contains('filled') }; });
    var tbOpen = $('[data-vtimebox]', root) && !$('[data-vtimebox]', root).hidden;
    if (S.cur) {
      var rec = recOf(S.cur);
      if (!rec && S.mode === 'server' && !S.loaded && S.denied) { root.innerHTML = '<div class="an">' + waitNote() + '</div>'; bindWait(); saveChip('noaccess'); return; }   /* PVX-N436 */
      if (!rec && S.mode === 'server' && !S.loaded) { root.innerHTML = '<div class="an-loading an-skelrec" role="status"><span class="an-vh">Loading the record…</span><div class="sk-h"><i></i><i></i></div><div class="sk-chips"><i></i><i></i><i></i><i></i></div><div class="sk-tools"><i></i><i></i><i></i></div><div class="sk-body"><div class="sk-chart"><i></i><i></i><i></i><i></i><i></i></div><div class="sk-now"><i></i><i></i><i></i><i></i></div></div></div>' + waitNote(); return; }   /* PVX-N436 */
      if (!rec) { root.innerHTML = '<div class="an-gate"><h1>Record not found</h1><p>It may still be loading, or it was opened from another hospital.</p><a class="an-btn primary" href="#">All records</a></div>'; return; }
      var wasSkel = !!$('.an-skelrec', root), fresh = S.shownRec !== rec.id; S.shownRec = rec.id;
      root.innerHTML = recordHTML(rec); bindRecord(rec); trendFollow(rec);   /* PVX-N441 */
      if (fresh || wasSkel) { root.classList.remove('an-enter'); void root.offsetWidth; root.classList.add('an-enter'); clearTimeout(S.enterT); S.enterT = setTimeout(function () { root.classList.remove('an-enter'); if (window.anesiaBar) window.anesiaBar.update(); }, 1100); }
      var c2 = $('.an-chart'); if (c2) { c2.scrollLeft = lastScroll; c2.addEventListener('scroll', function () { if (!stickRaf) stickRaf = requestAnimationFrame(stickLabels); }, { passive: true }); stickLabels(); }
    } else { S.shownRec = null; root.innerHTML = listHTML(); bindList(); bindWait(); listArrive(); }   /* PVX-N442 */
    Object.keys(S.keep).forEach(function (id) { var el = document.getElementById(id); if (el && S.keep[id]) { el.value = S.keep[id].v; el.classList.toggle('filled', !!S.keep[id].filled); } });
    if (tbOpen && $('[data-vtimebox]', root)) $('[data-vtimebox]', root).hidden = false;
    if (S.fresh && $('.fresh', root)) { var fz = S.fresh; setTimeout(function () { if (S.fresh === fz) S.fresh = null; }, 700); }
    if (fa && !$('#anSheet') && !root.contains(document.activeElement)) {   /* PVX-N460: the same control again; if it's gone and focus was moving by keyboard, the one now in its place */
      var fe = byKey(fk); if ((!fe || fe.disabled) && fkb && fti >= 0) { var tb = tabbables(root); fe = tb[Math.min(fti, tb.length - 1)] || null; }
      if (fe) try { fe.focus({ preventScroll: true }); } catch (e) { } }
    S.shownSig = sigOf(); S.dirtyUi = false; afterRender();
    saveChip(chipNow());   /* PVX-N436 */
  }

  function gateHTML() {
    if (S.gate === 'lobby') return '<div class="an-gate"><h1 id="anGateT">This is the lobby screen account</h1><p>Anesia needs your own Pravix account. Sign in with it on Flow, then come back to this page.</p><button type="button" class="an-btn primary" id="anGateOwn">Sign in with your account</button></div>';
    return '<div class="an-gate"><h1 id="anGateT">Sign in to use Anesia</h1><p>Anesia uses your Pravix account. Sign in on Flow and you’ll come straight back here.</p><a class="an-btn primary" href="' + esc(signInURL()) + '">Sign in on Flow</a></div>';
  }
  /* PVX-N436 · Loading, Managing accounts */
  function waitNote() {
    if (S.denied) return '<div class="an-empty an-noaccess" role="alert"><b>This account can’t open Anesia’s records</b><span>Anesia is for Shoreline staff. If you should have access, ask whoever manages Pravix accounts to add you, or sign in with another account.</span><button type="button" class="an-btn" id="anOther">Sign in with another account</button></div>';
    return S.slow ? '<p class="an-slow" role="status">Still loading. On a slow connection this can take a moment; records appear as soon as they arrive.</p>' : '';
  }
  function bindWait() { var b = $('#anOther'); if (b) b.onclick = function () { S.auth.signOut().then(function () { location.href = signInURL(); }); }; }
  function signInURL() { return 'https://shoreline.pravix.app/?next=' + encodeURIComponent(location.pathname + location.hash); }
  function bindGate() { var b = $('#anGateOwn'); if (b) b.onclick = function () { S.auth.signOut().then(function () { location.href = signInURL(); }); }; }

  /* ----- list ----- */
  function devShort(d) { return { ett: 'ET tube', sga: 'Supraglottic airway', mask: 'Face mask', iv: 'IV catheter', art: 'Arterial line', urinary: 'Urinary catheter', epidural: 'Epidural catheter', other: 'Other' }[d.kind] || d.kind; }
  function ventBits(v) { var o = []; if (v.tv !== undefined) o.push(['Tidal volume', sig(v.tv) + ' mL', 'TV ' + sig(v.tv)]); if (v.rate !== undefined) o.push(['Rate', sig(v.rate) + ' br/min', 'RR ' + sig(v.rate)]); if (v.peep !== undefined) o.push(['PEEP', sig(v.peep) + ' cmH₂O', 'PEEP ' + sig(v.peep)]); if (v.pip !== undefined) o.push(['Peak pressure', sig(v.pip) + ' cmH₂O', 'PIP ' + sig(v.pip)]); return o; }
  function abxState(a, t, live) {
    if (!a.redoseMin) return { cls: 'unset', txt: 'Set timer', aria: 'No redose interval set. Set one' };
    if (!live) return { cls: 'ok', txt: 'every ' + sig(a.redoseMin) + ' min', aria: 'Redose every ' + a.redoseMin + ' minutes' };
    var m = Math.ceil((a.dueAt - t) / MIN);
    if (m > 10) return { cls: 'ok', txt: 'in ' + m + ' min', aria: 'Redose in ' + m + ' minutes' };
    if (m > 0) return { cls: 'due', txt: 'Due in ' + m + ' min', aria: 'Redose due in ' + m + ' minutes' };
    if (m > -1) return { cls: 'due', txt: 'Due now', aria: 'Redose due now' };
    return { cls: 'late', txt: -m + ' min late', aria: 'Redose ' + (-m) + ' minutes late' };
  }
  /* PVX-N456 · HIG Text fields: names and anatomical words are left as typed (no autocorrect or spelling underline) */
  /* PVX-N454 · HIG Combo boxes: a text field that offers the likely values and still takes anything typed (<input list> + <datalist>) */
  var SITES = { iv: ['Left cephalic', 'Right cephalic', 'Left lateral saphenous', 'Right lateral saphenous', 'Left medial saphenous', 'Right medial saphenous', 'Left jugular', 'Right jugular'],
    art: ['Left dorsal pedal', 'Right dorsal pedal', 'Coccygeal', 'Left femoral', 'Right femoral', 'Left auricular', 'Right auricular'] };
  var VOIDWHY = ['Charted on the wrong case', 'Charted twice', 'Wrong time', 'Wrong amount'];
  function dlist(id, items) { return '<datalist id="' + id + '">' + items.map(function (v) { return '<option value="' + esc(v) + '"></option>'; }).join('') + '</datalist>'; }
  function peopleFor(r, not) { var n = [], add = function (v) { v = String(v || '').trim(); if (v && v !== not && n.indexOf(v) < 0) n.push(v); };
    add(S.me); add(r.team && r.team.resident); add(r.team && r.team.supervisor); (r.staff || []).forEach(function (x) { if (!x.void) add(x.name); }); return n; }
  function teamNames(r, t) { var n = [r.team.resident, r.team.supervisor].filter(Boolean); A.staffOn(r, t).forEach(function (x) { if (n.indexOf(x.name) < 0) n.push(x.name); }); return n; }
  function abxSheet(r, drugId) {
    var d = A.drug(r, drugId) || {}, a = A.abxStatus(r, now()).filter(function (x) { return x.drugId === drugId; })[0];
    openSheet({
      title: d.name + ' redose', primary: 'Save', quiet: true,
      body: (a ? '<dl class="an-dl"><dt>Last dose</dt><dd>' + esc(fmtTime(a.last)) + '</dd><dt>Doses so far</dt><dd>' + a.doses + '</dd></dl>' : '') +
        '<div class="an-f"><label for="aI">Redose every</label><div class="an-unit"><input class="an-in an-tnum" id="aI" name="min" inputmode="numeric" autocomplete="off" value="' + (d.redoseMin ? sig(d.redoseMin) : '') + '"><span class="u">min</span></div><span class="hint">Use your hospital’s protocol. Anesia has no built-in interval; leave it empty to turn the timer off.</span></div>' +
        '<label class="an-check"><input type="checkbox" name="abx" checked>Count ' + esc(d.name) + ' as an antibiotic</label>' +
        '<button type="button" class="an-btn plain" data-give style="align-self:flex-start">Give drug</button>',
      init: function (w) { $('[data-give]', w).onclick = function () { leaveTo(w, function () { doseSheet(r); }, 'Discard and give drug'); }; },
      submit: function (w) { change(r.id, { type: 'redose', drugId: drugId, min: val(w, 'min').trim(), abx: val(w, 'abx') }); }
    });
  }
  function airwaySheet(r, tab) {
    var DK = [['ett', 'ET tube'], ['sga', 'Supraglottic'], ['mask', 'Face mask'], ['iv', 'IV catheter'], ['art', 'Arterial line'], ['urinary', 'Urinary catheter'], ['epidural', 'Epidural'], ['other', 'Other']];
    var vn = A.ventAt(r, now()) || {}, isV = tab === 'vent';
    openSheet({
      title: 'Airway & lines', primary: 'Add', quiet: true,
      ready: function (w) { var vt = $('[data-atab=vent]', w); return vt && vt.getAttribute('aria-checked') === 'true' ? !!val(w, 'mode') : !!val(w, 'kind'); },
      body: '<div class="an-seg an-atabs" role="radiogroup" aria-label="What to chart" data-rove="radio"><button type="button" role="radio" data-atab="dev" aria-checked="' + !isV + '">Airway &amp; lines</button><button type="button" role="radio" data-atab="vent" aria-checked="' + isV + '">Ventilation</button></div>' +
        '<div data-pane="dev"' + (isV ? ' hidden' : '') + '><div class="an-f"><span class="lab">What</span>' + chips('kind', DK, '') + '</div>' +
        '<div class="an-two"><div class="an-f"><label for="dvS">Size</label><input class="an-in" id="dvS" name="size" maxlength="30" autocomplete="off" autocorrect="off" spellcheck="false"><span class="hint" data-shint>For example 7.5 mm, 20 G or 8 Fr.</span></div>' +
        '<div class="an-f" data-cuffbox hidden><span class="lab">Cuff</span>' + chips('cuff', [['cuffed', 'Cuffed'], ['uncuffed', 'Uncuffed']], '') + '</div>' +
        '<div class="an-f" data-sitebox><label for="dvP">Site</label><input class="an-in" id="dvP" name="site" maxlength="60" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Left cephalic">' + dlist('anSiteIv', SITES.iv) + dlist('anSiteArt', SITES.art) + '</div></div>' +
        '<div class="an-f"><label for="dvN">Note</label><input class="an-in" id="dvN" name="note" maxlength="200" autocomplete="off"></div></div>' +
        '<div data-pane="vent"' + (isV ? '' : ' hidden') + '><div class="an-f"><span class="lab">Mode</span>' + chips('mode', Object.keys(A.VENT).map(function (k) { return [k, A.VENT[k]]; }), '') + '</div>' +
        '<div class="an-vgrid an-vset" data-vset hidden>' + [['tv', 'Tidal volume', 'mL'], ['rate', 'Rate', 'br/min'], ['peep', 'PEEP', 'cmH₂O'], ['pip', 'Peak', 'cmH₂O']].map(function (f) { return '<label class="an-vf" for="vs_' + f[0] + '"><span>' + f[1] + ' <i>' + f[2] + '</i></span><input class="an-in an-tnum" id="vs_' + f[0] + '" name="' + f[0] + '" inputmode="decimal" autocomplete="off" value="' + (vn[f[0]] !== undefined ? sig(vn[f[0]]) : '') + '"></label>'; }).join('') + '</div>' +
        (vn.mode ? '<p class="hint" style="margin:0">Now: ' + esc(A.VENT[vn.mode]) + '</p>' : '') + '</div>' + timeField(now()),
      focus: isV ? '[data-chips=mode] .an-chip' : '[data-chips=kind] .an-chip',
      init: function (w) {
        bindTime(w);
        bindChips(w, function (name, v) {
          if (name === 'kind') { var sf = $('#dvP', w), sl = v === 'iv' ? 'anSiteIv' : v === 'art' ? 'anSiteArt' : '';   /* PVX-N454: the site's choices and example follow the kind */
            if (sl) sf.setAttribute('list', sl); else sf.removeAttribute('list'); sf.placeholder = v === 'art' ? SITES.art[0] : v === 'iv' ? SITES.iv[0] : ''; }
          if (name === 'kind') { var air = v === 'ett' || v === 'sga'; $('[data-cuffbox]', w).hidden = !air; $('[data-sitebox]', w).hidden = air || v === 'mask'; $('[data-shint]', w).textContent = air ? 'Inner diameter, for example 7.5 mm.' : v === 'iv' || v === 'art' ? 'Gauge, for example 20 G.' : v === 'urinary' ? 'French size, for example 8 Fr.' : 'Optional.'; }
          if (name === 'mode') $('[data-vset]', w).hidden = v === 'spont';
        });
        var tabs = $$('[data-atab]', w); tabs.forEach(function (b) { b.onclick = function () { var v2 = b.getAttribute('data-atab') === 'vent'; tabs.forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); }); $('[data-pane=dev]', w).hidden = v2; $('[data-pane=vent]', w).hidden = !v2; w.dataset.tab = v2 ? 'vent' : 'dev'; var ok = $('[data-ok]', w); if (ok) ok.textContent = v2 ? 'Set' : 'Add'; }; });
        w.dataset.tab = isV ? 'vent' : 'dev'; if (isV) { var ok0 = $('[data-ok]', w); if (ok0) ok0.textContent = 'Set'; }
      },
      submit: function (w) {
        if (w.dataset.tab === 'vent') {
          if (!val(w, 'mode')) bad('Choose the ventilation mode.');
          var op = { type: 'vent', mode: val(w, 'mode'), at: readTime(w, r), eid: A.uid('v') };
          if (op.mode !== 'spont') ['tv', 'rate', 'peep', 'pip'].forEach(function (k) { var x = val(w, k).trim(); if (x) op[k] = x; });
          try { change(r.id, op); } catch (e) { if (e.code && /^(tv|rate|peep|pip)$/.test(e.code)) e.field = e.code; throw e; }
          return;
        }
        if (!val(w, 'kind')) bad('Choose the airway or line.');
        change(r.id, { type: 'device', kind: val(w, 'kind'), size: val(w, 'size'), cuff: val(w, 'cuff'), site: val(w, 'site'), note: val(w, 'note'), at: readTime(w, r), eid: A.uid('d') });
      }
    });
  }
  function deviceSheet(r, id, anchor) {
    var d = (r.devices || []).filter(function (x) { return x.id === id; })[0]; if (!d) return;
    var rows = [['Type', A.DEVICES[d.kind]]]; if (d.size) rows.push(['Size', d.size]); if (d.cuff) rows.push(['Cuff', d.cuff === 'cuffed' ? 'Cuffed' : 'Uncuffed']); if (d.site) rows.push(['Site', d.site]); if (d.note) rows.push(['Note', d.note]);
    rows.push(['Placed', fmtTime(d.at) + ' · ' + d.by]); if (d.end) rows.push(['Removed', fmtTime(d.end) + ' · ' + (d.endBy || '')]);
    if (d.void) rows.push(['Struck through', d.void.reason + ' · ' + d.void.by + ', ' + fmtTime(d.void.at)]);
    var can = r.status !== 'signed' && !d.void;
    openSheet({
      title: devShort(d), primary: null, focus: '[data-x]', anchor: anchor,
      body: '<dl class="an-dl">' + rows.map(function (p) { return '<dt>' + esc(p[0]) + '</dt><dd>' + esc(p[1]) + '</dd>'; }).join('') + '</dl>' +
        (can ? '<div style="display:flex;gap:.5rem;flex-wrap:wrap">' + (d.end ? '' : '<button type="button" class="an-btn" data-remove>Remove…</button>') + '<button type="button" class="an-btn danger" data-void>Strike through…</button></div>' : ''),
      init: function (w) {
        var rm = $('[data-remove]', w); if (rm) rm.onclick = function () { leaveTo(w, function () { timeSheet(r, 'Remove ' + devShort(d).toLowerCase(), 'Removed', function (t) { change(r.id, { type: 'remove', deviceId: d.id, at: t }); }); }); };
        var vb = $('[data-void]', w); if (vb) vb.onclick = function () { voidSheet(r, 'device', d.id, devShort(d)); };
      }
    });
    var xb = $('#anSheet [data-x]'); if (xb) asClose(xb);
  }
  function timeoutHelp(r, k) {
    var p = r.patient, w = A.weightAt(r, now()), a = A.abxStatus(r, now());
    return { identity: p.name + (w ? ' · ' + sig(w) + ' kg' : ' · no weight'), procedure: r.procedure || 'No procedure entered', code: p.cpr || 'Code status not recorded', allergies: p.allergies || (p.nka ? 'None known' : 'Not recorded'),
      abx: a.length ? a.map(function (x) { return x.name + ' ' + fmtTime(x.last); }).join(', ') : 'None given yet' }[k] || '';
  }
  function timeoutSheet(r) {
    var last = A.timeoutStatus(r), done = last ? (r.timeouts.filter(function (x) { return x.id === last.id; })[0] || {}).items || [] : [];
    openSheet({
      title: 'Time-out', primary: 'Save time-out',
      body: '<p style="margin:0;color:var(--an-ink-3)">Read each item out with the team before incision. Check only what was confirmed out loud.</p>' +
        '<div class="an-tolist">' + A.TIMEOUT.map(function (i) { var h = timeoutHelp(r, i[0]); return '<label class="an-check an-toi"><input type="checkbox" name="to_' + i[0] + '"' + (done.indexOf(i[0]) >= 0 ? ' checked' : '') + '><span>' + esc(i[1]) + (h ? '<small>' + esc(h) + '</small>' : '') + '</span></label>'; }).join('') + '</div>' +
        '<div class="an-f"><label for="toN">Note</label><input class="an-in" id="toN" name="note" maxlength="300" autocomplete="off"></div>' + timeField(now()),
      init: bindTime,
      submit: function (w) { change(r.id, { type: 'timeout', items: A.TIMEOUT.map(function (i) { return i[0]; }).filter(function (k) { return val(w, 'to_' + k); }), note: val(w, 'note'), at: readTime(w, r), eid: A.uid('t') }); }
    });
  }
  function timeoutView(r) {
    var to = A.timeoutStatus(r); if (!to) return;
    openSheet({ title: 'Time-out', primary: null, focus: '[data-x]', body: '<dl class="an-dl"><dt>Done</dt><dd>' + esc(fmtTime(to.at) + ' · ' + to.by) + '</dd><dt>Not done</dt><dd>' + esc(to.open.join(', ') || 'Nothing — complete') + '</dd></dl>' });
    var xb = $('#anSheet [data-x]'); if (xb) asClose(xb);
  }
  function teamSheet(r) {
    var t = now(), ro = r.status === 'signed', st = (r.staff || []).filter(function (x) { return !x.void; }).sort(function (a, b) { return a.from - b.from; });
    var meIn = teamNames(r, t).indexOf(S.me) >= 0;
    var list = '<ul class="an-team"><li><span><b>' + esc(r.team.resident || '—') + '</b><small>Intern</small></span></li><li><span><b>' + esc(r.team.supervisor || '—') + '</b><small>Supervisor</small></span></li>' +
      st.map(function (x) { return '<li class="' + (x.to ? 'gone' : '') + '"><span><b>' + esc(x.name) + '</b><small>' + esc(A.ROLES[x.role]) + ' · ' + esc(fmtTime(x.from)) + (x.to ? '–' + esc(fmtTime(x.to)) : ' – now') + '</small></span>' + (!x.to && !ro ? '<button type="button" class="an-btn plain sm" data-hand="' + x.id + '">Hand off</button>' : '') + '</li>'; }).join('') + '</ul>';
    openSheet({
      title: 'Team', primary: ro ? null : 'Add', quiet: true,
      body: list + (ro ? '' : '<div class="an-f"><span class="lab">Add someone</span><div class="an-two"><div class="an-f"><label for="tmN">Name</label><input class="an-in" id="tmN" name="name" maxlength="80" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" value="' + (meIn ? '' : esc(S.me)) + '" list="anPeople">' + dlist('anPeople', peopleFor(r)) + '</div>' +
        '<div class="an-f"><span class="lab">Role</span>' + chips('role', Object.keys(A.ROLES).map(function (k) { return [k, A.ROLES[k]]; }), meIn ? '' : 'resident') + '</div></div></div>' + timeField(t, 'Joined')),
      init: function (w) { bindTime(w); bindChips(w); $$('[data-hand]', w).forEach(function (b) { b.onclick = function () { var x = st.filter(function (y) { return y.id === b.getAttribute('data-hand'); })[0]; leaveTo(w, function () { handoffSheet(r, x); }); }; }); },
      submit: function (w) { if (!val(w, 'name').trim()) bad('Enter the name.', 'name'); if (!val(w, 'role')) bad('Choose the role.'); change(r.id, { type: 'staff', name: val(w, 'name'), role: val(w, 'role'), at: readTime(w, r), eid: A.uid('s') }); }
    });
    if (ro) { var xb = $('#anSheet [data-x]'); if (xb) asClose(xb); }
  }
  function handoffSheet(r, x) {
    openSheet({
      title: 'Hand off ' + x.name, primary: 'Hand off',
      body: '<div class="an-f"><label for="hoN">Taking over</label><input class="an-in" id="hoN" name="name" maxlength="80" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" placeholder="Name" list="anPeople">' + dlist('anPeople', peopleFor(r, x.name)) + '<span class="hint">Same role (' + esc(A.ROLES[x.role].toLowerCase()) + '). Leave empty if nobody takes over.</span></div>' + timeField(now()),
      init: bindTime,
      submit: function (w) { change(r.id, { type: 'handoff', staffId: x.id, name: val(w, 'name'), at: readTime(w, r) }); }
    });
  }
  function caseLogHTML(r) {
    var devs = (r.devices || []).filter(function (d) { return !d.void; }), vents = (r.vents || []).filter(function (v) { return !v.void; }), to = A.timeoutStatus(r), st = (r.staff || []).filter(function (x) { return !x.void; });
    if (!devs.length && !vents.length && !to && !st.length) return '';
    var li = function (time, txt) { return '<li><time>' + esc(time) + '</time><span>' + txt + '</span></li>'; };
    return '<section class="an-panel"><h3>Airway, team &amp; time-out</h3><ul class="an-hist">' +
      (to ? li(fmtTime(to.at), 'Time-out ' + (to.complete ? 'complete' : '— not done: ' + esc(to.open.join(', '))) + '<small>' + esc(to.by) + '</small>') : '') +
      devs.map(function (d) { return li(fmtTime(d.at), esc(devShort(d) + ' ' + [d.size, d.cuff, d.site].filter(Boolean).join(', ')) + '<small>' + (d.end ? 'Removed ' + esc(fmtTime(d.end)) : 'In place') + '</small>'); }).join('') +
      vents.map(function (v) { return li(fmtTime(v.at), esc(['Ventilation: ' + A.VENT[v.mode]].concat(ventBits(v).map(function (b) { return b[2]; })).join(' · '))); }).join('') +
      st.map(function (x) { return li(fmtTime(x.from), esc(A.ROLES[x.role] + ' ' + x.name) + '<small>' + (x.to ? 'Left ' + esc(fmtTime(x.to)) : 'On the case') + '</small>'); }).join('') + '</ul></section>';
  }
  function confirmChip(r) {
    if (!A.isConfirmed(r)) return '<button type="button" class="an-pill unconf" id="anConfirm">Not confirmed</button>';
    if (!r.confirmed) return '';   /* records from before n161 */
    var pc = playing('conf:' + r.id, 900);
    return '<span class="an-pill conf' + (pc !== null ? ' drawn' : '') + '"' + (pc !== null ? ' style="--an-d:-' + pc + 'ms"' : '') + ' title="Confirmed by ' + esc(r.confirmed.by) + ' at ' + esc(fmtTime(r.confirmed.at)) + '">' + icon('checkd', { scale: 's' }) + 'Confirmed</span>';
  }
  /* the patient summary under the name: code status, allergies, ASA, procedure — always on screen */
  function summaryHTML(r) {
    var p = r.patient, ro = r.status === 'signed', tag = function (cls, k, v, aria) { return '<button type="button" class="an-sum-i ' + cls + '" data-sum aria-label="' + esc(aria) + '"><span class="k">' + k + '</span><span class="v">' + v + '</span></button>'; };
    var cs = codeOf(r), fl = r.kind === 'case' && sheetCode() ? ', from Flow' : '';
    var code = cs === 'DNR' ? tag('dnr', 'Code', resusPill(cs, 'mini'), 'Code status: do not resuscitate' + fl) : CODE_LABEL[cs] ? tag('cpr', 'Code', resusPill(cs, 'mini'), 'Code status: ' + RESUS_NAME[cs] + fl) : tag('none', 'Code', 'Not recorded', 'Code status not recorded. Add it');   /* n179: the Code item as before, with Flow's trace */
    var alg = p.allergies ? tag('alg', 'Allergies', esc(p.allergies), 'Allergies: ' + p.allergies) : p.nka ? tag('nka', 'Allergies', 'None known', 'No known allergies') : tag('none', 'Allergies', 'Not recorded', 'Allergies not recorded. Add them');
    var asa = p.asa ? tag('', 'ASA', esc(p.asa + (p.emergency ? 'E' : '')), 'ASA ' + p.asa + (p.emergency ? ' emergency' : '')) : '';
    var pr = r.procedure ? tag('proc', 'Procedure', esc(r.procedure), 'Procedure: ' + r.procedure) : '';
    var to = A.timeoutStatus(r), tmo = to ? (to.complete ? tag('cpr', 'Time-out', 'Done ' + esc(fmtTime(to.at)), 'Time-out done at ' + fmtTime(to.at)) : tag('alg', 'Time-out', to.open.length + ' not done', 'Time-out: ' + to.open.length + ' items not done')) : (r.status === 'planned' || r.status === 'active' ? tag('none', 'Time-out', 'Not done', 'Time-out not done yet. Do it') : '');
    var tn = teamNames(r, now()), me = !WATCH && S.me && tn.indexOf(S.me) < 0 && (r.status === 'planned' || r.status === 'active');   /* cc6: a watcher isn't told to add themselves */
    var team = me ? tag('alg', 'Team', 'You’re not on it', 'You are not listed on the team. Add yourself') : tag('', 'Team', String(tn.length), 'Team: ' + tn.join(', '));
    return '<div class="an-sum' + (ro ? ' ro' : '') + '" role="group" aria-label="Patient summary">' + code + alg + asa + pr + tmo.replace('data-sum', 'data-sto') + team.replace('data-sum', 'data-steam') + (S.mode === 'server' && S.me ? '<span class="an-who">Charting as <b>' + esc(S.me) + '</b></span>' : '') + '</div>';   /* PVX-N435 */
  }
  function confirmSheet(r, then) {
    var p = r.patient, w = A.weightAt(r, now()), lw = lastWeighed(r);
    var rows = [['Species', [cap(p.species), p.breed, p.sex, p.age].filter(Boolean).join(' · ')], ['Weight', w ? sig(w) + ' kg' + (lw && lw.method === 'estimated' ? ' (estimated)' : '') : 'No weight yet'], ['Procedure', r.procedure || 'Not entered'],
      ['Code status', p.cpr || 'Not recorded'], ['Allergies', p.allergies || (p.nka ? 'None known' : 'Not recorded')]];
    openSheet({
      title: 'Confirm patient', primary: 'Confirm patient',
      body: '<div class="an-cfm"><span class="ic" aria-hidden="true">' + icon('idcheck') + '</span><b>' + esc(p.name) + '</b><small>Check this against the patient’s cage card or ID band.</small></div>' +
        '<dl class="an-dl">' + rows.map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>' +
        '<button type="button" class="an-btn plain" data-cedit style="align-self:flex-start">Something’s wrong — edit details</button>',
      init: function (wr) { $('[data-cedit]', wr).onclick = function () { leaveTo(wr, function () { patientSheet(r); }, 'Discard and edit details'); }; },
      submit: function () { fire('conf:' + r.id); change(r.id, { type: 'confirm' }); if (then) setTimeout(function () { var r2 = recOf(r.id); if (r2) then(r2); }, 60); }
    });
  }
  /* charting waits for the patient to be confirmed: the action asks first, then carries on */
  function needConfirm(r, go) { if (A.isConfirmed(r) || r.status === 'signed') return go(r); confirmSheet(r, go); }
  function outputSheet(r) {
    var opts = Object.keys(A.OUTPUTS).map(function (k) { return [k, A.OUTPUTS[k]]; });
    openSheet({
      title: 'Output', primary: 'Add', quiet: true,
      ready: function (w) { var m = num(val(w, 'mL')); return !!val(w, 'kind') && m !== null && m > 0; },
      body: '<div class="an-f"><span class="lab">What was measured</span>' + chips('kind', opts, '') + '</div>' +
        '<div class="an-f"><label for="oV">Volume</label><div class="an-unit"><input class="an-in an-tnum" id="oV" name="mL" inputmode="decimal" autocomplete="off" enterkeyhint="done"><span class="u">mL</span></div><span class="hint">For blood loss, include suction and weighed sponges.</span></div>' +
        '<div class="an-f"><label for="oN">Note</label><input class="an-in" id="oN" name="note" maxlength="200" autocomplete="off"></div>' + timeField(now()),
      focus: '.an-chip', init: function (w) { bindTime(w); bindChips(w); },
      submit: function (w) {
        if (!val(w, 'kind')) bad('Choose what was measured.');
        var ml = num(val(w, 'mL')); if (ml === null || ml <= 0) bad(val(w, 'mL').trim() && ml === null ? 'Enter the volume as a number.' : 'Enter the volume in mL.', 'mL');   /* PVX-N456 */
        change(r.id, { type: 'output', kind: val(w, 'kind'), mL: ml, note: val(w, 'note'), at: readTime(w, r), eid: A.uid('o') });
      }
    });
  }
  function balanceHTML(r, t) {
    var b = A.balance(r, t), w = A.weightAt(r, t), sgn = function (x) { return (x > 0 ? '+' : x < 0 ? '−' : '') + sig(Math.abs(x)); };
    if (!b.inTotal && !b.outTotal) return '';
    var line = function (k, v, sub2) { return '<tr><td>' + k + '</td><td>' + sig(v) + ' mL</td><td>' + (sub2 || '') + '</td></tr>'; };
    return '<section class="an-panel an-bal"><h3>Fluid balance <small>' + (r.end ? 'whole case' : 'so far') + '</small></h3><table class="an-tot"><tbody>' +
      '<tr class="hd"><th scope="rowgroup" colspan="3">In</th></tr>' + line('Fluids', b.fluids) + (b.drugs ? line('Drug volumes', b.drugs) : '') +
      '<tr class="hd"><th scope="rowgroup" colspan="3">Out</th></tr>' + line('Blood loss', b.out.ebl) + line('Urine', b.out.urine, b.urineRate !== null ? sig(b.urineRate) + ' mL/kg/h' : '') + (b.out.other ? line('Other', b.out.other) : '') +
      '<tr class="net"><td>Net</td><td>' + sgn(b.net) + ' mL</td><td>' + (w ? sgn(b.net / w) + ' mL/kg' : '') + '</td></tr></tbody></table></section>';
  }
  function statusPill(r) {
    if (r.status === 'active') return '<span class="an-pill active">Under anesthesia</span>';
    if (r.status === 'signed') return '<span class="an-pill signed">Signed</span>';
    if (A.inRecovery(r)) return '<span class="an-pill rec">In recovery</span>';
    if (r.status === 'ended') return '<span class="an-pill warn">Ended · Not signed</span>';
    return '<span class="an-pill">Planned</span>';
  }
  function sheetListHTML() {
    var recs = sheetRecs(), nm = (PRE && PRE.name) || 'this patient';
    if (!autoOpened && (S.mode !== 'server' || S.loaded)) { autoOpened = true; var openOne = recs.filter(function (r) { return r.status === 'planned' || r.status === 'active'; })[0]; if (openOne) setTimeout(function () { location.hash = 'r=' + openOne.id; }, 0); }
    var cards = recs.map(function (r) { var w = A.weightAt(r, now());
      return '<li><a class="an-card" href="#r=' + esc(r.id) + '" data-open="' + esc(r.id) + '"><span class="t"><b>' + esc(r.procedure || 'Anesthesia') + '</b>' + statusPill(r) + '</span><span class="s">' + esc(r.start ? fmtDate(r.start) + ' · ' + fmtTime(r.start) + (r.end ? '–' + fmtTime(r.end) : '') : 'Created ' + fmtDate(r.created_at)) + (w ? ' · ' + sig(w) + ' kg' : '') + '</span><span class="m">' + esc(r.team.resident || '') + (r.team.supervisor ? ' · ' + esc(r.team.supervisor) : '') + '</span></a></li>'; }).join('');
    return '<header class="an-lhead an-shead"><div><h2>Anesthesia</h2><p>' + (recs.length ? recs.length + (recs.length === 1 ? ' record' : ' records') + ' for ' + esc(nm) : 'No anesthesia record for ' + esc(nm) + ' yet') + '</p></div>' +
      '<button type="button" class="an-btn primary" id="anNew" title="Start charting anesthesia for this patient (' + kt('N') + ')" aria-keyshortcuts="Alt+N">' + icon('plus') + 'Start anesthesia record…</button></header>' +
      (S.mode === 'server' && !S.loaded ? '<ul class="an-list" aria-busy="true"><li><div class="an-skel" aria-hidden="true"><i></i><i></i><i></i></div></li></ul>'
        : recs.length ? '<ul class="an-list">' + cards + '</ul>' : '<div class="an-empty"><b>Ready when ' + esc(nm) + ' goes under</b>Start a record and the patient’s name, weight, code status and allergies come from this treatment sheet.</div>') +
      '<p class="an-save an-vh" id="anSave"></p><p class="an-vh" role="status" id="anSaveLive"></p>';
  }
  function listHTML() {
    if (SHEET) return sheetListHTML();
    var recs = allIds().map(recOf).filter(Boolean);
    var F = { active: function (r) { return r.status === 'planned' || r.status === 'active'; }, ended: function (r) { return r.status === 'ended'; }, signed: function (r) { return r.status === 'signed'; } };
    var counts = { active: recs.filter(F.active).length, ended: recs.filter(F.ended).length, signed: recs.filter(F.signed).length };
    /* PVX-N440 · Searching: a search field scoped to the tab, once the list is long enough to need one */
    var q = String(S.find || '').trim().toLowerCase(), words = q ? q.split(/\s+/) : [];
    var hay = function (r) { var p = r.patient || {}, t = r.team || {}; return [p.name, p.species, p.breed, r.procedure, t.resident, t.supervisor, r.start ? fmtDate(r.start) : fmtDate(r.created_at)].filter(Boolean).join(' ').toLowerCase(); };
    var match = function (r) { if (!words.length) return true; var h = hay(r); return words.every(function (w) { return h.indexOf(w) > -1; }); };
    var TABN = { active: 'In progress', ended: 'To sign', signed: 'Signed' }, SCOPE = { active: 'records in progress', ended: 'records to sign', signed: 'signed records' }[S.filter];
    var findOn = recs.length >= 7 || !!q;
    var shown = recs.filter(F[S.filter]).filter(match).sort(listSort);   /* PVX-N444: the sort the column headings set */
    /* PVX-N450 · HIG Search fields: the most relevant first (the patient's name has every word), and matches in the other tabs are named */
    var nameHit = function (r) { var n = String((r.patient && r.patient.name) || '').toLowerCase(); return words.every(function (w) { return n.indexOf(w) > -1; }) ? 1 : 0; };
    if (words.length) shown.sort(function (a, b) { return nameHit(b) - nameHit(a) || listSort(a, b); });
    var alsoIn = q && shown.length ? ['active', 'ended', 'signed'].filter(function (k) { return k !== S.filter; }).map(function (k) { return [k, recs.filter(F[k]).filter(match).length]; }).filter(function (x) { return x[1]; }) : [];
    var findHTML = findOn ? '<div class="an-find" role="search">' + icon('search') + '<input type="search" class="an-in" id="anFind" placeholder="Search ' + SCOPE + '" aria-label="Search ' + SCOPE + '" aria-keyshortcuts="/" value="' + esc(S.find || '') + '" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></div>' : '';
    var noneHTML = '';
    if (q && !shown.length) { var elsewhere = ['active', 'ended', 'signed'].filter(function (k) { return k !== S.filter; }).map(function (k) { return [k, recs.filter(F[k]).filter(match).length]; }).filter(function (x) { return x[1]; });
      noneHTML = '<div class="an-empty" role="status"><b>No ' + SCOPE + ' match “' + esc(String(S.find).trim()) + '”</b>' + (elsewhere.length ? '<span class="an-findin">Found in ' + elsewhere.map(function (x) { return '<button type="button" class="an-btn plain strong" data-f2="' + x[0] + '">' + TABN[x[0]] + ' · ' + x[1] + '</button>'; }).join(' ') + '</span>' : 'The search looks at the patient’s name, species and breed, the procedure, the team and the date.') + '</div>'; }
    var tab = function (k, l) { return '<button type="button" role="radio" data-f="' + k + '" aria-checked="' + (S.filter === k) + '" tabindex="' + (S.filter === k ? 0 : -1) + '">' + l + (counts[k] ? ' · ' + counts[k] : '') + '</button>'; };
    var cards = shown.map(function (r) {
      var w = A.weightAt(r, now()), p = r.patient;
      return '<li><a class="an-card" href="#r=' + esc(r.id) + '" data-open="' + esc(r.id) + '"><span class="t"><b>' + esc(p.name || 'Unnamed training patient') + '</b>' + statusPill(r) + '</span>' +
        '<span class="s">' + esc([cap(p.species), p.breed].filter(Boolean).join(' · ')) + (w ? ' · ' + sig(w) + ' kg' : ' · <span style="color:var(--an-amber-ink);font-weight:600">No weight</span>') + '</span>' +
        '<span class="s">' + esc(r.procedure || 'No procedure entered') + '</span>' +
        '<span class="m">' + kindPill(r) + esc(r.start ? fmtDate(r.start) + ' · ' + fmtTime(r.start) : 'Created ' + fmtDate(r.created_at)) + (r.team.resident ? ' · ' + esc(r.team.resident) : '') + '</span></a></li>';
    }).join('');
    var empty = { active: ['No training records in progress', 'Start a training record for the patient you are about to anesthetize.'], ended: ['Nothing waiting to be signed', 'Ended records appear here until they are signed.'], signed: ['No signed records yet', 'Signed records stay here, read-only.'] }[S.filter];
    return '<header class="an-lhead"><div><h1>Anesia</h1><p>Anesthesia records for training. They are not part of the medical record.</p></div>' +
      (S.denied ? '' : '<button type="button" class="an-btn primary" id="anNew" title="Start a record for the patient you’re about to anesthetize (' + kt('N') + ')" aria-keyshortcuts="Alt+N">' + icon('plus') + 'New training record…</button>') + '</header>' +
      (S.mode === 'local' ? '<div class="an-banner info"><span><b>Preview.</b> Records are saved on this device only.</span></div>' : '') +
      '<div class="an-seg" role="radiogroup" aria-label="Show records" data-rove="radio">' + tab('active', 'In progress') + tab('ended', 'To sign') + tab('signed', 'Signed') + '</div>' + findHTML +
      (S.mode === 'server' && S.denied && !S.loaded ? waitNote() : S.mode === 'server' && !S.loaded ? '<ul class="an-list" aria-busy="true" aria-label="Loading records">' + [1, 2, 3].map(function () { return '<li><div class="an-skel" aria-hidden="true"><i></i><i></i><i></i></div></li>'; }).join('') + '</ul><p class="an-vh" role="status">Loading records…</p>' + waitNote()
        : shown.length ? sortHead(shown.length) + '<ul class="an-list">' + cards + '</ul>' +
          (alsoIn.length ? '<p class="an-findin an-also">Also in ' + alsoIn.map(function (x) { return '<button type="button" class="an-btn plain strong" data-f2="' + x[0] + '">' + TABN[x[0]] + ' · ' + x[1] + '</button>'; }).join(' ') + '</p>' : '') +
          (q ? '<p class="an-vh" role="status">' + shown.length + (shown.length === 1 ? ' record' : ' records') + ' found' + alsoIn.map(function (x) { return ', ' + x[1] + ' in ' + TABN[x[0]]; }).join('') + '</p>' : '') : noneHTML || '<div class="an-empty"><b>' + empty[0] + '</b>' + empty[1] + '</div>') +
      '<p class="an-save an-vh" id="anSave"></p><p class="an-vh" role="status" id="anSaveLive"></p>';
  }
  function cap(s) { s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
  /* PVX-N444 · HIG Lists and tables: column headings that say what each column is, and sort the list (again reverses it) */
  var SORTS = { name: ['Patient', 'patient', function (r) { return (r.patient && r.patient.name) || ''; }], kind: ['Animal', 'animal', function (r) { var p = r.patient || {}; return [p.species, p.breed].filter(Boolean).join(' '); }],
    proc: ['Procedure', 'procedure', function (r) { return r.procedure || ''; }], date: ['Date', 'date', function (r) { return r.start || r.created_at || 0; }] };
  function sortNow() { if (!S.sort) { var v = lsGet('sort'); S.sort = v && SORTS[v.k] && (v.d === 1 || v.d === -1) ? v : { k: 'date', d: -1 }; } return S.sort; }
  function sortWords(k, d) { return k === 'date' ? (d < 0 ? 'newest first' : 'oldest first') : (d > 0 ? 'A to Z' : 'Z to A'); }
  function listSort(a, b) {
    var s = sortNow(), f = SORTS[s.k][2], x = f(a), y = f(b), dt = (b.start || b.created_at || 0) - (a.start || a.created_at || 0);
    if (s.k === 'date') return (x - y) * s.d || 0;
    if (!x !== !y) return x ? -1 : 1;   /* an empty value goes last either way */
    return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' }) * s.d || dt;
  }
  function sortHead(n) {
    var s = sortNow(), plain = s.k === 'date' && s.d < 0;
    var head = '<div class="an-lcols" role="group" aria-label="Sort records">' + ['name', 'kind', 'proc', 'date'].map(function (k) {
      var on = s.k === k;
      return '<button type="button" class="an-lcol' + (on ? ' on' : '') + '" data-sort="' + k + '" aria-pressed="' + on + '" title="' + (on ? 'Sorted ' + sortWords(k, s.d) + '. Click to reverse.' : 'Sort by ' + SORTS[k][1]) + '">' + SORTS[k][0] +
        (on ? '<span class="an-vh">, sorted ' + sortWords(k, s.d) + '</span><span class="an-sarr' + (s.d < 0 ? ' dn' : '') + '" aria-hidden="true"></span>' : '') + '</button>';
    }).join('') + '</div>';
    var note = plain || n < 2 ? '' : '<p class="an-sortnote">Sorted by ' + SORTS[s.k][1] + ', ' + sortWords(s.k, s.d) + '<button type="button" class="an-btn plain sm" data-sort0>Sort by date</button></p>';
    return head + note;
  }
  function bindList() {
    if (!$('[data-f]') && !$('#anNew')) return;
    $$('[data-f]').forEach(function (b) { b.onclick = function () { S.filter = b.getAttribute('data-f'); lsSet('filter', S.filter); render(); var t = $('[data-f="' + S.filter + '"]'); if (t) t.focus(); }; });
    /* PVX-N440 · the search field: filters as you type, Esc clears it; a match in another tab is one tap away */
    var fi = $('#anFind');
    if (fi) {
      fi.oninput = function () { var pos = fi.selectionStart; S.find = fi.value; render(); var g = $('#anFind'); if (g) { g.focus(); try { g.setSelectionRange(pos, pos); } catch (x) { } } };
      fi.onkeydown = function (e) { if (e.key === 'Escape' && fi.value) { e.preventDefault(); e.stopPropagation(); S.find = ''; render(); var g = $('#anFind'); if (g) g.focus(); } };
    }
    $$('[data-f2]').forEach(function (b) { b.onclick = function () { S.filter = b.getAttribute('data-f2'); lsSet('filter', S.filter); render(); var g = $('#anFind'); if (g) g.focus(); }; });
    $$('[data-open]').forEach(function (b) { b.onclick = function (e) { if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0)) return;   /* n211: a modified click opens the record in its own window */
      if (e) e.preventDefault(); var id = b.getAttribute('data-open'); morph(b, function () { location.hash = 'r=' + id; route(); S.skipHash = 'r=' + id; }, '.an-id'); }; });
    var nb0 = $('#anNew'); if (nb0) nb0.onclick = function () { patientSheet(null); };   /* PVX-N436 */
    /* PVX-N444 · HIG Lists and tables */
    $$('[data-sort]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-sort'), s = sortNow();
      S.sort = s.k === k ? { k: k, d: -s.d } : { k: k, d: k === 'date' ? -1 : 1 }; lsSet('sort', S.sort); render(); var g = $('[data-sort="' + k + '"]'); if (g) g.focus();
      srSay('Sorted by ' + SORTS[k][1] + ', ' + sortWords(k, S.sort.d)); }; });
    var s0 = $('[data-sort0]'); if (s0) s0.onclick = function () { S.sort = { k: 'date', d: -1 }; lsSet('sort', S.sort); render(); var l = $('.an-list .an-card'); if (l) l.focus(); srSay('Sorted by date, newest first'); };
    if (S.was) { var age = Date.now() - S.was.at, wa = $('[data-open="' + S.was.id + '"]');
      if (age > 1400) S.was = null;
      else if (wa) { var wl = wa.parentElement; wl.classList.add('an-was'); wl.style.setProperty('--an-was-d', -age + 'ms');
        if (!S.was.focused || document.activeElement === document.body) { S.was.focused = true; try { wa.focus({ preventScroll: true }); } catch (x) { wa.focus(); }
          var rc = wa.getBoundingClientRect(); if (rc.top < 0 || rc.bottom > innerHeight) wa.scrollIntoView({ block: 'center' }); } } }
  }

  /* ----- record (n152: iPad-first; a Now column; the weight beside the name; one row per drug; empty groups hidden) ----- */
  function lastWeighed(r) { return (r.patient.weights || []).filter(function (x) { return !x.void; }).sort(function (a, b) { return b.at - a.at; })[0] || null; }
  function liveVitals(r) { return r.vitals.filter(function (v) { return !v.void; }).sort(function (a, b) { return a.at - b.at; }); }
  function vitalsDue(r, t) {
    if (r.status !== 'active') return null;
    var vs = liveVitals(r), last = vs.length ? vs[vs.length - 1].at : r.start;
    var m = Math.floor((t - last) / MIN); return m >= DUE_MIN ? m : null;
  }
  function inspectorOpen() { if (S.inspector === null) { var v = lsGet('inspector'); S.inspector = v === null ? window.innerWidth >= 1600 : !!v; } return S.inspector; }

  /* n208: the compact title (HIG Toolbars: a large title becomes a standard title as you scroll) */
  function compactTitle(r, t) {
    var nm = esc(r.patient.name || 'Training patient'), st = r.status === 'active' ? dur(t - r.start) : A.inRecovery(r) ? 'In recovery ' + dur(t - r.recovery.start)
      : r.status === 'signed' ? 'Signed' : r.status === 'ended' ? 'Ended' : 'Planned';
    return '<b>' + nm + '</b><span class="an-tbt-s"> · ' + esc(st) + '</span>';
  }
  /* PVX-N446 · HIG Buttons: a push button that opens a sheet asking for more ends in "…" (toolbar items don't) */
  function recordHTML(r) {
    var t = now(), w = A.weightAt(r, t), p = r.patient, signed = r.status === 'signed', live = r.status === 'active';
    var lw = lastWeighed(r), due = vitalsDue(r, t), insp = inspectorOpen();
    var clock = live ? '<div class="an-clock"><b>' + dur(t - r.start) + '</b><span>Anesthesia time</span></div>'
      : A.inRecovery(r) ? '<div class="an-clock"><b>' + dur(t - r.recovery.start) + '</b><span>Recovery time</span></div>'
      : r.start && r.end ? '<div class="an-clock"><b>' + dur(r.end - r.start) + '</b><span>' + fmtTime(r.start) + '–' + fmtTime(r.end) + '</span></div>' : '';
    var main = r.status === 'planned' ? '<button type="button" class="an-btn primary an-dc" id="anStart">Start anesthesia…</button>'
      : live ? '<button type="button" class="an-btn an-dc" id="anEnd">' + icon('stop') + 'End anesthesia…</button>'
      : A.inRecovery(r) ? '<button type="button" class="an-btn an-dc" id="anREnd">' + icon('stop') + 'End recovery…</button>'
      : r.status === 'ended' ? '<button type="button" class="an-btn primary an-dc" id="anSign">' + icon('check') + 'Sign record</button>'
      : '<button type="button" class="an-btn an-dc" id="anAdd">' + icon('compose') + 'Add addendum…</button>';
    var facts = [cap(p.species), p.breed, p.sex, p.age].filter(Boolean).map(esc).join(' · '), conf = A.isConfirmed(r);
    var head = '<header class="an-rhead"><a class="an-back" href="#">' + icon('back', { scale: 'l' }) + (SHEET ? 'Anesthesia' : 'Records') + '</a>' +
      '<div class="an-id"><h1>' + esc(p.name || 'Unnamed training patient') + statusPill(r) + kindPill(r, true) + confirmChip(r) + presenceChip(r) + '</h1>' +
      '<div class="sub"><span>' + (facts || 'No details yet') + '</span><button type="button" class="an-info" id="anPatient" title="' + (signed ? 'See' : 'See and edit') + ' the patient’s details" aria-label="Patient details">' + icon('info') + '</button></div></div>' +
      '<button type="button" class="an-wbig' + (w ? '' : ' none') + '" id="anWeight"' + (signed ? ' disabled' : '') + ' aria-label="' + (w ? 'Weight ' + sig(w) + ' kilograms' + (lw ? ', weighed ' + fmtTime(lw.at) : '') + '. Change weight' : 'No weight. Add weight') + '">' +
      (w ? '<b>' + sig(w) + '<span> kg</span></b><small>' + (lw ? (lw.method === 'estimated' ? 'Estimated ' : 'Weighed ') + fmtTime(lw.at) : '') + '</small>' : '<b>' + icon('scale', { slash: true, scale: 's' }) + 'No weight</b><small>Add weight</small>') + '</button>' +
      '<div class="an-ract"><span class="an-save" id="anSave" aria-hidden="true"></span>' + clock + main +
      '<button type="button" class="an-btn icon" id="anExpand" aria-pressed="' + XP + '" aria-label="' + (XP ? 'Exit expanded view' : 'Expand record') + '" title="' + (XP ? 'Return to the usual view (' + kt('F') + ' or Esc)' : 'Fill the window with the record (' + kt('F') + ')') + '" aria-keyshortcuts="Alt+F"><span class="ic-out">' + icon('expand') + '</span><span class="ic-in">' + icon('collapse') + '</span></button>' +
      '<button type="button" class="an-btn icon" id="anShare" aria-label="' + (S.mode !== 'server' || !navigator.share ? 'Copy link to this record' : 'Share link to this record') + '" title="' + (S.mode !== 'server' ? 'Copy a link to this Preview record' : (navigator.share ? 'Share' : 'Copy') + ' a link that opens this record for signed-in staff') + '">' + icon('share') + '</button>' +
      (r.status === 'ended' || r.status === 'signed' ? '<button type="button" class="an-btn icon" id="anPrint" aria-label="Print record" title="Print this record (' + kt('P', 1) + ')">' + icon('print') + '</button>' : '') + '</div>' + summaryHTML(r) + '</header><p class="an-vh" role="status" id="anSaveLive"></p>';
    var banners = '';
    if (!conf && !signed) banners += '<div class="an-confirm" role="alert"><span class="ic" aria-hidden="true">' + icon('idcheck') + '</span><span><b>Confirm the patient</b>Check the name, weight and procedure against the cage card before you chart.</span><button type="button" class="an-btn danger" id="anConfirmB">Confirm patient</button></div>';
    if (!w && !signed) banners += '<div class="an-banner"><span><b>No weight on file.</b> Per-kg doses can’t be calculated and per-kg infusions can’t start. Doses given now are typed in mg and confirmed.</span><button type="button" class="an-btn tinted" data-act="weight">Add weight…</button></div>';
    if (S.pumpNotice && S.pumpNotice.id === r.id && S.pumpNotice.items.length) banners += '<div class="an-banner info" role="alert"><span><b>Weight changed — set the pumps.</b> ' + S.pumpNotice.items.map(function (x) { return esc(x.name) + ' ' + (x.from === null ? '—' : sig(x.from)) + ' → <b>' + (x.to === null ? '—' : sig(x.to)) + ' mL/h</b>'; }).join(' · ') + '</span><button type="button" class="an-btn tinted" id="anPumpsSet">Mark pumps set</button></div>';
    /* n196: the Tips banner became single-feature tips at the foot of the chart (tipHTML) */
    var ps = signed ? playing('sign:' + r.id, 1100) : null;
    if (signed) banners += '<div class="an-banner info an-signed' + (ps !== null ? ' just' : '') + '"' + (ps !== null ? ' style="--an-d:-' + ps + 'ms"' : '') + '><span class="an-seal" aria-hidden="true">' + icon('lockd') + '</span><span><b>Signed ' + esc(fmtDate(r.signed.at) + ', ' + fmtTime(r.signed.at)) + ' by ' + esc(r.signed.by) + '.</b> The record is read-only. Corrections go in an addendum.</span></div>';
    var dis = signed ? ' disabled' : '';
    var dk = 'due:' + r.id + ':' + (r.vitals.length ? r.vitals[r.vitals.length - 1].at : r.start); if (due && live && !fired(dk)) fire(dk); var bp2 = due ? playing(dk, 900) : null;
    var tools = '<div class="an-tools" role="toolbar" aria-label="Chart" data-rove="toolbar">' +
      '<button type="button" class="an-btn primary an-dc" data-act="vitals"' + dis + ' aria-label="Vitals now' + (due ? ', vitals due ' + due + ' minutes' : '') + '" title="Chart heart rate, blood pressure and the other vitals (' + kt('V') + ')" aria-keyshortcuts="Alt+V">' + (bp2 !== null ? '<span class="an-beat" style="animation-delay:-' + bp2 + 'ms">' + icon('heart') + '</span>' : icon('heart')) + '<span class="t">Vitals now</span>' + '</button>' +
      '<div class="an-group" role="group" aria-label="Chart a drug, infusion, gas or event">' +
      '<button type="button" class="an-btn" data-act="dose"' + dis + ' aria-label="Give drug" title="Chart a drug given, with its dose and route (' + kt('D') + ')" aria-keyshortcuts="Alt+D">' + icon('syringe') + '<span class="t">Give drug</span></button>' +
      '<button type="button" class="an-btn" data-act="infusion"' + dis + ' aria-label="Infusion" title="Start a drug or fluid running at a set rate (' + kt('I') + ')" aria-keyshortcuts="Alt+I">' + icon('drip') + '<span class="t">Infusion</span></button>' +
      '<button type="button" class="an-btn" data-act="gas"' + dis + ' aria-label="Gas" title="Set the inhalant or oxygen (' + kt('G') + ')" aria-keyshortcuts="Alt+G">' + icon('gas') + '<span class="t">Gas</span></button>' +
      '<button type="button" class="an-btn" data-act="event"' + dis + ' aria-label="Event" title="Chart a moment such as induction or intubation, or a note (' + kt('E') + ')" aria-keyshortcuts="Alt+E">' + icon('flag') + '<span class="t">Event</span></button>' +
      '<button type="button" class="an-btn" data-act="output"' + dis + ' aria-label="Output" title="Chart blood loss, urine or other output (' + kt('O') + ')" aria-keyshortcuts="Alt+O">' + icon('output') + '<span class="t">Output</span></button>' +
      '<button type="button" class="an-btn" data-act="airway"' + dis + ' aria-label="Airway" title="Chart a tube, line or catheter, or the ventilation (' + kt('A') + ')" aria-keyshortcuts="Alt+A">' + icon('airway') + '<span class="t">Airway</span></button></div>' +
      '<button type="button" class="an-btn an-pmore" id="anMore" aria-haspopup="menu" aria-expanded="false" aria-label="More charting tools" title="Show the other charting tools">' + icon('more') + '</button>' +   /* n204: phones */
      '<span class="sp"><span class="an-tbt" aria-hidden="true" title="Back to the top of the record">' + compactTitle(r, t) + '</span></span><div class="an-seg an-zoomseg" role="radiogroup" aria-label="Minutes per column" data-rove="radio">' +
      [5, 10, 15].map(function (m) { return '<button type="button" role="radio" data-zoom="' + m + '" aria-checked="' + (S.colMin === m) + '" tabindex="' + (S.colMin === m ? 0 : -1) + '" aria-label="' + m + ' minutes per column">' + m + ' min</button>'; }).join('') + '</div>' +
      '<button type="button" class="an-btn an-dc an-zoompop" id="anZoomPop" aria-haspopup="menu" aria-expanded="false" aria-label="Minutes per column: ' + S.colMin + '" title="Change how many minutes each column covers">' + S.colMin + ' min<span class="an-chev" aria-hidden="true"></span></button>' +   /* n208: the zoom when space is short */
      '<button type="button" class="an-btn an-dc" id="anInsp" aria-pressed="' + insp + '"' + (insp ? ' aria-controls="anInspector"' : '') + ' aria-label="Totals and history" aria-keyshortcuts="Alt+T" title="' + (insp ? 'Hide' : 'Show') + ' totals and the record’s history (' + kt('T') + ')">'   /* PVX-N445: ⌥T */ + icon('sidebar') + '<span class="t">Totals</span></button>' +
      '<button type="button" class="an-btn an-dc an-emb" id="anEmer" aria-haspopup="dialog" aria-label="Emergency drugs" aria-keyshortcuts="Alt+R" title="Show emergency drugs calculated for this patient (' + kt('R') + ')">' + icon('emer') + '<span class="t">Emergency</span></button></div>';   /* n208: set apart at the trailing edge */
    var ptitle = '<div class="an-ptitle" aria-hidden="true" title="Back to the top of the record">' + compactTitle(r, t) + '</div>';   /* n208: iPhone */
    return head + banners + ptitle + tools + '<div class="an-body' + (insp ? ' insp' : '') + (ps !== null ? ' settle' : '') + '"' + (ps !== null ? ' style="--an-d:-' + ps + 'ms"' : '') + '><section class="an-panel an-chartp' + (conf ? '' : ' unconf') + '" aria-labelledby="anChartH"><h2 class="an-vh" id="anChartH" style="font:inherit;margin:0">Anesthesia chart</h2>' + chartHTML(r) + tipHTML(r, signed, conf) + (conf ? (playing('conf:' + r.id, 900) !== null ? '<div class="an-wm gone" aria-hidden="true" style="animation-delay:-' + playing('conf:' + r.id, 900) + 'ms"><span>Confirm correct patient</span></div>' : '') : '<div class="an-wm" aria-hidden="true"><span>Confirm correct patient</span></div>') + '</section>' +
      nowHTML(r) + (insp ? '<aside class="an-side' + (S.opening === 'side' ? ' opening' : '') + '" id="anInspector" aria-label="Totals and history">' + sideHTML(r) + '</aside>' : '<aside class="an-side an-print-only" aria-hidden="true">' + sideHTML(r).replace(/ id="an[A-Za-z]+"/g, '') + '</aside>') + '</div>';
  }

  /* the Now column: how the patient is right now — big numbers, a short trend, the settings and pumps in force */
  var TILES = [['hr', 'HR', 'bpm'], ['spo2', 'SpO₂', '%'], ['bp', 'BP', 'mmHg'], ['etco2', 'EtCO₂', 'mmHg'], ['rr', 'RR', 'br/min'], ['temp', 'Temp', '°F']];
  /* n191: a minimum span per vital, so a small wobble looks small (centred on the readings) */
  var VSPAN = { hr: 30, spo2: 10, bp: 20, map: 20, etco2: 10, rr: 10, temp: 2 };
  var VCAP = { spo2: 100 };
  function vRange(vals, k) {
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), need = VSPAN[k] || 0;
    if (hi - lo < need) { var mid = (hi + lo) / 2; lo = mid - need / 2; hi = mid + need / 2; }
    if (hi === lo) { lo -= 1; hi += 1; }
    var cap = VCAP[k]; if (cap !== undefined && hi > cap) { lo -= hi - cap; hi = cap; }   /* SpO2 can't pass 100 % */
    if (lo < 0) { hi -= lo; lo = 0; }
    return [lo, hi];
  }
  function spark(vals, k) {
    if (vals.length < 2) return '';
    var rg = vRange(vals, k), lo = rg[0], hi = rg[1], W = 72, Hh = 22, span = hi - lo;
    var xy = vals.map(function (v, i) { return [Math.round(i / (vals.length - 1) * (W - 3)) + 1, Math.round((Hh - 3 - (v - lo) / span * (Hh - 6)) * 10) / 10]; });
    var pts = xy.map(function (q) { return q[0] + ',' + q[1]; }).join(' '), end = xy[xy.length - 1];
    return '<svg class="an-spark v-' + (k || '') + '" viewBox="0 0 ' + W + ' ' + Hh + '" width="' + W + '" height="' + Hh + '" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/><circle cx="' + end[0] + '" cy="' + end[1] + '" r="2" fill="currentColor"/></svg>';
  }
  /* (n171: the old Phosphor vitals icons are replaced by the Pravix Symbols v-* set) */

  function vIcon(k) { return icon('v-' + k, { fill: true, cls: 'an-vi' }); }
  var CHEV = '<svg class="an-chev" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M7 4.5l4.5 4.5L7 13.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function nowHTML(r) {
    var t = now(), vs = liveVitals(r), signed = r.status === 'signed', due = vitalsDue(r, t), live = r.status === 'active', past = signed || r.status === 'ended';   /* PVX-N435 */
    var last = function (k) { for (var i = vs.length - 1; i >= 0; i--) if (vs[i][k] !== undefined) return vs[i]; return null; };
    var series = function (k) { return vs.filter(function (v) { return v[k] !== undefined; }).slice(-12).map(function (v) { return v[k]; }); };
    var lastAt = vs.length ? vs[vs.length - 1].at : null;
    var tiles = TILES.map(function (m) {
      var k = m[0], v = k === 'bp' ? (last('sap') || last('map')) : last(k), val, aria;
      var unit = m[2];
      if (!v) { val = ''; aria = m[1] + ', no value yet'; }
      else if (k === 'bp') { val = v.sap !== undefined ? sig(v.sap) + '/' + (v.dap !== undefined ? sig(v.dap) : '—') : sig(v.map); if (v.sap !== undefined && v.map !== undefined) unit = '(' + sig(v.map) + ') mmHg'; else if (v.sap === undefined) unit = 'mmHg mean'; aria = 'Blood pressure ' + (v.sap !== undefined ? v.sap + ' over ' + (v.dap !== undefined ? v.dap : 'unknown') + ', ' : '') + (v.map !== undefined ? 'mean ' + v.map : ''); }
      else { val = sig(v[k]); aria = m[1] + ' ' + v[k] + ' ' + m[2]; }
      var age = v ? Math.floor((t - v.at) / MIN) : null, stale = !past && age !== null && age >= 15;   /* PVX-N435: an ended record's readings aren't late */
      var tk = r.id + ':' + k, pn = performance.now(); if (S.prevTiles[tk] !== undefined && S.prevTiles[tk].v !== val) { S.prevTiles[tk].until = pn + 600; MO.from[tk] = S.prevTiles[tk].v; fire('roll:' + tk); } var chg = !!(S.prevTiles[tk] && S.prevTiles[tk].until > pn); S.prevTiles[tk] = { v: val, until: S.prevTiles[tk] ? S.prevTiles[tk].until : 0 };   /* a new reading flashes once */
      return '<button type="button" class="an-tile' + (stale ? ' stale' : '') + (chg ? ' chg' : '') + '" data-vk="' + k + '"' + (signed ? (v ? ' data-ro="1"' : ' disabled') : '') + ' aria-label="' + esc(aria) + (v ? (past ? ', at ' + fmtTime(v.at) : ', ' + age + ' minutes ago') : '') + (signed ? (v ? '. Show the trend' : '') : '. Enter ' + m[1]) + (v && !signed && (matchMedia('(any-pointer:fine)').matches || matchMedia('(any-hover:hover)').matches) ? '. Press T for the trend' : '') + '" aria-keyshortcuts="T">' +
        '<span class="hd"><b class="tag v-' + k + '">' + vIcon(k) + m[1] + '</b>' + (signed ? '' : CHEV) + '</span>' +
        (v ? '<span class="v"><b' + (chg && MO.from[tk] ? ' class="an-roll"' : '') + '>' + (chg && MO.from[tk] && playing('roll:' + tk, 600) !== null ? rollHTML(MO.from[tk], val, playing('roll:' + tk, 600)) : val) + '</b><small>' + unit + '</small></span>' : '<span class="v nd">No data</span>') +
        '<span class="f"><span' + (v && !past ? ' data-at="' + v.at + '"' : '') + (v && v.at === lastAt && !stale ? ' class="same"' : '') + '>' + (v ? (past ? fmtTime(v.at) : age < 1 ? 'Just now' : age + ' min ago') : 'Not yet') + '</span>' + spark(series(k === 'bp' ? 'map' : k), k) + '</span></button>';
    }).join('');
    var gasRows = ['iso', 'sevo', 'o2'].map(function (a) { var g = A.gasAt(r, a, t); return g === null || (g === 0 && a !== 'o2') ? '' : '<button type="button" class="an-nrow" data-gas="' + a + '"' + (signed ? ' disabled' : '') + '><span class="an-key g-' + a + '">' + AGENT[a].name + '</span><b>' + sig(g) + ' <i>' + AGENT[a].unit + '</i></b></button>'; }).join('');
    var running = r.infusions.filter(function (i) { return !i.void && !i.end; });
    var pumps = running.map(function (i) {
      var d = A.drug(r, i.drugId) || {}, pp = A.pumpNow(r, i, t), rt = A.rateAt(i, t);
      return '<li><button type="button" class="an-nrow pmp" data-inf="' + i.id + '"><span><em class="an-dn">' + dot(d) + esc(d.name) + '</em><small>' + sig(rt) + ' ' + esc(i.unit) + '</small></span><b>' + (pp && pp.ok && pp.mLPerH !== null ? sig(pp.mLPerH) : '—') + ' <i>mL/h</i></b></button></li>';
    }).join('');
    var abx = A.abxStatus(r, r.end && r.end < t ? r.end : t), abxRows = abx.map(function (a) {
      var st = abxState(a, t, live);
      var nk = 'abx:' + r.id + ':' + a.drugId + ':' + a.dueAt; if ((st.cls === 'due' || st.cls === 'late') && live && !fired(nk)) { fire(nk); srSay(a.name + ' redose ' + (st.cls === 'late' ? 'is late' : 'is due')); }   /* n197 */ var np = playing(nk, 700);
      return '<button type="button" class="an-nrow an-abx ' + st.cls + '" data-abx="' + a.drugId + '"' + (signed ? ' disabled' : '') + ' aria-label="' + esc(a.name + ', last dose ' + fmtTime(a.last) + '. ' + st.aria) + '"><span><em class="an-dn"><span class="an-abxic' + (np !== null ? ' nudge' : '') + '"' + (np !== null ? ' style="animation-delay:-' + np + 'ms"' : '') + ' aria-hidden="true">' + icon('timer', { scale: 's' }) + '</span>' + esc(a.name) + '</em><small>Last ' + esc(fmtTime(a.last)) + (a.redoseMin ? ' · every ' + sig(a.redoseMin) + ' min' : '') + '</small></span><b' + (a.dueAt && live ? ' data-abxdue="' + a.dueAt + '"' : '') + '>' + esc(st.txt) + '</b></button>';
    }).join('');
    var devNow = (r.devices || []).filter(function (d) { return !d.void && !d.end; }), vnow = A.ventAt(r, t);
    var devRows = devNow.map(function (d) { return '<button type="button" class="an-nrow an-ndev" data-dev="' + d.id + '"' + (signed ? ' disabled' : '') + '><span><em class="an-dn">' + esc(devShort(d)) + '</em><small>' + esc([d.size, d.cuff, d.site].filter(Boolean).join(' · ')) + '</small></span><b><i>since</i> ' + esc(fmtTime(d.at)) + '</b></button>'; }).join('') +
      (vnow ? '<div class="an-nrow an-nbal"><span>Ventilation</span><b style="font-size:.9375rem">' + esc(A.VENT[vnow.mode]) + '</b></div>' : '');
    var fb = A.balance(r, r.end && r.end < t ? r.end : t), fbRow = (r.outputs || []).length ? '<h3>Fluid balance</h3><div class="an-nlist"><div class="an-nrow an-nbal"><span>In ' + sig(fb.inTotal) + ' · out ' + sig(fb.outTotal) + ' mL</span><b>' + (fb.net >= 0 ? '+' : '−') + sig(Math.abs(fb.net)) + ' <i>mL</i></b></div></div>' : '';
    var form = S.vOpen && S.vOpen === r.id && !signed ? vitalsFormHTML(r) : '';
    return '<aside class="an-nowcol" aria-label="Now">' + recoveryHTML(r, t) +
      '<div class="an-nh"><div><h2>' + (past ? 'Last readings' : 'Now') + '</h2>' + (lastAt ? '<p class="an-nlast">Last check ' + (live ? '<span data-last="' + lastAt + '">' + ago(t - lastAt) + '</span>' : 'at ' + fmtTime(lastAt)) + '</p>' : '<p class="an-nlast">No vitals yet</p>') + '</div>' + (due ? dueSay('vd:' + r.id + ':' + (lastAt || r.start), 'Vitals due') + '<span class="an-pill warn due">Vitals due · ' + due + ' min</span>' : past ? '' : '<span class="an-nt">' + fmtTime(t) + '</span>') + '</div>' +
      (form || '<div class="an-tiles">' + tiles + '</div>') +
      (abxRows ? '<h3>Antibiotics</h3><div class="an-nlist">' + abxRows + '</div>' : '') +
      (gasRows ? '<h3>Gases</h3><div class="an-nlist">' + gasRows + '</div>' : '') +
      (devRows ? '<h3>Airway &amp; lines</h3><div class="an-nlist">' + devRows + '</div>' : '') + fbRow +
      (pumps ? '<h3>Pumps</h3><ul class="an-nlist an-inf">' + pumps + '</ul>' : (live ? '' : '')) +
      '</aside>';
  }

  /* vitals typed straight into the Now column (Return moves to the next field; the last Return saves) */
  var VF = [['hr', 'HR', 'bpm'], ['rr', 'RR', 'br/min'], ['sap', 'SAP', 'mmHg'], ['dap', 'DAP', 'mmHg'], ['map', 'MAP', 'mmHg'], ['spo2', 'SpO₂', '%'], ['etco2', 'EtCO₂', 'mmHg'], ['temp', 'Temp', '°F']];
  var VF2 = [['fio2', 'FiO₂', '%'], ['etag', 'Et agent', '%'], ['tof', 'TOF', 'of 4']];
  function vitalsFormHTML(r) {
    var vs = liveVitals(r);
    return '<form class="an-vform' + (S.opening === 'vform' ? ' opening' : '') + '" id="anVForm" data-keep novalidate aria-label="New vitals"><div class="an-vgrid">' +
      VF.map(function (f) { return '<label class="an-vf" for="nv_' + f[0] + '"><span>' + f[1] + ' <i>' + f[2] + '</i></span><input class="an-in an-tnum" id="nv_' + f[0] + '" name="' + f[0] + '" inputmode="decimal" autocomplete="off" aria-describedby="nve_' + f[0] + '" enterkeyhint="' + (f[0] === 'temp' ? 'done' : 'next') + '"' + (f[0] === 'map' ? ' placeholder="Auto"' : '') + '><em class="err" id="nve_' + f[0] + '" data-ferr="' + f[0] + '"></em></label>'; }).join('') +
      '</div><button type="button" class="an-btn plain sm an-vmore an-disc" data-vmore aria-expanded="' + (S.vMore ? 'true' : 'false') + '" aria-controls="anVMore"><span class="an-disc-l"><span class="an-disc-t">More monitors</span><span class="an-disc-s" data-vmsum></span></span></button>'   /* PVX-N443: a disclosure triangle */ +
      '<div class="an-vgrid an-vgrid2" id="anVMore"' + (S.vMore ? '' : ' hidden') + '>' + VF2.map(function (f) { return '<label class="an-vf" for="nv_' + f[0] + '"><span>' + f[1] + ' <i>' + f[2] + '</i></span><input class="an-in an-tnum" id="nv_' + f[0] + '" name="' + f[0] + '" inputmode="decimal" autocomplete="off" aria-describedby="nve_' + f[0] + '" enterkeyhint="next"><em class="err" id="nve_' + f[0] + '" data-ferr="' + f[0] + '"></em></label>'; }).join('') +
      '<label class="an-vf an-vecg" for="nv_ecg"><span>ECG <i>rhythm</i></span><select class="an-sel" id="nv_ecg" name="ecg"><option value="">—</option>' + Object.keys(A.ECG).map(function (k) { return '<option value="' + k + '">' + esc(A.ECG[k]) + '</option>'; }).join('') + '</select><em class="err" id="nve_ecg" data-ferr="ecg"></em></label></div>' +
      '<div class="an-vwhen"><span data-when>At ' + (S.vTime ? fmtTime(S.vTime) : 'now') + '</span><button type="button" class="an-btn plain sm" data-vtime aria-expanded="false" aria-controls="nv_timebox">Change time</button></div>' +
      '<div class="an-vtime" id="nv_timebox" data-vtimebox hidden><input class="an-in an-tnum" type="time" name="time" id="nv_time" value="' + hhmm(S.vTime || now()) + '"></div>' +
      '<p class="formerr" role="alert" data-verr></p>' +
      '<div class="an-vdiscard" data-vdiscard hidden role="group" aria-label="Discard these vitals?"><span>Discard these vitals?</span><button type="button" class="an-btn sm" data-vkeep>Keep editing</button><button type="button" class="an-btn sm destr" data-vdrop>Discard</button></div>' +
      '<div class="an-vacts"><span class="sp"></span><button type="button" class="an-btn plain" data-vcancel>Cancel</button><button type="submit" class="an-btn primary">Save</button></div></form>';
  }
  function bindVitalsForm(r) {
    var f = $('#anVForm'); if (!f) return;
    var inputs = $$('input[inputmode]', f);
    inputs.forEach(function (inp) { inp.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; var vis = inputs.filter(function (x) { return !x.closest('[hidden]'); }), i = vis.indexOf(inp); if (i > -1 && i < vis.length - 1) { e.preventDefault(); vis[i + 1].focus(); } }); });
    var drop = function () { morph($('#anVForm'), function () { S.vOpen = null; S.keep = {}; S.vTime = null; dDel('draft:' + r.id); render(); }, '.an-tiles'); var b = $('[data-act=vitals]'); if (b) b.focus(); };
    var ecgSel = $('#nv_ecg', f), typed = function () { return inputs.some(function (i) { return i.value.trim() !== ''; }) || !!(ecgSel && ecgSel.value); };
    var vm = $('[data-vmore]', f); if (vm) vm.onclick = function () { S.vMore = !S.vMore; var box = $('#anVMore'); box.hidden = !S.vMore; vm.setAttribute('aria-expanded', String(S.vMore)); vmSum(); if (S.vMore) $('#nv_fio2').focus(); };
    /* PVX-N443 · HIG Disclosure controls: closed, it says what it holds (a hidden value is still saved) */
    function vmSum() { var sEl = vm && $('[data-vmsum]', vm); if (!sEl) return; var parts = [];
      if (!S.vMore) { VF2.forEach(function (x) { var el = $('#nv_' + x[0], f); if (el && el.value.trim()) parts.push(x[1] + ' ' + el.value.trim() + (x[2] === '%' ? ' %' : x[2] === 'of 4' ? ' of 4' : '')); }); if (ecgSel && ecgSel.value) parts.push('ECG ' + A.ECG[ecgSel.value]); }
      sEl.textContent = parts.length ? ' · ' + parts.join(' · ') : ''; }
    setTimeout(vmSum, 0);
    var askDrop = function () { if (!typed()) return drop(); var d = $('[data-vdiscard]', f); d.hidden = false; $('[data-vkeep]', f).focus(); };
    $('[data-vcancel]', f).onclick = askDrop;
    $('[data-vkeep]', f).onclick = function () { $('[data-vdiscard]', f).hidden = true; inputs[0].focus(); };
    $('[data-vdrop]', f).onclick = drop;
    f.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); if (!$('[data-vdiscard]', f).hidden) { $('[data-vdiscard]', f).hidden = true; inputs[0].focus(); } else askDrop(); } });
    var tbtn = $('[data-vtime]', f), tbox = $('[data-vtimebox]', f), tin = $('#nv_time');
    tbtn.onclick = function () { var open = tbox.hidden; tbox.hidden = !open; tbtn.setAttribute('aria-expanded', String(open)); tbtn.textContent = open ? 'Use now' : 'Change time'; $('[data-when]', f).textContent = open ? 'At the time below' : 'At now'; if (open) tin.focus(); else tin.dataset.touched = ''; };
    if (!tbox.hidden) { tbtn.setAttribute('aria-expanded', 'true'); tbtn.textContent = 'Use now'; }
    /* check each value as you leave it (it is still only saved with Save) */
    (function () { var vs = $('[type=submit]', f); if (!vs) return; var vr = function () { setTimeout(function () { vs.setAttribute('aria-disabled', String(!typed())); }, 0); };   /* n193 */
      f.addEventListener('input', vr); f.addEventListener('change', vr); vr(); setTimeout(vr, 200); })();
    inputs.forEach(function (inp) {
      inp.addEventListener('blur', function () {
        var k = inp.name, fe = $('[data-ferr="' + k + '"]', f); if (!fe) return;
        if (inp.value.trim() === '') { fe.textContent = ''; inp.removeAttribute('aria-invalid'); return; }
        var o = {}; o[k] = inp.value; var cv = A.checkVitals(o);
        if (cv.errors[k]) { fe.textContent = cv.errors[k]; inp.setAttribute('aria-invalid', 'true'); } else { fe.textContent = ''; inp.removeAttribute('aria-invalid'); }
      });
      inp.addEventListener('input', function () { var d = {}; inputs.forEach(function (i) { if (i.value) d[i.id] = { v: i.value }; }); dSet('draft:' + r.id, d); });
    });
    /* no "same as last": residents read every value off the monitor (n153 decision) */
    inputs.forEach(function (inp) { inp.addEventListener('input', function () { inp.classList.remove('filled'); }); });
    f.onsubmit = function (e) {
      e.preventDefault(); var v = {}, err = $('[data-verr]', f);
      $$('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); }); $$('[data-ferr]', f).forEach(function (x) { x.textContent = ''; });
      VF.concat(VF2).forEach(function (x) { var s = $('#nv_' + x[0]).value.trim(); if (s !== '') v[x[0]] = s; });
      if (ecgSel && ecgSel.value) v.ecg = ecgSel.value;
      var tb = $('[data-vtimebox]', f), at;
      try {
        at = tb.hidden ? now() : readClock($('#nv_time').value, r);
        if (!typed()) throw Object.assign(new Error('Enter at least one value.'), {});
        change(r.id, { type: 'vitals', values: v, at: at }, { quiet: true });
      } catch (ex) {
        err.textContent = ex.message;
        if (ex.errors) Object.keys(ex.errors).forEach(function (k) { var el = $('#nv_' + k), fe = $('[data-ferr="' + k + '"]', f); if (el) el.setAttribute('aria-invalid', 'true'); if (fe) fe.textContent = ex.errors[k]; });
        var bad1 = $('[aria-invalid]', f) || inputs[0]; bad1.focus(); return;
      }
      morph($('#anVForm'), function () { S.vOpen = null; S.keep = {}; S.vTime = null; dDel('draft:' + r.id); render(); }, '.an-tiles'); var b = $('[data-act=vitals]'); if (b) b.focus();
    };
  }

  /* the chart: one clock for every row; a group appears once it has something in it */
  function chartHTML(r) {
    var t = now(), colMs = S.colMin * MIN, sp = A.span(r, t);
    var from = Math.floor(sp.from / colMs) * colMs, to = Math.ceil(sp.to / colMs) * colMs;
    if (S.colMin > 5) { from -= colMs; to += colMs * 2; }
    var px = S.pxCol / colMs, W = Math.round((to - from) * px), live = r.status === 'active' || r.status === 'planned';
    var X = function (tt) { return Math.round((tt - from) * px); };
    var css = 'style="width:' + W + 'px;--an-col:' + S.pxCol + 'px"';
    var rows = [];
    function row(label, track, cls, h) { var g = /grp/.test(cls || ''); rows.push('<div class="an-row ' + (cls || '') + '"><div class="an-lab' + (g ? ' grp" role="heading" aria-level="3' : '') + '">' + (g ? label : label.replace('<b', '<b role="heading" aria-level="4"')) + '</div><div class="an-trk an-grid-bg' + (/both/.test(cls || '') ? ' both' : '') + '" ' + css.replace('style="', 'style="' + (h ? 'min-height:' + h + ';' : '')) + '>' + track + '</div></div>'); }
    var ticks = '';
    for (var tt = from; tt < to; tt += colMs) { var d0 = new Date(tt); ticks += '<span class="an-tick' + (d0.getMinutes() === 0 ? ' hr' : '') + '" style="left:' + X(tt) + 'px;width:' + S.pxCol + 'px">' + fmtTime(tt).replace(/ (AM|PM)/, d0.getMinutes() === 0 ? ' $1' : '') + '</span>'; }
    rows.push('<div class="an-row time"><div class="an-lab"><b>' + esc(fmtDate(from)) + '</b><span>Every ' + S.colMin + ' min</span></div><div class="an-trk" aria-hidden="true" ' + css + '>' + ticks + '</div></div>');
    S.cm = { from: from, to: to, px: px, col: colMs };
    function lanes(items, w) { var last = [-1e9, -1e9]; return items.map(function (it) { var x = X(it.at), l = 0; if (x - last[0] < w) l = x - last[1] < w ? 0 : 1; last[l] = x; return l; }); }
    function infBar(inf, d) {
      var end = inf.end || (live ? t : inf.start + colMs), segs = A.segments(inf, end);
      var labs = segs.map(function (s) { var pr = A.rate({ rate: s.rate, unit: inf.unit, weightKg: A.weightAt(r, s.from), conc: d.conc }); return '<span class="an-seglab" style="left:' + (X(s.from) - X(inf.start)) + 'px;max-width:' + Math.max(0, X(s.to) - X(s.from)) + 'px">' + sig(s.rate) + ' ' + esc(inf.unit) + (pr.ok && pr.mLPerH !== null && inf.unit !== 'mL/h' ? ' · ' + sig(pr.mLPerH) + ' mL/h' : '') + '</span>'; }).join('');
      return '<button type="button" class="an-bar c-' + drugClass(d) + (inf.void ? ' void' : '') + (!inf.end && live ? ' run' : '') + (S.fresh === inf.id ? ' fresh' : '') + '" data-inf="' + inf.id + '" style="left:' + X(inf.start) + 'px;width:' + Math.max(6, X(end) - X(inf.start)) + 'px" aria-label="' + esc(d.name) + ' infusion from ' + fmtTime(inf.start) + (inf.end ? ' to ' + fmtTime(inf.end) : ', running') + (inf.void ? ', struck through' : '') + '">' + labs + '</button>';
    }

    /* gases */
    var gasAgents = ['iso', 'sevo', 'o2'].filter(function (a) { return r.gases.some(function (g) { return g.agent === a; }); });
    if (gasAgents.length) row('Gases', '', 'grp');
    gasAgents.forEach(function (a) {
      var gs = r.gases.filter(function (g) { return g.agent === a && !g.void; }).sort(function (x, y) { return x.at - y.at; });
      var end = r.end || (live ? t : (gs.length ? gs[gs.length - 1].at + colMs : t));
      var segs = gs.map(function (g, i) { return { g: g, from: g.at, to: i + 1 < gs.length ? gs[i + 1].at : end }; }).filter(function (s) { return s.to > s.from && s.g.value > 0; });
      var runs = []; segs.forEach(function (s) { var lr = runs[runs.length - 1]; if (lr && lr.to === s.from) { lr.to = s.to; lr.segs.push(s); } else runs.push({ from: s.from, to: s.to, segs: [s] }); });
      var bars = runs.map(function (rn) {
        var labs = rn.segs.map(function (s) { return '<span class="an-seglab" style="left:' + (X(s.from) - X(rn.from)) + 'px;max-width:' + Math.max(0, X(s.to) - X(s.from)) + 'px">' + sig(s.g.value) + (a === 'o2' ? ' L/min' : ' %') + '</span>'; }).join('');
        return '<button type="button" class="an-bar gas-' + a + (live && !r.end && rn.to === end ? ' run' : '') + '" data-gas="' + a + '" style="left:' + X(rn.from) + 'px;width:' + Math.max(4, X(rn.to) - X(rn.from)) + 'px" aria-label="' + AGENT[a].name + ' from ' + fmtTime(rn.from) + '">' + labs + '</button>';
      }).join('');
      r.gases.filter(function (g) { return g.agent === a && g.void; }).forEach(function (g) { bars += '<button type="button" class="an-mk void" data-entry="gas:' + g.id + '" style="left:' + X(g.at) + 'px" aria-label="' + esc(AGENT[a].name + ' ' + sig(g.value) + (a === 'o2' ? ' L/min' : ' %') + ' at ' + fmtTime(g.at) + ', struck through') + '">' + sig(g.value) + '</button>'; });   /* PVX-N441: it was read as a bare number */
      row('<b class="an-key g-' + a + '">' + AGENT[a].name + '</b><span>' + AGENT[a].unit + '</span>', bars);
    });

    /* airway & lines, ventilation */
    var devs = (r.devices || []).slice().sort(function (a, b) { return a.at - b.at; }), vents = (r.vents || []).filter(function (v) { return !v.void; }).sort(function (a, b) { return a.at - b.at; });
    var vvoid = (r.vents || []).filter(function (v) { return v.void; });
    if (devs.length || vents.length || vvoid.length) row('Airway & lines', '', 'grp');
    devs.forEach(function (d) {
      var end = d.end || (live ? t : d.at + colMs);
      row('<b>' + esc(devShort(d)) + '</b><span>' + esc([d.size, d.cuff, d.site].filter(Boolean).join(' · ') || A.DEVICES[d.kind]) + '</span>',
        '<button type="button" class="an-bar dev' + (d.void ? ' void' : '') + (!d.end && live ? ' run' : '') + (S.fresh === d.id ? ' fresh' : '') + '" data-dev="' + d.id + '" style="left:' + X(d.at) + 'px;width:' + Math.max(6, X(end) - X(d.at)) + 'px" aria-label="' + esc(A.DEVICES[d.kind] + ' ' + (d.size || '') + ' placed ' + fmtTime(d.at) + (d.end ? ', removed ' + fmtTime(d.end) : ', in place') + (d.void ? ', struck through' : '')) + '"><span class="an-seglab" style="left:0">' + esc(d.end ? 'In ' + fmtTime(d.at) + ' – out ' + fmtTime(d.end) : 'Placed ' + fmtTime(d.at)) + '</span></button>');
    });
    if (vents.length || vvoid.length) {
      var vend = r.end || (live ? t : (vents.length ? vents[vents.length - 1].at + colMs : t));
      row('<b>Ventilation</b><span>' + esc(vents.length ? A.VENT[vents[vents.length - 1].mode] : '—') + '</span>', vents.map(function (v, i) {
        var to2 = i + 1 < vents.length ? vents[i + 1].at : vend;
        return '<button type="button" class="an-bar vent' + (S.fresh === v.id ? ' fresh' : '') + '" data-entry="vent:' + v.id + '" style="left:' + X(v.at) + 'px;width:' + Math.max(6, X(to2) - X(v.at)) + 'px" aria-label="' + esc(A.VENT[v.mode] + ' from ' + fmtTime(v.at)) + '"><span class="an-seglab" style="left:0;max-width:' + Math.max(0, X(to2) - X(v.at)) + 'px">' + esc([A.VENT[v.mode]].concat(ventBits(v).map(function (b) { return b[2]; })).join(' · ')) + '</span></button>';
      }).join('') + vvoid.map(function (v) { return '<button type="button" class="an-mk void" data-entry="vent:' + v.id + '" style="left:' + X(v.at) + 'px" aria-label="' + esc('Ventilation, ' + A.VENT[v.mode] + ' at ' + fmtTime(v.at) + ', struck through') + '">' + esc(A.VENT[v.mode]) + '</button>'; }).join(''));   /* PVX-N441 */
    }

    /* fluids */
    var fluidIds = [], drugIds = [];
    r.infusions.forEach(function (i) { var d = A.drug(r, i.drugId) || {}; var L = d.kind === 'fluid' ? fluidIds : drugIds; if (L.indexOf(i.drugId) < 0) L.push(i.drugId); });
    r.doses.forEach(function (x) { if (drugIds.indexOf(x.drugId) < 0 && fluidIds.indexOf(x.drugId) < 0) drugIds.push(x.drugId); });
    var outs = (r.outputs || []).slice().sort(function (a, b) { return a.at - b.at; });
    if (fluidIds.length || outs.length) row('Fluids', '', 'grp');
    fluidIds.forEach(function (id) { var d = A.drug(r, id) || {}; row('<b>' + dot(d) + esc(d.name) + '</b><span>Fluid</span>', r.infusions.filter(function (i) { return i.drugId === id; }).map(function (i) { return infBar(i, d); }).join('')); });

    if (outs.length) { var OL = lanes(outs, 96), otwo = OL.some(function (l) { return l === 1; }), ob = A.balance(r, r.end && r.end < t ? r.end : t);
      row('<b>Output</b><span>' + sig(ob.outTotal) + ' mL out · net ' + (ob.net >= 0 ? '+' : '−') + sig(Math.abs(ob.net)) + ' mL</span>', outs.map(function (o, i) { return '<button type="button" class="an-mk out k-' + o.kind + (otwo ? (OL[i] ? ' l2' : ' l1') : '') + (o.void ? ' void' : '') + (S.fresh === o.id ? ' fresh' : '') + '" data-entry="output:' + o.id + '" style="left:' + X(o.at) + 'px" aria-label="' + esc(A.OUTPUTS[o.kind] + ' ' + sig(o.mL) + ' mL at ' + fmtTime(o.at) + (o.void ? ', struck through' : '')) + '">' + esc((o.kind === 'ebl' ? 'Blood ' : o.kind === 'urine' ? 'Urine ' : '') + sig(o.mL) + ' mL') + '</button>'; }).join(''), '', otwo ? '3.75rem' : ''); }

    /* drugs: one row per drug — its infusion bar with the boluses above it */
    if (drugIds.length) row('Drugs', '', 'grp');
    var first = function (id) { var ts = r.doses.filter(function (x) { return x.drugId === id; }).map(function (x) { return x.at; }).concat(r.infusions.filter(function (i) { return i.drugId === id; }).map(function (i) { return i.start; })); return Math.min.apply(null, ts); };
    drugIds.sort(function (a, b) { return first(a) - first(b); }).forEach(function (id) {
      var d = A.drug(r, id) || {}, ds = r.doses.filter(function (x) { return x.drugId === id; }).sort(function (a, b) { return a.at - b.at; });
      var infs = r.infusions.filter(function (i) { return i.drugId === id; }), both = infs.length && ds.length;
      var L = lanes(ds, 76), two = !both && L.some(function (l) { return l === 1; });
      var mk = ds.map(function (x, i) { return '<button type="button" class="an-mk c-' + drugClass(d) + (two ? (L[i] ? ' l2' : ' l1') : '') + (x.void ? ' void' : '') + (S.fresh === x.id ? ' fresh' : '') + (x.noWeight ? ' nw' : '') + '" data-entry="dose:' + x.id + '" style="left:' + X(x.at) + 'px" aria-label="' + esc([d.name, amt(x.mg), x.route].filter(Boolean).join(' ')) + ' at ' + fmtTime(x.at) + (x.void ? ', struck through' : '') + '">' + amt(x.mg) + '</button>'; }).join('');
      var sub = [conc(d.conc), classLabel(d)].concat(infs.some(function (i) { return !i.end && !i.void; }) ? ['Running'] : []).filter(Boolean).join(' · ');
      row('<b>' + dot(d) + esc(d.name) + '</b><span>' + esc(sub) + '</span>', infs.map(function (i) { return infBar(i, d); }).join('') + mk, both ? 'both' : '', both ? '4.5rem' : two ? '3.75rem' : '');
    });

    /* events */
    var evs = r.events.slice().sort(function (a, b) { return a.at - b.at; });
    if (evs.length) {
      row('Events', '', 'grp');
      var EL = lanes(evs, 110), etwo = EL.some(function (l) { return l === 1; });
      row('<b>Events</b><span>' + evs.length + ' recorded</span>', evs.map(function (e, i) { return '<button type="button" class="an-mk ev' + (etwo ? (EL[i] ? ' l2' : ' l1') : '') + (e.void ? ' void' : '') + (S.fresh === e.id ? ' fresh' : '') + '" data-entry="event:' + e.id + '" style="left:' + X(e.at) + 'px" aria-label="' + esc(A.EVENTS[e.kind] + ' at ' + fmtTime(e.at) + (e.note ? ': ' + e.note : '') + (e.void ? ', struck through' : '')) + '"' + (e.note ? ' title="' + esc(A.EVENTS[e.kind] + ' · ' + e.note) + '"' : '') + '>' + esc(A.EVENTS[e.kind]) + '</button>'; }).join(''), '', etwo ? '3.75rem' : '');
    }

    /* vitals graph + monitor rows (blood pressure on one row) */
    row('Vitals', '', 'grp');
    var GH = 192, top = 8, MAXV = 240, vs = liveVitals(r);
    var Y = function (v) { return Math.round(top + (GH - top * 2) * (1 - Math.min(v, MAXV) / MAXV)); };
    var svg = '<svg class="an-graph" width="' + W + '" height="' + GH + '" role="img" aria-label="' + esc(graphSummary(vs)) + '">';
    [40, 80, 120, 160, 200].forEach(function (g) { svg += '<line x1="0" x2="' + W + '" y1="' + Y(g) + '" y2="' + Y(g) + '" stroke="var(--an-grid-2)" stroke-width="1"/>'; });
    var mapV = vs.filter(function (v) { return v.map !== undefined; }), mapPts = mapV.map(function (v) { return X(v.at) + ',' + Y(v.map); });
    var newSeg = mapPts.length > 1 && S.fresh === mapV[mapV.length - 1].id;
    if (newSeg) {   /* the line reaches out to the new point */
      if (mapPts.length > 2) svg += '<polyline points="' + mapPts.slice(0, -1).join(' ') + '" fill="none" stroke="var(--an-bp)" stroke-width="2"/>';
      var pa = mapPts[mapPts.length - 2].split(','), pb = mapPts[mapPts.length - 1].split(',');
      svg += '<line class="an-draw" pathLength="1" x1="' + pa[0] + '" y1="' + pa[1] + '" x2="' + pb[0] + '" y2="' + pb[1] + '" stroke="var(--an-bp)" stroke-width="2"/>';
    } else if (mapPts.length > 1) svg += '<polyline points="' + mapPts.join(' ') + '" fill="none" stroke="var(--an-bp)" stroke-width="2"/>';
    vs.forEach(function (v) {
      var x = X(v.at), nw = S.fresh === v.id ? ' class="an-pt-new"' : '';
      if (v.sap !== undefined) svg += '<path' + nw + ' d="M' + (x - 5) + ' ' + (Y(v.sap) - 4) + 'L' + x + ' ' + (Y(v.sap) + 3) + 'L' + (x + 5) + ' ' + (Y(v.sap) - 4) + '" fill="none" stroke="var(--an-bp)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
      if (v.dap !== undefined) svg += '<path' + nw + ' d="M' + (x - 5) + ' ' + (Y(v.dap) + 4) + 'L' + x + ' ' + (Y(v.dap) - 3) + 'L' + (x + 5) + ' ' + (Y(v.dap) + 4) + '" fill="none" stroke="var(--an-bp)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
      if (v.map !== undefined) svg += '<circle' + nw + ' cx="' + x + '" cy="' + Y(v.map) + '" r="3.5" fill="var(--an-bp)"/>';
      if (v.hr !== undefined) svg += '<circle' + nw + ' cx="' + x + '" cy="' + Y(v.hr) + '" r="4" fill="var(--an-hr)"/>';
    });
    svg += '</svg>';
    var tks = TKEYS.filter(function (k) { return !!trendFacts(r, k); });   /* PVX-N441 */
    var axis = '<div class="an-legend"><span class="an-units">bpm · mmHg</span><span><svg aria-hidden="true" viewBox="0 0 14 14"><circle cx="7" cy="7" r="4" fill="var(--an-hr)"/></svg>HR</span><span><svg aria-hidden="true" viewBox="0 0 14 14"><path d="M2 4L7 11L12 4" fill="none" stroke="var(--an-bp)" stroke-width="2"/></svg>SAP</span><span><svg aria-hidden="true" viewBox="0 0 14 14"><line x1="1" y1="7" x2="13" y2="7" stroke="var(--an-bp)" stroke-width="2"/><circle cx="7" cy="7" r="3" fill="var(--an-bp)"/></svg>MAP</span><span><svg aria-hidden="true" viewBox="0 0 14 14"><path d="M2 10L7 3L12 10" fill="none" stroke="var(--an-bp)" stroke-width="2"/></svg>DAP</span></div>' +
      '<div class="an-axis" aria-hidden="true">' + [40, 80, 120, 160, 200].map(function (g) { return '<i style="top:' + Y(g) + 'px">' + g + '</i>'; }).join('') + '</div>' +
      (tks.length ? '<button type="button" class="an-btn plain sm an-trendsbtn" id="anTrends" data-trends="' + tks[0] + '" title="Show how each vital has changed">' + icon('trend') + '<span>Trends</span></button>' : '');   /* PVX-N441 */
    rows.push('<div class="an-row"><div class="an-lab" style="justify-content:flex-start;padding-top:.75rem">' + axis + '</div><div class="an-trk an-grid-bg" ' + css.replace('style="', 'style="min-height:' + GH + 'px;') + '>' + svg + (vs.length ? '' : '<span class="an-empty-t">Vitals appear here. <button type="button" class="an-btn plain sm" data-act="vitals"' + (r.status === 'signed' ? ' disabled' : '') + '>Enter vitals</button></span>') + '</div></div>');
    MON.forEach(function (m) {
      var k = m[0];
      var cells = r.vitals.filter(function (v) { return k === 'bp' ? (v.sap !== undefined || v.map !== undefined) : v[k] !== undefined; }).map(function (v) {
        var txt, aria;
        if (k === 'bp') { txt = (v.sap !== undefined ? sig(v.sap) + '/' + (v.dap !== undefined ? sig(v.dap) : '—') : '') + '<small' + (v.mapCalc ? ' class="calc"' : '') + '>' + (v.map !== undefined ? '(' + sig(v.map) + ')' : '') + '</small>'; aria = 'Blood pressure ' + (v.sap !== undefined ? v.sap + ' over ' + (v.dap !== undefined ? v.dap : 'unknown') : '') + (v.map !== undefined ? ', mean ' + v.map + (v.mapCalc ? ' calculated' : '') : ''); }
        else { txt = sig(v[k]); aria = m[1] + ' ' + v[k] + ' ' + m[2]; }
        return '<button type="button" class="an-mon' + (k === 'bp' ? ' bp' : '') + (v.void ? ' void' : '') + (S.fresh === v.id ? ' fresh' : '') + '" data-entry="vitals:' + v.id + '" style="left:' + X(v.at) + 'px" aria-label="' + esc(aria) + ' at ' + fmtTime(v.at) + (v.void ? ', struck through' : '') + '">' + txt + '</button>';
      }).join('');
      rows.push('<div class="an-row"><div class="an-lab"><b class="an-key v-' + k + '" role="heading" aria-level="4">' + m[1] + '</b><span>' + m[2] + '</span></div><div class="an-trk an-grid-bg" ' + css.replace('style="', 'style="min-height:' + (k === 'bp' ? '3.25rem' : '2.75rem') + ';') + '>' + cells + '</div></div>');
    });
    [['fio2', 'FiO₂', '%'], ['etag', 'Et agent', '%'], ['tof', 'TOF', 'of 4'], ['ecg', 'ECG', 'rhythm']].forEach(function (m) {
      var k = m[0], ev = r.vitals.filter(function (v) { return v[k] !== undefined; }); if (!ev.length) return;
      var ECGS = { sinus: 'Sinus', stach: 'S-tach', sbrady: 'S-brady', sarr: 'SA', avb: 'AVB', vpc: 'VPCs', afib: 'AF', other: 'Other' };
      var cells = ev.map(function (v) { var txt = k === 'ecg' ? ECGS[v.ecg] : sig(v[k]), aria = m[1] + ' ' + (k === 'ecg' ? A.ECG[v.ecg] : v[k] + ' ' + m[2]);
        return '<button type="button" class="an-mon' + (k === 'ecg' ? ' txt' : '') + (v.void ? ' void' : '') + (S.fresh === v.id ? ' fresh' : '') + '" data-entry="vitals:' + v.id + '" style="left:' + X(v.at) + 'px" aria-label="' + esc(aria) + ' at ' + fmtTime(v.at) + (v.void ? ', struck through' : '') + '">' + esc(txt) + '</button>'; }).join('');
      rows.push('<div class="an-row"><div class="an-lab"><b class="an-key v-more" role="heading" aria-level="4">' + m[1] + '</b><span>' + m[2] + '</span></div><div class="an-trk an-grid-bg" ' + css.replace('style="', 'style="min-height:2.75rem;') + '>' + cells + '</div></div>');
    });
    var ov = '';
    r.events.filter(function (e) { return !e.void && /induction|incision|anesthesia_start|anesthesia_end|extubation/.test(e.kind); }).forEach(function (e) { ov += '<span class="an-evline" style="left:' + X(e.at) + 'px"></span>'; });
    if (live && t >= from && t <= to) ov += '<span class="an-now" style="left:' + X(t) + 'px" title="Now ' + fmtTime(t) + '"></span>';
    var cLab = 'Anesthesia chart, ' + fmtTime(sp.from) + ' to ' + (live ? 'now' : fmtTime(sp.to)) + ', every ' + S.colMin + ' minutes. Scroll sideways for earlier and later times.';   /* PVX-N462 · HIG VoiceOver: a concise description, read as a group */
    return '<div class="an-chart" tabindex="0" role="group" aria-label="' + esc(cLab) + '"><div class="an-chart-in" style="width:calc(var(--an-label-w) + ' + W + 'px)">' + rows.join('') + '<div class="an-overlay" style="width:' + W + 'px">' + ov + '</div></div></div>';
  }

  function graphSummary(vs) {
    if (!vs.length) return 'Vitals graph: no vitals yet';
    var hr = vs.filter(function (v) { return v.hr !== undefined; }), bp = vs.filter(function (v) { return v.sap !== undefined || v.map !== undefined; }), lb = bp[bp.length - 1];
    var parts = ['Vitals graph, ' + fmtTime(vs[0].at) + ' to ' + fmtTime(vs[vs.length - 1].at)];
    if (hr.length) parts.push('heart rate ' + hr[0].hr + ' to ' + hr[hr.length - 1].hr + ' bpm, lowest ' + Math.min.apply(null, hr.map(function (v) { return v.hr; })) + ', highest ' + Math.max.apply(null, hr.map(function (v) { return v.hr; })));
    if (lb) parts.push('latest blood pressure ' + (lb.sap !== undefined ? lb.sap + (lb.dap !== undefined ? ' over ' + lb.dap : ' systolic') : '') + (lb.map !== undefined ? ', mean ' + lb.map : '') + ' mmHg' + (bp.length > 1 && bp[0].map !== undefined ? ', mean was ' + bp[0].map + ' at the start' : ''));
    return parts.join('; ') + '. The values are listed in the rows below.';
  }
  function sideHTML(r) {
    var t = now(), tot = A.totals(r, r.end && r.end < t ? r.end : t), w = A.weightAt(r, t);
    var rows = tot.map(function (x) {
      var xd = A.drug(r, x.drugId);
      if (x.kind === 'fluid') return '<tr class="flu"><td>' + dot(xd) + esc(x.name) + '</td><td>' + sig(x.mL) + ' mL</td><td>' + (w ? sig(x.mL / w) + ' mL/kg' : '') + '</td></tr>';
      return '<tr><td>' + dot(xd) + esc(x.name) + (x.unknown ? '<small>Part not calculable</small>' : '') + '</td><td>' + amt(x.mg) + (x.mL ? '<small>' + sig(x.mL) + ' mL</small>' : '') + '</td><td>' + (x.mgPerKg !== null ? amtKg(x.mgPerKg) : '') + '</td></tr>';
    }).join('');
    var allH = r.audit.slice().reverse(), hist = (S.histAll ? allH : allH.slice(0, 20)).map(function (a) { return '<li><time>' + fmtTime(a.t || a.at) + '</time><span>' + esc(a.detail) + '<small>' + esc(a.by) + (a.t && Math.abs(a.t - a.at) > 2 * MIN ? ' · charted ' + fmtTime(a.at) : '') + '</small></span></li>'; }).join('');
    var add = r.addenda.length ? '<section class="an-panel"><h3>Addenda</h3><ul class="an-hist">' + r.addenda.map(function (a) { return '<li><time>' + fmtTime(a.at) + '</time><span>' + esc(a.text) + '<small>' + esc(a.by) + ' · ' + esc(fmtDate(a.at)) + '</small></span></li>'; }).join('') + '</ul></section>' : '';
    return '<section class="an-panel"><h3 tabindex="-1" id="anTotH">Running totals <small>' + (r.end ? 'whole case' : 'so far') + '</small></h3>' + (rows ? '<table class="an-tot"><thead><tr><th scope="col">Drug</th><th scope="col">Total</th><th scope="col">Per kg</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<p class="an-pnote">Nothing given yet.</p>') + '<p class="an-pnote">Infusions are added up minute by minute, at the rate and weight in force.</p></section>' +
      balanceHTML(r, r.end && r.end < t ? r.end : t) + caseLogHTML(r) + add + '<section class="an-panel"><h3 tabindex="-1" id="anHistH">History <small>' + r.audit.length + ' changes</small></h3><ul class="an-hist">' + hist + '</ul>' + (allH.length > 20 ? '<button type="button" class="an-btn plain sm an-more" id="anHistAll" aria-expanded="' + S.histAll + '">' + (S.histAll ? 'Show the latest 20' : 'Show all ' + allH.length + ' changes') + '</button>' : '') + '</section>';
  }

  function bindRecord(r) {
    var tb = $('#anTrends'); if (tb) tb.onclick = function () { openTrend(r, tb.getAttribute('data-trends')); };   /* PVX-N441 */
    var id = r.id;
    var on = function (sel, fn) { var el = $(sel); if (el) el.onclick = fn; };
    on('#anStart', function () { needConfirm(r, function (r2) { timeSheet(r2, 'Start anesthesia', 'Start', function (t) { change(id, { type: 'start', at: t }); }); }); });
    on('#anConfirm', function () { confirmSheet(r); });
    on('#anConfirmB', function () { confirmSheet(r); });
    $$('[data-sum]').forEach(function (b) { b.onclick = function () { patientSheet(r, r.status === 'signed'); }; });
    $$('[data-sto]').forEach(function (b) { b.onclick = function () { r.status === 'signed' ? timeoutView(r) : needConfirm(r, timeoutSheet); }; });
    $$('[data-steam]').forEach(function (b) { b.onclick = function () { teamSheet(r); }; });
    $$('[data-abx]').forEach(function (b) { b.onclick = function () { abxSheet(r, b.getAttribute('data-abx')); }; });
    $$('[data-dev]').forEach(function (b) { b.onclick = function () { deviceSheet(r, b.getAttribute('data-dev'), b); }; });
    on('#anEnd', function () { timeSheet(r, 'End anesthesia', 'End anesthesia', function (t) { change(id, { type: 'end', at: t }); }, 'Running infusions stop at this time.'); });
    on('#anSign', function () { signSheet(r); });
    on('#anREnd', function () { rEndSheet(r); });
    on('#anRCheck', function () { rCheckSheet(r); });
    $$('[data-rmk]').forEach(function (b) { b.onclick = function () { rMark(r, b.getAttribute('data-rmk'), b); }; });
    $$('[data-rck]').forEach(function (b) { b.onclick = function () { rCheckDetail(r, b.getAttribute('data-rck'), b); }; });
    on('#anAdd', function () { addendumSheet(r); });
    on('#anPatient', function () { patientSheet(r, r.status === 'signed'); });
    on('#anWeight', function () { weightSheet(r); });
    on('#anPumpsSet', function () { S.pumpNotice = null; render(); });
    on('#anEmer', function () { emergencySheet(r); });
    on('#anMore', function () { moreMenu($('#anMore')); });   /* n204 */
    on('#anZoomPop', function () { var b = $('#anZoomPop'); if (window.PvxCtx) menuOpen(b, { anchor: b, label: 'Minutes per column', items: [5, 10, 15].map(function (m) { return { label: m + ' min', checked: S.colMin === m, act: function () { var z = $('.an-tools [data-zoom="' + m + '"]'); if (z) z.click(); } }; }) }); });   /* n208 */
    on('#anInsp', function () {
      S.inspector = !inspectorOpen(); lsSet('inspector', S.inspector); S.opening = S.inspector ? 'side' : null; render(); S.opening = null;
      var side = $('#anInspector');
      /* below 1500 px the panel sits under the chart: bring it into view and move focus there, so the button visibly does something */
      if (side && window.innerWidth < 1500) { try { side.scrollIntoView({ behavior: RM() ? 'auto' : 'smooth', block: 'start' }); } catch (e) { } var h = $('#anTotH'); if (h) h.focus({ preventScroll: true }); }
      else { var b = $('#anInsp'); if (b) b.focus(); }
    });
    on('#anHistAll', function () { S.histAll = !S.histAll; render(); var b = $('#anHistAll'); if (b) b.focus(); });
    on('#anTipsOk', function () { var id = this && this.getAttribute ? this.getAttribute('data-tip') : null; id = id || ($('#anTipsOk') || { getAttribute: function () { return 'value'; } }).getAttribute('data-tip'); lsSet('tip:' + id, 1); render(); var b = $('[data-act=vitals]'); if (b) b.focus(); });
    on('#anShare', function () { shareRecord(r); });
    var bk = $('.an-back'); if (bk && !SHEET) bk.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); var hd = $('.an-id'); morph(hd, function () { history.pushState(null, '', location.pathname + location.search); route(); }, function () { return $('[data-open="' + r.id + '"]'); }); });
    on('#anExpand', function () { setExpanded(!XP); var b = $('#anExpand'); if (b) b.focus(); });
    on('#anPrint', function () { printRecord(); });
    $$('[data-zoom]').forEach(function (b) { b.onclick = function () { var zs = zoomSnap(); S.colMin = +b.getAttribute('data-zoom'); lsSet('zoom', S.colMin); lastScroll = 0; render(); scrollToNow(); zoomPlay(zs); var z = $('[data-zoom="' + S.colMin + '"]'); if (z) z.focus(); }; });
    $$('[data-act]').forEach(function (b) {
      b.onclick = function () {
        var a = b.getAttribute('data-act');
        if (a === 'weight') return weightSheet(r);
        needConfirm(r, function (r2) {
          if (a === 'vitals') openVitals(r2); else if (a === 'dose') doseSheet(r2); else if (a === 'infusion') infusionSheet(r2);
          else if (a === 'gas') gasSheet(r2); else if (a === 'event') eventSheet(r2); else if (a === 'output') outputSheet(r2); else if (a === 'airway') airwaySheet(r2);
        });
      };
    });
    $$('[data-vk]').forEach(function (b) { if (b.getAttribute('data-ro')) b.classList.add('ro'); b.onclick = function (e) { var k = b.getAttribute('data-vk'); if (b.getAttribute('data-ro') || (e && e.target.closest && e.target.closest('.an-spark'))) { openTrend(r, k, b); return; }   /* PVX-N435: a signed record's tile shows its trend */ morph(b, function () { openVitals(r, k === 'bp' ? 'sap' : k); }, '#anVForm'); }; b.addEventListener('keydown', function (e) { if ((e.key === 't' || e.key === 'T') && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); openTrend(r, b.getAttribute('data-vk'), b); } }); });
    $$('[data-inf]').forEach(function (b) { b.onclick = function () { infusionDetail(r, b.getAttribute('data-inf')); }; });
    $$('[data-entry]').forEach(function (b) { b.onclick = function () { var p = b.getAttribute('data-entry').split(':'); entrySheet(r, p[0], p[1], b); }; });
    $$('[data-gas]').forEach(function (b) { b.onclick = function () { gasSheet(r, b.getAttribute('data-gas')); }; });
    bindVitalsForm(r);
    watchPresence(r);
  }
  /* after every render: one Tab stop per chart row and per control group, arrow keys inside (Charts, Segmented controls, Toolbars) */
  function afterRender() {
    if (window.anesiaText) window.anesiaText.fit();
    var sideOpen = $('.an-side.opening'); if (sideOpen) countUp(sideOpen);
    syncSymbols();
    pillSegs(); requestAnimationFrame(function () { requestAnimationFrame(glideNow); });
    $$('.an-chart .an-trk').forEach(function (trk) {
      var bs = $$('button', trk).sort(function (a, b) { return a.offsetLeft - b.offsetLeft; }); if (!bs.length) return;
      bs.forEach(function (b, i) { b.tabIndex = i === bs.length - 1 ? 0 : -1; });
    });
    var nc = $('.an-nowcol'); if (nc) nc.classList.toggle('tall', nc.scrollHeight > window.innerHeight - 32);
    $$('[data-rove="toolbar"]').forEach(function (tb) { var bs = roveItems(tb); bs.forEach(function (b, i) { b.tabIndex = i === 0 ? 0 : -1; }); });
  }
  document.addEventListener('keydown', function (e) {
    var b = document.activeElement; if (!b || b.tagName !== 'BUTTON' || ($('#anSheet') && !b.closest('#anSheet'))) return;   /* PVX-N455: a sheet's own segmented control moves with the arrow keys too */
    var k = e.key; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].indexOf(k) < 0) return;
    var trk = b.closest('.an-chart .an-trk'), grp = b.closest('[data-rove]');
    if (trk) {
      var bs = $$('button', trk).sort(function (x, y) { return x.offsetLeft - y.offsetLeft; }), i = bs.indexOf(b), nx = null;
      if (k === 'ArrowLeft') nx = bs[i - 1]; else if (k === 'ArrowRight') nx = bs[i + 1]; else if (k === 'Home') nx = bs[0]; else if (k === 'End') nx = bs[bs.length - 1];
      else { /* up / down: the nearest reading in the next row that has any */
        var rows = $$('.an-chart .an-trk').filter(function (t) { return t.querySelector('button'); }), ri = rows.indexOf(trk), to = rows[ri + (k === 'ArrowDown' ? 1 : -1)];
        if (to) { var x0 = b.offsetLeft; nx = $$('button', to).sort(function (x, y) { return Math.abs(x.offsetLeft - x0) - Math.abs(y.offsetLeft - x0); })[0]; }
      }
      if (nx) { e.preventDefault(); b.tabIndex = -1; nx.tabIndex = 0; nx.focus(); try { nx.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (x) { } }
      return;
    }
    if (grp) {
      var gs = roveItems(grp).filter(function (x) { return !x.disabled; }), j = gs.indexOf(b); if (j < 0) return;
      var nj = k === 'Home' ? 0 : k === 'End' ? gs.length - 1 : (k === 'ArrowRight' || k === 'ArrowDown') ? (j + 1) % gs.length : (j - 1 + gs.length) % gs.length;
      e.preventDefault(); gs.forEach(function (x) { x.tabIndex = -1; }); gs[nj].tabIndex = 0; gs[nj].focus();
      if (grp.getAttribute('data-rove') === 'radio') gs[nj].click();
    }
  });
  function roveItems(grp) { return $$('button', grp).filter(function (x) { var g = x.closest('[data-rove]'); return g === grp; }); }
  function scrollChartTo(t) {
    var ch = $('.an-chart'), cm = S.cm; if (!ch || !cm || !t) return;
    var x = (t - cm.from) * cm.px; if (x < ch.scrollLeft + 40 || x > ch.scrollLeft + ch.clientWidth - 40) ch.scrollLeft = Math.max(0, x - ch.clientWidth / 2);
  }
  /* Share and Print (Activity views, Printing) */
  /* PVX-N434 · Entering data, Drag and drop: a value pasted or dropped with the field's own unit ("98 bpm") keeps its number */
  function unitNum(c, t) {
    var box = c.closest('.an-f,.an-vf'), u = box && $('.u, label i, span i', box); u = u ? u.textContent.trim() : ''; if (!u) return null;
    var m = /^\s*([-+]?\d+(?:[.,]\d+)?)\s*(\S.*?)\s*$/.exec(t || ''); if (!m) return null;
    var a = m[2].toLowerCase().replace(/\s+/g, ''), b = u.toLowerCase().replace(/\s+/g, ''); return a === b ? m[1] : null;
  }
  function isNumField(c) { return c && c.matches && c.matches('input[inputmode=decimal],input[inputmode=numeric]') && !c.disabled && !c.readOnly; }
  document.addEventListener('paste', function (e) {
    var c = e.target, t = e.clipboardData && e.clipboardData.getData('text'); if (!isNumField(c)) return; var n = unitNum(c, t); if (n === null) return;
    e.preventDefault(); try { c.setRangeText(n, c.selectionStart, c.selectionEnd, 'end'); } catch (x) { c.value = n; } c.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
  document.addEventListener('drop', function (e) {
    var c = e.target, t = e.dataTransfer && e.dataTransfer.getData('text/plain'); if (!isNumField(c)) return; var n = unitNum(c, t); if (n === null) return;
    e.preventDefault(); c.value = n; c.focus(); c.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
  function shareRecord(r) {
    var url = location.href, title = (r.patient.name || 'Training record') + ' · Anesia';
    var who = S.mode === 'server' ? 'it opens this record for signed-in staff' : 'this Preview record is on this device only, so the link opens only here';   /* PVX-N434 · Collaboration and sharing */
    if (navigator.share && S.mode === 'server') { navigator.share({ title: title, text: 'Training anesthesia record. It opens for signed-in staff.', url: url }).catch(function () { }); return; }
    try { navigator.clipboard.writeText(url).then(function () { toast('Link copied — ' + who); }, function () { toast('Copy this link: ' + url, { stay: true }); }); } catch (e) { toast('Copy this link: ' + url, { stay: true }); }   /* PVX-N429 */
  }
  function printRecord() { window.print(); }
  /* PVX-N439 · Printing: paper is always light, and the chart prints from its start (its row names were scrolled off) */
  var paperDark = false, paperScroll = null;
  function paperOn() { if (document.body.classList.contains('dark')) { paperDark = true; document.body.classList.remove('dark'); } }
  function paperOff() { if (paperDark) { paperDark = false; document.body.classList.add('dark'); } }
  window.addEventListener('beforeprint', function () {
    paperOn();
    if (S.cur && !S.histAll) { S.histAll = true; S.printHist = true; render(true); }   /* paper gets the whole history */
    var ch = $('.an-chart-in'); if (!ch) return; document.body.classList.add('an-printing');
    var sc = ch.parentNode; paperScroll = { el: sc, x: sc.scrollLeft }; sc.scrollLeft = 0;
    var avail = 1000, w = ch.scrollWidth; ch.style.transformOrigin = 'top left'; ch.style.transform = w > avail ? 'scale(' + (avail / w) + ')' : '';
    ch.parentNode.style.height = (ch.scrollHeight * Math.min(1, avail / w)) + 'px';
  });
  window.addEventListener('afterprint', function () { if (S.printHist) { S.printHist = false; S.histAll = false; render(true); } var ch = $('.an-chart-in'); document.body.classList.remove('an-printing'); if (ch) { ch.style.transform = ''; ch.parentNode.style.height = ''; }
    if (paperScroll) { var c2 = $('.an-chart'); if (c2) c2.scrollLeft = paperScroll.x; paperScroll = null; } paperOff(); });   /* PVX-N439 */
  try { var mqp = matchMedia('print'), onp = function (e) { if (e.matches) paperOn(); else setTimeout(paperOff, 0); }; if (mqp.addEventListener) mqp.addEventListener('change', onp); else mqp.addListener(onp); } catch (e) { }   /* PVX-N439: Safari's own print */
  /* who else has this record open (Collaboration) — one small document per person, refreshed every minute */
  var presT = 0, presUnsub = null, presRec = null;
  function presenceChip(r) {
    var t = Date.now(), me = S.user && S.user.uid, others = Object.keys(S.presence).map(function (k) { return S.presence[k]; }).filter(function (p) { return p.rec === r.id && p.uid !== me && t - p.at < 150000; });
    return others.length ? '<span class="an-pill an-pres" title="Also has this record open">Also open: ' + esc(others.map(function (p) { return p.name; }).join(', ')) + '</span>' : '';
  }
  function watchPresence(r) {
    if (S.mode !== 'server' || !S.user || presRec === r.id) return;
    stopPresence(); presRec = r.id;
    var ref = S.db.collection('anesia_presence').doc(r.id + '_' + S.user.uid);
    var beat = function () { if (WATCH || document.visibilityState === 'hidden') return;   /* cc6: the watcher reads who is on the record, and is never listed */ ref.set({ tenant_id: TENANT, rec: r.id, uid: S.user.uid, name: S.me, at: Date.now() }).catch(function () { }); };
    beat(); presT = setInterval(beat, 60000);
    presUnsub = S.db.collection('anesia_presence').where('rec', '==', r.id).onSnapshot(function (q) {
      var m = {}; q.forEach(function (d) { m[d.id] = d.data(); }); var before = JSON.stringify(S.presence); S.presence = m;
      if (JSON.stringify(m) !== before) { var h = $('.an-id h1 .an-pres'), html = presenceChip(r); if (h) h.outerHTML = html || ''; else if (html) { var h1 = $('.an-id h1'); if (h1) h1.insertAdjacentHTML('beforeend', html); } }
    }, function () { });
  }
  function stopPresence() {
    clearInterval(presT); if (presUnsub) { presUnsub(); presUnsub = null; }
    if (presRec && S.db && S.user && !WATCH) { S.db.collection('anesia_presence').doc(presRec + '_' + S.user.uid).delete().catch(function () { }); }
    presRec = null; S.presence = {};
  }
  window.addEventListener('pagehide', stopPresence);
  if (WATCH) window.addEventListener('message', function (e) {      /* cc8: only the page that framed this one may rewind it */
    var d = e.data; if (e.source !== window.parent || e.source === window || !d || d.anesia !== 'rewind') return;
    REWIND = typeof d.at === 'number' && isFinite(d.at) ? d.at : null; render();
  });
  if (WATCH) window.addEventListener('pagehide', function () { if (S.unsubList) { S.unsubList(); S.unsubList = null; } if (S.unsubSheet) { S.unsubSheet(); S.unsubSheet = null; } });   /* cc6: closing the mirror stops its listener */
  function openVitals(r, field) {
    if (r.status === 'signed') return;
    if (S.vOpen !== r.id) { S.keep = dGet('draft:' + r.id) || {}; S.vTime = null; S.opening = 'vform'; } S.vOpen = r.id; render(); S.opening = null;
    var el = $('#nv_' + (field || 'hr')); if (el) { el.focus(); try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { } }
  }
  /* a bar's setting stays readable when its start has scrolled out of view: the label slides along the left edge */
  var stickRaf = 0;
  function stickLabels() {
    stickRaf = 0; var ch = $('.an-chart'); if (!ch) return; var edge = ch.scrollLeft + 8;
    $$('.an-bar', ch).forEach(function (bar) {
      var bl = bar.offsetLeft;
      $$('.an-seglab', bar).forEach(function (l) {
        var x0 = bl + l.offsetLeft, w = parseFloat(l.style.maxWidth) || 0, lw = l.scrollWidth;
        var dx = edge > x0 ? Math.min(edge - x0, Math.max(0, w - lw)) : 0;
        l.style.transform = dx ? 'translateX(' + dx + 'px)' : ''; l.classList.toggle('slid', !!dx);
      });
    });
  }
  function scrollToNow() {
    var ch = $('.an-chart'), nl = $('.an-now'); if (!ch) return;
    var x = nl ? nl.offsetLeft : (ch.scrollWidth);
    ch.scrollLeft = Math.max(0, x - ch.clientWidth * 0.75);
    lastScroll = ch.scrollLeft; stickLabels();
  }

  /* ---------------- sheets ---------------- */
  var sheetPrev = null, sheetKey = null;
  /* a selector that finds the same control again after a re-render */
  /* PVX-N460 · HIG Focus and selection: any control can be found again after a redraw, by what it is (its tag, first
     class and data attributes) and which of those it was; ids stay plain '#id' (n180's check reads them) */
  var KEY_SKIP = /^data-(at|last|abxdue|ro)$/;
  function keyOf(el) {
    if (!el || !el.getAttribute || el === document.body || el === document.documentElement) return null;
    if (el.id) return '#' + el.id;
    var sel = el.tagName.toLowerCase(), c = typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : '', any = false;
    if (c && /^[\w-]+$/.test(c)) { sel += '.' + c; any = true; }
    Array.prototype.forEach.call(el.attributes, function (a) { if (/^data-[\w-]+$/.test(a.name) && !KEY_SKIP.test(a.name)) { sel += '[' + a.name + '="' + String(a.value).replace(/["\\]/g, '\\$&') + '"]'; any = true; } });
    if (!any) return null;
    try { var i = $$(sel).indexOf(el); return sel + '|' + Math.max(0, i); } catch (e) { return null; }
  }
  function byKey(k, r) {
    if (!k) return null; var p = k.lastIndexOf('|');
    try { if (k.charAt(0) === '#' || p < 0) return $(k, r); return $$(k.slice(0, p), r)[+k.slice(p + 1)] || null; } catch (e) { return null; }
  }
  function tabbables(r) { return $$('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]', r).filter(function (x) { return x.tabIndex >= 0 && x.getClientRects().length && !x.closest('[hidden],[inert]'); }); }
  function kbFocused(el) { try { return el.matches(':focus-visible'); } catch (e) { return false; } }
  /* n208: a view-only sheet closes with the standard Close symbol (HIG Toolbars: no "Close" text) */
  function asClose(xb) { xb.innerHTML = icon('close'); xb.setAttribute('aria-label', 'Close'); xb.setAttribute('title', 'Close (Esc)');   /* PVX-N438 */ xb.classList.add('an-x'); }
  function openSheet(o) {
    closeSheet(true);
    sheetPrev = document.activeElement;
    /* the page re-renders after a save, so remember how to find the opener again */
    sheetKey = keyOf(sheetPrev);
    var wrap = document.createElement('div'); wrap.className = 'an-scrim'; wrap.id = 'anSheet';
    var pop = o.anchor && window.innerWidth >= 900;   /* on wide screens, details open as a popover beside what was tapped */
    wrap.innerHTML = '<div class="an-sheet" role="dialog" aria-modal="true" aria-labelledby="anShT"><div class="an-grab" aria-hidden="true"></div><div class="an-sh"><button type="button" class="an-btn plain l" data-x>Cancel</button><h2 id="anShT">' + esc(o.title) + '</h2>' +
      (o.primary ? '<button type="button" class="an-btn ' + (o.danger ? 'destr' : o.quiet ? 'plain strong' : 'primary') + ' r" data-ok>' + esc(o.primary) + '</button>' : '<span></span>') + '</div>' +
      '<div class="an-discard" data-discard hidden role="alertdialog" aria-modal="true" aria-labelledby="anDiscT" aria-describedby="anDiscS"><b id="anDiscT">Discard your changes?</b><span id="anDiscS">What you typed in this sheet will be lost.</span><div><button type="button" class="an-btn" data-keep>Keep editing</button><button type="button" class="an-btn destr" data-drop>Discard</button></div></div>' +
      '<form class="an-sb" novalidate>' + o.body + '<p class="formerr" role="alert" id="anShErr" data-err></p><button type="submit" hidden></button></form></div>';
    if (pop) wrap.classList.add('pop');
    document.body.appendChild(wrap);
    $$('textarea.an-ta', wrap).forEach(function (t) { if (t.value) taGrow(t); });   /* PVX-N441 */
    $$('.an,#pvxTopnav,#anToast').forEach(function (el) { el.setAttribute('inert', ''); });
    pageLock(true);   /* PVX-N453 */
    /* PVX-N455 · HIG Segmented controls: a sheet's segmented control is one Tab stop, on the chosen segment */
    $$('[data-rove="radio"]', wrap).forEach(function (g) {
      var sync = function () { roveItems(g).forEach(function (x) { x.tabIndex = x.getAttribute('aria-checked') === 'true' ? 0 : -1; }); };
      sync(); g.addEventListener('click', function () { setTimeout(sync, 0); });
    });
    if (pop) { var ar = o.anchor.getBoundingClientRect(), sh = $('.an-sheet', wrap), sw = Math.min(400, window.innerWidth - 32), sx = Math.min(Math.max(16, ar.left + ar.width / 2 - sw / 2), window.innerWidth - sw - 16);
      sh.style.width = sw + 'px'; sh.style.left = sx + 'px';
      /* PVX-N452 · HIG Popovers: never over what was clicked - below if it fits, above if it fits, else beside it; else the larger side, scrolling inside */
      var ph = sh.offsetHeight, VH = window.innerHeight, VW = window.innerWidth, dn = VH - ar.bottom - 26, up = ar.top - 26, ptop, ox = ar.left + ar.width / 2 - sx, oy;
      if (ph <= dn) { ptop = ar.bottom + 10; oy = -10; }
      else if (ph <= up) { ptop = ar.top - 10 - ph; oy = ph + 10; }
      else {
        var rt = VW - ar.right - 26 >= sw, lt = ar.left - 26 >= sw;
        if (rt || lt) { sx = rt ? ar.right + 10 : ar.left - 10 - sw; sh.style.left = sx + 'px'; ptop = Math.min(Math.max(16, ar.top + ar.height / 2 - ph / 2), VH - ph - 16); ox = rt ? -10 : sw + 10; oy = ar.top + ar.height / 2 - ptop; }
        else if (dn >= up) { ptop = ar.bottom + 10; sh.style.maxHeight = dn + 'px'; oy = -10; }
        else { ptop = 16; sh.style.maxHeight = up + 'px'; oy = up + 10; }
      }
      sh.style.top = ptop + 'px'; sh.style.transformOrigin = Math.round(ox) + 'px ' + Math.round(oy) + 'px'; wrap.classList.add('morph'); }
    else if (sheetPrev && sheetPrev.getBoundingClientRect && window.innerWidth > 600) {   /* n159: the sheet grows out of the button that opened it */
      var shm = $('.an-sheet', wrap), br = sheetPrev.getBoundingClientRect(), mr = shm.getBoundingClientRect();
      if (br.width) { shm.style.transformOrigin = Math.round(br.left + br.width / 2 - mr.left) + 'px ' + Math.round(br.top + br.height / 2 - mr.top) + 'px'; wrap.classList.add('morph', 'big'); } }
    var form = $('form', wrap), err = $('[data-err]', wrap);
    function submit() {
      err.textContent = ''; $$('[aria-invalid]', wrap).forEach(function (el) { el.removeAttribute('aria-invalid'); }); $$('[data-ferr]', wrap).forEach(function (el) { el.textContent = ''; });
      try { if (o.submit(wrap) !== false) { wrap.dirty = false; var okb = $('[data-ok]', wrap); if (okb && !rmo()) { okb.classList.add('an-done'); okb.setAttribute('aria-label', 'Saved'); okb.innerHTML = icon('checkd'); } closeSheet(); } }
      catch (e) {
        err.textContent = e.message || 'Something went wrong.';
        if (e.errors) Object.keys(e.errors).forEach(function (k) { var f = $('[name="' + k + '"]', wrap), fe = $('[data-ferr="' + k + '"]', wrap); if (f) f.setAttribute('aria-invalid', 'true'); if (fe) fe.textContent = e.errors[k]; });
        if (e.field) { var f2 = $('[name="' + e.field + '"]', wrap); if (f2) { f2.setAttribute('aria-invalid', 'true'); f2.setAttribute('aria-describedby', ((f2.getAttribute('aria-describedby') || '').replace('anShErr', '') + ' anShErr').trim()); f2.focus(); } }
      }
    }
    form.onsubmit = function (e) { e.preventDefault(); if (o.primary && !o.danger) submit(); };   /* n199: a destructive primary never answers Return (HIG Buttons) */
    var ok = $('[data-ok]', wrap); if (ok) ok.onclick = submit;
    /* n193: the button looks unavailable until the required data is in (pressing it still says what's missing) */
    if (ok && o.ready) { var rsync = function () { setTimeout(function () { var y = false; try { y = !!o.ready(wrap); } catch (x) { } ok.setAttribute('aria-disabled', String(!y)); }, 0); };
      ['input', 'change', 'click'].forEach(function (ev) { form.addEventListener(ev, rsync); }); wrap.addEventListener('click', rsync); rsync(); }
    /* closing a sheet you have typed in asks first (Design principles, Modality, Action sheets) */
    form.addEventListener('input', function () { wrap.dirty = true; });
    form.addEventListener('change', function () { wrap.dirty = true; });
    form.addEventListener('click', function (e) { if (e.target.closest('.an-chip,[data-step]')) wrap.dirty = true; });
    var disc = $('[data-discard]', wrap);
    /* PVX-N451 · HIG Alerts: while it asks, the alert is modal - the rest of the sheet is inert (and dimmed), so Tab and taps stay on its two buttons */
    function discOn(on) { disc.hidden = !on; $$('.an-sheet > .an-sh, .an-sheet > form', wrap).forEach(function (el) { if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); }); wrap.classList.toggle('an-asking', on); }
    function requestClose() {
      if (!wrap.dirty) return closeSheet();
      discOn(true); $('[data-keep]', wrap).focus();
    }
    $('[data-keep]', wrap).onclick = function () { discOn(false); var f0 = $('input:not([type=hidden]),select,textarea', form); if (f0) f0.focus(); };
    $('[data-drop]', wrap).onclick = function () { wrap.dirty = false; closeSheet(); };
    /* PVX-N437 · Modality: handing over to another sheet asks first, as closing does, if something was typed */
    wrap.leave = function (next, label) {
      if (!wrap.dirty) { closeSheet(true); next(); return; }
      var db = $('[data-drop]', wrap), kb = $('[data-keep]', wrap), t0 = db.textContent, k0 = kb.onclick, d0 = db.onclick;
      db.textContent = label || 'Discard and continue'; discOn(true); kb.focus();
      db.onclick = function () { wrap.dirty = false; closeSheet(true); next(); };
      kb.onclick = function () { db.textContent = t0; db.onclick = d0; kb.onclick = k0; k0(); };
    };
    $('[data-x]', wrap).onclick = requestClose;
    wrap.addEventListener('mousedown', function (e) {
      if (e.target !== wrap) return;
      /* PVX-N452 · HIG Popovers: with nothing typed, one click outside a popover closes it and also does what it pointed at (another mark opens at once) */
      if (pop && !wrap.dirty && e.button === 0) {
        var x0 = e.clientX, y0 = e.clientY; closeSheet(true);
        document.addEventListener('mouseup', function up(ev) {
          document.removeEventListener('mouseup', up, true);
          if (Math.abs(ev.clientX - x0) > 6 || Math.abs(ev.clientY - y0) > 6) return;
          var t = document.elementFromPoint(ev.clientX, ev.clientY), hit = t && t.closest && t.closest('#anApp button:not([disabled]), #anApp [role=button], #anApp a[href]');
          if (hit) hit.click(); else if (sheetPrev && document.body.contains(sheetPrev)) try { sheetPrev.focus({ preventScroll: true }); } catch (x) { }
        }, true);
        return;
      }
      requestClose();
    });
    /* phones: drag the sheet down by its top to close it */
    (function () {
      var sh = $('.an-sheet', wrap), y0 = null, dy = 0, ly = 0, lt = 0, v = 0, zone = [$('.an-grab', wrap), $('.an-sh', wrap)];
      zone.forEach(function (z) {
        z.addEventListener('touchstart', function (e) { if (window.innerWidth > 600) return; y0 = ly = e.touches[0].clientY; lt = performance.now(); dy = 0; v = 0; sh.classList.remove('an-spring', 'an-fling'); sh.style.transition = 'none'; sh.style.animation = 'none'; }, { passive: true });
        z.addEventListener('touchmove', function (e) {
          if (y0 === null) return; var y = e.touches[0].clientY, t = performance.now();
          if (t > lt) v = v * .4 + (y - ly) / (t - lt) * .6; ly = y; lt = t;   /* px per ms, smoothed */
          dy = y - y0; dy = dy < 0 ? dy / 4 : dy;   /* a little resistance upward */
          sh.style.transform = 'translateY(' + dy + 'px)';
        }, { passive: true });
        z.addEventListener('touchend', function () {
          if (y0 === null) return; y0 = null; sh.style.transition = '';
          var close = dy > 90 || (v > .5 && dy > 24);   /* a far drag or a quick flick */
          if (close && !wrap.dirty && !RM()) { sh.classList.add('an-fling'); sh.style.transform = 'translateY(' + (sh.offsetHeight + 24) + 'px)'; setTimeout(function () { closeSheet(); }, 200); return; }
          sh.classList.add('an-spring'); sh.style.transform = '';
          setTimeout(function () { sh.classList.remove('an-spring'); }, 400);
          if (close) requestClose();
        });
      });
    })();
    wrap.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); if (!disc.hidden) { $('[data-keep]', wrap).click(); } else requestClose(); }
      if (e.key === 'Tab') {
        var f = $$('button:not([disabled]):not([hidden]),input:not([disabled]),select,textarea,a[href]', wrap).filter(function (x) { return x.offsetParent !== null && !x.closest('[inert]') && x.tabIndex >= 0; });   /* PVX-N451; PVX-N455: not the segments that aren't chosen */
        if (!f.length) return; var i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    if (o.init) o.init(wrap);
    /* every field's hint and error are read with it; Return reads as Done */
    $$('.an-f', wrap).forEach(function (f, i) {
      var c = $('input:not([type=hidden]):not([type=checkbox]),select,textarea', f); if (!c) return;
      var ids = [];
      $$('.hint,[data-ferr]', f).forEach(function (h, j) { if (!h.id) h.id = 'anH' + i + '_' + j; ids.push(h.id); });
      if (ids.length) c.setAttribute('aria-describedby', ids.join(' '));
      if (c.tagName === 'INPUT' && !c.getAttribute('enterkeyhint')) c.setAttribute('enterkeyhint', 'done');
    });
    /* PVX-N457 · HIG Virtual keyboards: Return says Next while another field follows in the sheet, and moves to it; the last says Done and does the sheet's action */
    var typeables = function () { return $$('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=search]):not([disabled]),textarea:not([disabled])', form).filter(function (x) { return x.offsetParent !== null && !x.closest('[hidden],[inert]'); }); };
    var nextOf = function (c) { var l = typeables(), i = l.indexOf(c); return i > -1 ? l[i + 1] || null : null; };
    form.addEventListener('focusin', function (e) { var c = e.target; if (c.tagName !== 'INPUT' || c.type === 'search' || c.type === 'checkbox') return; c.setAttribute('enterkeyhint', nextOf(c) ? 'next' : 'done'); });
    form.addEventListener('keydown', function (e) { var c = e.target; if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || c.tagName !== 'INPUT' || c.type === 'search' || c.type === 'checkbox') return;
      var n = nextOf(c); if (!n) return; e.preventDefault(); try { n.focus(); if (n.select && n.tagName === 'INPUT' && n.type !== 'time') n.select(); } catch (x) { } });
    $$('input[type=checkbox]', wrap).forEach(function (c) { c.setAttribute('role', 'switch'); c.setAttribute('switch', ''); c.classList.add('an-switch'); c.addEventListener('change', function () { try { if (navigator.vibrate && matchMedia('(pointer:coarse)').matches) navigator.vibrate(8); } catch (e) { } }); });   /* iOS switches, not checkboxes */
    $$('input[name=time]', wrap).forEach(function (t) { t.addEventListener('input', function () { t.dataset.touched = '1'; }); });
    /* PVX-N432 · Privacy: the computers are shared, so no field offers what was typed before (for another patient) */
    $$('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea', wrap).forEach(function (c) { if (!c.hasAttribute('autocomplete')) c.setAttribute('autocomplete', 'off'); });
    /* PVX-N434 · Entering data: a number field says at once when what's typed isn't a number; the sheet's own checks still run on its action */
    $$('input[inputmode=decimal],input[inputmode=numeric]', wrap).forEach(function (c) {
      if (!c.name) return; var box = c.closest('.an-f') || c.parentNode, fe = box.querySelector('[data-ferr="' + c.name + '"]');
      var show = function (t) {
        if (!fe && t) { fe = document.createElement('em'); fe.className = 'err an-nerr'; fe.setAttribute('data-ferr', c.name); fe.id = 'anNE_' + c.name; box.appendChild(fe); c.setAttribute('aria-describedby', ((c.getAttribute('aria-describedby') || '') + ' ' + fe.id).trim()); }
        if (fe) fe.textContent = t; if (t) c.setAttribute('aria-invalid', 'true'); else c.removeAttribute('aria-invalid'); };
      c.addEventListener('blur', function () { var v = c.value.trim(); show(v && num(v) === null ? 'Enter a number' : ''); });
      c.addEventListener('input', function () { if (c.getAttribute('aria-invalid') && (!c.value.trim() || num(c.value) !== null)) show(''); });
    });
    setTimeout(function () { var a = document.activeElement; if (a && a !== wrap && wrap.contains(a) && a.matches('input,select,textarea,button:not([data-x])')) return;   /* n200: don't take focus back from a field already chosen */
      var first = $(o.focus || 'input:not([type=checkbox]):not([type=hidden]),select,textarea', wrap) || ok; if (first) first.focus(); }, 30);
    return wrap;
  }
  var RM = function () { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  function leaveTo(w, next, label) { if (w && w.leave) w.leave(next, label); else { closeSheet(true); next(); } }   /* PVX-N437 */
  /* PVX-N453 · HIG Sheets and Scroll views: while a sheet or popover is open, the page behind it stays still (its place kept);
     the sheet scrolls on its own. The scroll bar's width is kept as padding so nothing behind shifts. */
  function pageLock(on) {
    var r = document.documentElement;
    if (on) { if (r.classList.contains('an-lock')) return; var g = window.innerWidth - r.clientWidth; if (g > 0) r.style.paddingRight = g + 'px'; r.classList.add('an-lock'); }
    else if (r.classList.contains('an-lock')) { r.classList.remove('an-lock'); r.style.paddingRight = ''; }
  }
  /* PVX-N457 · HIG Virtual keyboards: on a touch screen, a sheet sits in what the keyboard leaves, with the field being typed in in view */
  window.anVisibleViewport = function () { var v = window.visualViewport; return v ? { top: v.offsetTop, height: v.height } : { top: 0, height: window.innerHeight }; };
  var kbSoon = 0;
  function kbUnfit(w) { if (!w || !w.classList.contains('an-kbfit')) return; w.classList.remove('an-kbfit'); w.style.top = w.style.height = w.style.bottom = ''; var s = $('.an-sheet', w); if (s) s.style.maxHeight = ''; }
  function kbFit() {
    var w = $('#anSheet'); if (!w) return;
    if (w.classList.contains('pop') || !matchMedia('(pointer:coarse)').matches) { kbUnfit(w); return; }
    var v = window.anVisibleViewport(), gap = Math.round(window.innerHeight - (v.top + v.height));
    if (gap < 60 && v.top < 1) { kbUnfit(w); return; }   /* no keyboard */
    w.classList.add('an-kbfit'); w.style.top = Math.round(v.top) + 'px'; w.style.height = Math.round(v.height) + 'px'; w.style.bottom = 'auto';
    var s = $('.an-sheet', w); if (s) s.style.maxHeight = Math.max(160, Math.round(v.height - 12)) + 'px';
    var a = document.activeElement; if (a && w.contains(a) && a.getBoundingClientRect) { var q = a.getBoundingClientRect(); if (q.bottom > v.top + v.height - 8 || q.top < v.top) try { a.scrollIntoView({ block: 'nearest' }); } catch (x) { } }
  }
  function kbSoonFit() { if (kbSoon) return; kbSoon = requestAnimationFrame(function () { kbSoon = 0; try { kbFit(); } catch (x) { } }); }
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', kbSoonFit); window.visualViewport.addEventListener('scroll', kbSoonFit, { passive: true }); }
  window.addEventListener('resize', kbSoonFit);
  document.addEventListener('focusin', kbSoonFit, true); document.addEventListener('focusout', function () { setTimeout(kbSoonFit, 60); }, true);
  function closeSheet(silent) {
    $$('.an-scrim.out').forEach(function (x) { x.remove(); });
    var w = $('#anSheet'); if (!w) return;
    w.id = 'anSheetOut';   /* the sheet eases out; it is already gone as far as the page is concerned */
    var sh0 = $('.an-sheet', w);
    if (sh0 && sh0.animate && !RM()) {   /* retarget from the current position (even mid-opening), never restart */
      var cs0 = getComputedStyle(sh0), tr0 = cs0.transform, op0 = +cs0.opacity, phone = window.innerWidth <= 600 && !w.classList.contains('morph');
      sh0.style.animation = 'none'; w.classList.add('out');
      sh0.animate([{ transform: tr0, opacity: op0 }, { transform: phone ? 'translateY(105%)' : w.classList.contains('morph') ? 'scale(.6)' : 'translateY(12px) scale(.985)', opacity: phone ? op0 : 0 }], { duration: phone ? 240 : 170, easing: 'cubic-bezier(.3,0,.7,.2)', fill: 'forwards' });
      setTimeout(function () { w.remove(); }, phone ? 250 : 180);
    } else { w.classList.add('out'); setTimeout(function () { w.remove(); }, RM() ? 130 : 180); }   /* Reduce Motion fades instead of sliding */
    $$('[inert]').forEach(function (el) { el.removeAttribute('inert'); });
    pageLock(false);   /* PVX-N453 */
    if (silent) return;
    var back = sheetPrev && document.body.contains(sheetPrev) ? sheetPrev : sheetKey ? byKey(sheetKey) : null;   /* PVX-N460 */
    if (!back && /^#an(Start|End|REnd|Sign)$/.test(sheetKey || '')) back = $('#anREnd') || $('#anSign') || $('#anEnd') || $('#anAdd');   /* n180 */
    if (!back || back.disabled) back = $('#anApp');
    try { back.focus({ preventScroll: true }); } catch (e) { }
  }
  function bad(msg, field) { var e = new Error(msg); e.field = field; throw e; }
  function val(w, n) { var el = $('[name="' + n + '"]', w); return el ? (el.type === 'checkbox' ? el.checked : el.value) : ''; }
  function chips(name, opts, cur) { return '<div class="an-chips" role="group" data-chips="' + name + '">' + opts.map(function (o) { var v = o[0], l = o[1]; return '<button type="button" class="an-chip" data-v="' + esc(v) + '" aria-pressed="' + (v === cur) + '">' + esc(l) + '</button>'; }).join('') + '</div><input type="hidden" name="' + name + '" value="' + esc(cur || '') + '">'; }
  function bindChips(w, cb) {
    $$('[data-chips]', w).forEach(function (g) {
      var name = g.getAttribute('data-chips'), hid = $('input[name="' + name + '"]', w);
      $$('.an-chip', g).forEach(function (c) { c.onclick = function () { $$('.an-chip', g).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); c.setAttribute('aria-pressed', 'true'); hid.value = c.getAttribute('data-v'); if (cb) cb(name, hid.value); }; });
    });
  }
  /* time field: today's clock time; the date is the one nearest the case (so 11:50 PM charted at 12:10 AM lands yesterday) */
  /* time: "Now" unless changed (one line, Change opens the clock) */
  function timeField(t, label, open) {
    return '<div class="an-f" data-tf><div class="an-tline"' + (open ? ' hidden' : '') + ' data-tline><span>' + esc(label || 'Time') + ': <b data-tnow>Now</b></span><button type="button" class="an-btn plain sm" data-topen aria-expanded="false" aria-controls="anTbox">Change</button></div>' +
      '<div data-tbox id="anTbox"' + (open ? '' : ' hidden') + '><label for="anT" class="lab">' + esc(label || 'Time') + '</label><div class="an-time"><input class="an-in an-tnum" id="anT" name="time" type="time" value="' + hhmm(t) + '" required><button type="button" class="an-btn" data-now>Now</button></div></div></div>';
  }
  function bindTime(w) {
    var b = $('[data-now]', w); if (b) b.onclick = function () { var ti = $('[name=time]', w); ti.value = hhmm(now()); ti.dataset.touched = ''; };
    var o = $('[data-topen]', w); if (o) o.onclick = function () {
      var box = $('[data-tbox]', w), open = box.hidden; box.hidden = !open; o.setAttribute('aria-expanded', String(open)); o.textContent = open ? 'Use now' : 'Change';
      var ti = $('[name=time]', w); if (open) ti.focus(); else ti.dataset.touched = '';
      var tn = $('[data-tnow]', w); if (tn) tn.textContent = open ? 'as set below' : 'Now';
    };
  }
  function readClock(v, r) {
    var m = /^(\d{1,2}):(\d{2})/.exec(v || ''); if (!m) bad('Enter the time.', 'time');
    var ref = now(), best = null;
    [-1, 0, 1].forEach(function (k) { var d = new Date(ref); d.setDate(d.getDate() + k); d.setHours(+m[1], +m[2], 0, 0); var tt = d.getTime(); if (best === null || Math.abs(tt - ref) < Math.abs(best - ref)) best = tt; });
    if (best > ref + 5 * MIN) bad('That time is in the future.', 'time');
    if (r && r.start && best < r.start - 6 * 60 * MIN) bad('That time is long before this case started.', 'time');
    return best;
  }
  function readClockSafe(v) { try { return readClock(v); } catch (e) { return now(); } }
  /* the clock time typed, on the date nearest the case; "Now" (the box still closed) is the moment of saving */
  function readTime(w, r) {
    var el = $('[name=time]', w); if (!el) return now();
    if (el.dataset.touched === '1' || !el.closest('[hidden]')) return readClock(el.value, r);
    return now();   /* "Now" unless a time was typed */
  }

  function patientSheet(r, readOnly) {
    if (r && readOnly) {
      var pr = r.patient, rows = [['Species', cap(pr.species)], ['Breed', pr.breed], ['Sex', pr.sex], ['Age', pr.age], ['ASA', pr.asa ? pr.asa + (pr.emergency ? 'E' : '') : ''], ['Code status', pr.cpr || 'Not recorded'], ['Allergies', pr.allergies || (pr.nka ? 'None known' : 'Not recorded')], ['Procedure', r.procedure], ['Confirmed', r.confirmed ? r.confirmed.by + ', ' + fmtTime(r.confirmed.at) : A.isConfirmed(r) ? '—' : 'Not yet'], ['Intern', r.team.resident], ['Supervisor', r.team.supervisor]].filter(function (x) { return x[1]; });
      openSheet({ title: pr.name || 'Patient', primary: null, focus: '[data-x]', body: '<dl class="an-dl">' + rows.map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>' });
      var xb = $('#anSheet [data-x]'); if (xb) asClose(xb); return;
    }
    var fromSheet = !r && !!SHEET, P0 = PRE || {}, p = r ? r.patient : fromSheet ? { name: P0.name || '', species: P0.species || 'dog', breed: P0.breed || '', sex: P0.sex || '', age: P0.age || '', cpr: P0.cpr || '', allergies: P0.allergies || '', nka: !!P0.nka } : { species: 'dog' }, edit = !!r;
    var isCase = (r && r.kind === 'case') || fromSheet;
    openSheet({
      title: edit ? 'Patient details' : fromSheet ? 'Start anesthesia record' : 'New training record', primary: edit ? 'Done' : 'Create', quiet: edit,
      body: (isCase ? '<div class="an-banner info" style="margin:0"><span><b>From the treatment sheet.</b> Name, weight, code status and allergies were filled in from ' + esc(p.name || 'the sheet') + '’s treatment sheet. Check them before you start.</span></div>'
        : '<div class="an-banner info" style="margin:0"><span><b>Training record.</b> Use the case’s training name. This record is not part of the medical record.</span></div>') +
        '<div class="an-f"><label for="pN">Patient name</label><input class="an-in" id="pN" name="name" maxlength="80" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" required value="' + esc(p.name || '') + '" placeholder="For example, Training dog 4"></div>' +
        '<div class="an-f"><span class="lab" id="pSpL">Species</span>' + chips('species', [['dog', 'Dog'], ['cat', 'Cat'], ['other', 'Other']], p.species || 'dog') + '</div>' +
        '<div class="an-three"><div class="an-f"><label for="pB">Breed</label><input class="an-in" id="pB" name="breed" maxlength="60" value="' + esc(p.breed || '') + '"></div>' +
        '<div class="an-f"><label for="pS">Sex</label><select class="an-sel" id="pS" name="sex">' + ['', 'Male', 'Male neutered', 'Female', 'Female spayed'].map(function (x) { return '<option' + (x === (p.sex || '') ? ' selected' : '') + ' value="' + x + '">' + (x || '—') + '</option>'; }).join('') + '</select></div>' +
        '<div class="an-f"><label for="pA">Age</label><input class="an-in" id="pA" name="age" maxlength="20" value="' + esc(p.age || '') + '" placeholder="4 y"></div></div>' +
        (edit ? '' : '<div class="an-f"><span class="lab">Weight was</span>' + chips('method', [['measured', 'Measured on a scale'], ['estimated', 'Estimated']], 'measured') + '</div>') + (edit ? '' : '<div class="an-f"><label for="pW">Weight</label><div class="an-unit"><input class="an-in an-tnum" id="pW" name="kg" inputmode="decimal" autocomplete="off" value="' + (fromSheet && P0.kg ? esc(String(P0.kg)) : '') + '"><span class="u">kg</span></div><span class="hint">Leave empty if the patient hasn’t been weighed. Per-kg doses need a weight.</span></div>') +
        '<div class="an-two"><div class="an-f"><span class="lab">ASA status</span>' + chips('asa', [['', '—'], ['I', 'I'], ['II', 'II'], ['III', 'III'], ['IV', 'IV'], ['V', 'V']], p.asa || '') + '</div>' +
        '<label class="an-f" style="justify-content:flex-end"><span class="an-check" style="border-color:var(--an-line-2);background:transparent"><input type="checkbox" name="emergency"' + (p.emergency ? ' checked' : '') + '>Emergency (E)</span></label></div>' +
        '<div class="an-two"><div class="an-f"><span class="lab">Code status</span>' + (isCase && sheetCode() ? '<div class="an-codef">' + resusPill(sheetCode()) + '<span class="hint">From Flow. Change it there.</span></div><input type="hidden" name="cpr" value="' + sheetCode() + '">' : chips('cpr', [['', 'Not recorded'], ['ALS', 'ALS'], ['BLS', 'BLS'], ['CPR', 'CPR'], ['DNR', 'DNR']], p.cpr || '')) + '</div>' +
        '<div class="an-f"><label for="pAl">Allergies</label><input class="an-in" id="pAl" name="allergies" maxlength="300" autocomplete="off" value="' + esc(p.allergies || '') + '" placeholder="Drug or other allergies"><label class="an-check" style="margin-top:.375rem"><input type="checkbox" name="nka"' + (p.nka ? ' checked' : '') + '>No known allergies</label></div></div>' +
        '<div class="an-f"><label for="pP">Procedure</label><input class="an-in" id="pP" name="procedure" maxlength="160" value="' + esc(r ? r.procedure : '') + '"></div>' +
        '<div class="an-two"><div class="an-f"><label for="pR">Intern</label><input class="an-in" id="pR" name="resident" maxlength="80" value="' + esc(r ? r.team.resident : S.me) + '"></div>' +
        '<div class="an-f"><label for="pSu">Supervisor</label><input class="an-in" id="pSu" name="supervisor" maxlength="80" value="' + esc(r ? r.team.supervisor : '') + '"></div></div>',
      init: function (w) {
        bindChips(w);
        /* Create waits for a name */
        var ok = $('[data-ok]', w), nm = $('[name=name]', w), sync = function () { var none = !nm.value.trim(); ok.disabled = none; ok.title = none ? 'Give the patient a name first' : ''; };
        nm.addEventListener('input', sync); sync();
      },
      submit: function (w) {
        var name = val(w, 'name').trim(); if (!name) bad('Give the patient a name.', 'name');
        var alg = val(w, 'allergies').trim();
        var op = { type: 'patient', cpr: val(w, 'cpr'), allergies: alg, nka: !alg && val(w, 'nka'), name: name, species: val(w, 'species'), breed: val(w, 'breed').trim(), sex: val(w, 'sex'), age: val(w, 'age').trim(), asa: val(w, 'asa'), emergency: val(w, 'emergency'), procedure: val(w, 'procedure').trim(), resident: val(w, 'resident').trim(), supervisor: val(w, 'supervisor').trim() };
        if (edit) { change(r.id, op); return; }
        var kgv = val(w, 'kg').trim(), kg = kgv ? num(kgv) : null; if (kgv && (kg === null || kg <= 0 || kg > 150)) bad('Enter a weight between 0.01 and 150 kg, or leave it empty.', 'kg');
        var ctx = { by: S.me, at: now() }, rec = A.newRecord({ by: S.me, at: ctx.at, kind: fromSheet ? 'case' : 'training', sheetId: fromSheet ? SHEET : null });
        rec = A.apply(rec, op, ctx); if (kg) rec = A.apply(rec, { type: 'weight', kg: kg, method: val(w, 'method') }, ctx);
        createRecord(rec); closeSheet(true); location.hash = 'r=' + rec.id; return false;
      }
    });
  }

  function weightSheet(r) {
    var t = now(), w0 = A.weightAt(r, t);
    openSheet({
      title: w0 ? 'Change weight' : 'Add weight', primary: 'Save weight',
      body: '<div class="an-f"><label for="wK">Weight</label><div class="an-unit"><input class="an-in an-tnum" id="wK" name="kg" inputmode="decimal" autocomplete="off" value=""><span class="u">kg</span></div><span class="hint" data-lb>' + (w0 ? 'Now ' + sig(w0) + ' kg (' + sig(w0 * 2.20462) + ' lb).' : 'In kilograms.') + '</span></div>' +
        '<div class="an-f"><span class="lab">Weight was</span>' + chips('method', [['measured', 'Measured on a scale'], ['estimated', 'Estimated']], 'measured') + '</div>' +
        '<div data-impact></div>' + timeField(t, 'Weighed at'),
      init: function (w) {
        bindTime(w); bindChips(w); var inp = $('[name=kg]', w);
        inp.oninput = function () {
          var kg = num(inp.value); $('[data-lb]', w).textContent = kg ? '= ' + sig(kg * 2.20462) + ' lb' : (w0 ? 'Now ' + sig(w0) + ' kg.' : 'In kilograms.');
          var im = kg ? A.weightImpact(r, kg, now()).filter(function (x) { return x.to !== null; }) : [];
          $('[data-impact]', w).innerHTML = im.length ? '<div class="an-calc warn"><b>The pumps will need changing</b>' + im.map(function (x) { return esc(x.name) + ': ' + (x.from === null ? '—' : sig(x.from)) + ' → ' + sig(x.to) + ' mL/h'; }).join('<br>') + '<span style="display:block;margin-top:.25rem">What was ordered per kg stays the same.</span></div>' : '';
        };
      },
      submit: function (w) {
        var kg = num(val(w, 'kg')); if (kg === null) bad('Enter the weight.', 'kg');
        var t1 = readTime(w, r), im = A.weightImpact(r, kg, now()).filter(function (x) { return x.to !== null && x.from !== x.to; });
        try { change(r.id, { type: 'weight', kg: kg, at: t1, method: val(w, 'method') }, { quiet: true }); } catch (e) { e.field = 'kg'; throw e; }
        S.pumpNotice = im.length ? { id: r.id, items: im } : null; render();
      }
    });
  }

  function drugOptions(r, kinds) {
    var onRec = r.drugs.filter(function (d) { return kinds.indexOf(d.kind) > -1; }), names = onRec.map(function (d) { return d.name.toLowerCase(); });
    var lib = LIB.filter(function (d) { return kinds.indexOf(d.kind) > -1 && names.indexOf(d.name.toLowerCase()) < 0; });
    return (onRec.length ? '<optgroup label="On this record">' + onRec.map(function (d) { return '<option value="rec:' + d.id + '">' + esc(d.name) + (d.conc ? ' · ' + esc(conc(d.conc)) : '') + '</option>'; }).join('') + '</optgroup>' : '') +
      '<optgroup label="Add">' + lib.map(function (d, i) { return '<option value="lib:' + LIB.indexOf(d) + '">' + esc(d.name) + '</option>'; }).join('') + '<option value="new">Other…</option></optgroup>';
  }
  /* resolve the chosen drug; a drug not yet on the record is added first (in the same save) */
  function pickDrug(r, w, kind) {
    var v = val(w, 'drug'); if (!v) bad('Choose a drug.', 'drug');
    if (v.indexOf('rec:') === 0) return { drug: A.drug(r, v.slice(4)), add: null };
    var name = v === 'new' ? val(w, 'dname').trim() : LIB[+v.slice(4)].name; if (!name) bad('Name the drug.', 'dname');
    var cv = val(w, 'conc').trim(), c = cv === '' ? null : num(cv);
    if (kind !== 'fluid' && cv !== '' && (c === null || c <= 0)) bad('Enter the concentration in mg/mL.', 'conc');
    var lk = v === 'new' ? { kind: kind === 'fluid' ? 'fluid' : 'drug', route: 'IV' } : LIB[+v.slice(4)];
    var add = { type: 'drug', id: A.uid('d'), name: name, kind: lk.kind, conc: lk.kind === 'fluid' && !c ? null : c, route: lk.route };
    return { drug: { id: add.id, name: name, kind: add.kind, conc: add.conc, route: add.route }, add: add };
  }
  /* the drugs this case already uses, most recent first — one tap picks one */
  function recentDrugs(r, kinds) {
    var last = {};
    r.doses.forEach(function (x) { last[x.drugId] = Math.max(last[x.drugId] || 0, x.at); });
    r.infusions.forEach(function (i) { last[i.drugId] = Math.max(last[i.drugId] || 0, i.start); });
    return r.drugs.filter(function (d) { return kinds.indexOf(d.kind) > -1; }).sort(function (a, b) { return (last[b.id] || 0) - (last[a.id] || 0); }).slice(0, 6);
  }
  function drugFields(r, kinds, cur) {
    var quick = recentDrugs(r, kinds), label = kinds.indexOf('fluid') > -1 ? 'Drug or fluid' : 'Drug';
    return (quick.length ? '<div class="an-f"><span class="lab" id="dQl">' + label + '</span><div class="an-chips" role="group" aria-labelledby="dQl">' + quick.map(function (d) { return '<button type="button" class="an-chip" data-pick="rec:' + d.id + '" aria-pressed="false">' + dot(d) + esc(d.name) + '</button>'; }).join('') + '<button type="button" class="an-chip" data-pick="other" aria-pressed="false">Other…</button></div></div>' : '') +
      '<div class="an-f" data-dsel' + (quick.length ? ' hidden' : '') + '><input type="search" class="an-in" data-dfind placeholder="Search drugs" aria-label="Search drugs" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><label for="dD">' + (quick.length ? 'Other ' + label.toLowerCase() : label) + '</label><select class="an-sel" id="dD" name="drug"><option value="">Choose…</option>' + drugOptions(r, kinds) + '</select></div>' +
      '<div class="an-f" data-dname hidden><label for="dNm">Name</label><input class="an-in" id="dNm" name="dname" maxlength="60" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="words"></div>' +
      '<div class="an-f" data-conc hidden><label for="dC">Concentration</label><div class="an-unit"><input class="an-in an-tnum" id="dC" name="conc" inputmode="decimal" autocomplete="off"><span class="u">mg/mL</span></div><span class="hint" data-conchint>Check the vial or syringe label. For mcg/mL, divide by 1000 (50 mcg/mL = 0.05).</span></div>';
  }
  function bindDrug(w, r, onPick) {
    var sel = $('[name=drug]', w), find = $('[data-dfind]', w);
    if (find) find.addEventListener('input', function () {
      var q = find.value.trim().toLowerCase(), first = null;
      $$('option', sel).forEach(function (o) { var hit = !q || !o.value || o.value === 'new' || o.textContent.toLowerCase().indexOf(q) > -1; o.hidden = !hit; if (hit && o.value && o.value !== 'new' && !first) first = o; });
      if (first && q) { sel.value = first.value; sel.onchange(); }
    });
    $$('[data-pick]', w).forEach(function (c) {
      c.onclick = function () {
        $$('[data-pick]', w).forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
        var v = c.getAttribute('data-pick');
        if (v === 'other') { $('[data-dsel]', w).hidden = false; sel.value = ''; sel.onchange(); (find || sel).focus(); return; }
        $('[data-dsel]', w).hidden = true; sel.value = v; sel.onchange();
        var lastDose = r.doses.filter(function (x) { return 'rec:' + x.drugId === v && !x.void && !x.noWeight; }).sort(function (a, b) { return b.at - a.at; })[0];
        var u = $('input[name=unit]', w);   /* the unit last used for this drug (never the amount) */
        if (lastDose && u && $('[data-chips=unit] [data-v="' + lastDose.unit + '"]', w)) $('[data-chips=unit] [data-v="' + lastDose.unit + '"]', w).click();
        var dz = $('[name=dose]', w) || $('[name=rate]', w); if (dz) dz.focus();
      };
    });
    sel.onchange = function () {
      var v = sel.value, isNew = v.indexOf('lib:') === 0 || v === 'new';
      $('[data-dname]', w).hidden = v !== 'new'; $('[data-conc]', w).hidden = !isNew;
      if (v.indexOf('lib:') === 0) { var d = LIB[+v.slice(4)]; $('[name=conc]', w).value = d.conc === null ? '' : d.conc; $('[data-conc]', w).hidden = d.kind === 'fluid'; }
      if (v === 'new') $('[name=conc]', w).value = '';
      onPick && onPick();
    };
  }
  function curDrug(r, w) {
    var v = val(w, 'drug'); if (!v) return null;
    if (v.indexOf('rec:') === 0) return A.drug(r, v.slice(4));
    var c = num(val(w, 'conc')); var lk = v === 'new' ? { kind: 'drug' } : LIB[+v.slice(4)];
    return { id: null, name: v === 'new' ? val(w, 'dname') : lk.name, kind: lk.kind, conc: c };
  }

  function doseSheet(r, preset) {
    var t = now();
    openSheet({
      title: 'Give drug', primary: 'Give drug',
      ready: function (w) { var dv = val(w, 'drug'); return !!dv && (dv !== 'new' || !!val(w, 'dname').trim()) && !!(val(w, 'dose').trim() || val(w, 'mgGiven').trim()) && ($('[data-big]', w).hidden || !!val(w, 'confirmBig')); },
      body: drugFields(r, ['drug']) +
        '<div class="an-f"><label for="dDo">Dose</label><input class="an-in an-tnum" id="dDo" name="dose" inputmode="decimal" autocomplete="off"></div>' +
        '<div class="an-f"><span class="lab">Unit</span>' + chips('unit', A.BOLUS_UNITS.map(function (u) { return [u, u]; }), 'mg/kg') + '</div>' +
        '<div data-calc></div><div data-nw hidden><div class="an-f"><label for="dG">Dose given</label><div class="an-unit"><input class="an-in an-tnum" id="dG" name="mgGiven" inputmode="decimal" autocomplete="off"><span class="u">mg</span></div><span class="hint">No weight on file, so this dose can’t be calculated. Type the dose you actually gave.</span></div><label class="an-check" style="margin-top:.75rem"><input type="checkbox" name="confirmNoWeight">I confirm this is the dose given — there is no weight on file</label></div>' +
        '<div data-big hidden><label class="an-check"><input type="checkbox" name="confirmBig"><span data-bigtxt></span></label></div>' +
        '<div class="an-tline" data-rsum><span>Route and time: <b data-sumtxt>IV · Now</b></span><button type="button" class="an-btn plain sm" data-ropen aria-expanded="false" aria-controls="anRbox">Change</button></div>' +
        '<div data-rbox id="anRbox" hidden><div class="an-f"><span class="lab">Route</span>' + chips('route', ROUTES.map(function (x) { return [x, x]; }), 'IV') + '</div>' + timeField(t, 'Time', true) + '</div>',
      focus: preset ? '[data-ok]' : recentDrugs(r, ['drug']).length ? '[data-pick]' : '[name=drug]',
      init: function (w) {
        bindTime(w);
        var ro = $('[data-ropen]', w), rbox = $('[data-rbox]', w), ti = $('[name=time]', w);
        var sumTxt = function () { $('[data-sumtxt]', w).textContent = val(w, 'route') + ' · ' + (ti.dataset.touched === '1' ? fmtTime(readClockSafe(ti.value)) : 'Now'); };
        ro.onclick = function () { var open = rbox.hidden; rbox.hidden = !open; ro.setAttribute('aria-expanded', String(open)); ro.textContent = open ? 'Done' : 'Change'; sumTxt(); if (open) { var c = $('[data-chips=route] [aria-pressed=true]', w); if (c) c.focus(); } else ro.focus(); };
        ti.addEventListener('input', sumTxt);
        var upd = function () {
          var d = curDrug(r, w), unit = val(w, 'unit'), dose = val(w, 'dose'), wt = A.weightAt(r, now()), box = $('[data-calc]', w), nw = $('[data-nw]', w), big = $('[data-big]', w);
          nw.hidden = true; big.hidden = true; box.innerHTML = '';
          if (!d || !dose) return;
          var b = A.bolus({ dose: dose, unit: unit, weightKg: wt, conc: d.conc });
          if (!b.ok && b.error === 'needs-weight') { nw.hidden = false; box.innerHTML = '<div class="an-calc warn"><b>' + icon('scale', { slash: true, scale: 's' }) + 'Needs a weight</b><span>Add a weight to calculate ' + esc(unit) + ' doses, or type the dose given below.</span></div>'; return; }
          if (!b.ok) return;
          box.innerHTML = '<div class="an-calc" aria-live="polite"><b>' + amt(b.mg) + (b.mL !== null ? ' · ' + sig(b.mL) + ' mL' : '') + '</b><span>' + (b.perKg ? esc(sig(num(dose)) + ' ' + unit + ' × ' + sig(wt) + ' kg') : esc(sig(num(dose)) + ' ' + unit)) + (d.conc ? ' · ' + esc(conc(d.conc)) : ' · no concentration, so no volume') + (b.perKg ? '' : wt ? ' · ' + amtKg(b.mg / wt) : '') + '</span></div>';
          var prev = r.doses.filter(function (x) { return !x.void && d.id && x.drugId === d.id && x.mg; }).sort(function (a, c) { return c.at - a.at; })[0];
          var ratio = prev ? b.mg / prev.mg : 0;
          if (ratio >= 5 || (b.mL !== null && b.mL > 50)) { big.hidden = false; $('[data-bigtxt]', w).textContent = ratio >= 5 ? 'This is ' + Math.round(ratio) + '× the last ' + d.name + ' dose (' + amt(prev.mg) + ' at ' + fmtTime(prev.at) + '). I’ve checked it.' : 'This is ' + sig(b.mL) + ' mL. I’ve checked the dose and the concentration.'; }
        };
        bindDrug(w, r, upd); bindChips(w, function (n) { upd(); if (n === 'route') $('[data-sumtxt]', w).textContent = val(w, 'route') + ' · ' + ($('[name=time]', w).dataset.touched === '1' ? fmtTime(readClockSafe($('[name=time]', w).value)) : 'Now'); }); $('[name=dose]', w).oninput = upd; $('[name=conc]', w).oninput = upd;
        if (preset) presetDose(w, r, preset, upd);
      },
      submit: function (w) {
        var pk = pickDrug(r, w, 'drug'), t1 = readTime(w, r);
        if (!$('[data-big]', w).hidden && !val(w, 'confirmBig')) bad('Tick the box to confirm this dose.', 'confirmBig');
        var op = { type: 'dose', drugId: pk.drug.id, dose: val(w, 'dose'), unit: val(w, 'unit'), route: val(w, 'route'), mgGiven: val(w, 'mgGiven'), confirmNoWeight: val(w, 'confirmNoWeight'), at: t1, eid: A.uid('b') };
        /* check the whole change before saving any of it */
        var trial = pk.add ? A.apply(recOf(r.id), pk.add, { by: S.me, at: now() }) : recOf(r.id);
        try { A.apply(trial, op, { by: S.me, at: now() }); } catch (e) { e.field = e.code === 'needs-weight' ? 'mgGiven' : e.code === 'dose' ? 'dose' : e.code === 'confirm' ? 'confirmNoWeight' : null; throw e; }
        if (pk.add) change(r.id, pk.add, { quiet: true });
        change(r.id, op);
      }
    });
  }


  /* ---------------- n177: Emergency drugs ---------------- */
  /* Strengths: Pravix's stock list (Treatment Sheets). Where Pravix lists more than one, the person chooses the one in the crash cart
     (remembered on this device). Doses: Yakuri (n254), found by indication; no dose is ever made up here. */
  var STOCK = {
    Epinephrine: { s: [[1, '1 mg/mL (1:1,000)'], [0.1, '0.1 mg/mL (1:10,000)']], pick: 1 }, Atropine: { s: [[0.54, '0.54 mg/mL'], [0.4, '0.4 mg/mL']], pick: 1 },
    Vasopressin: { s: [[20, '20 U/mL']], u: 'U' }, Lidocaine: { s: [[20, '2% · 20 mg/mL']] }, Amiodarone: { s: [[50, '50 mg/mL']] }, Esmolol: { s: [[10, '10 mg/mL']] },
    Glycopyrrolate: { s: [[0.2, '0.2 mg/mL']] }, Naloxone: { s: [[0.4, '0.4 mg/mL']] }, Flumazenil: { s: [[0.1, '0.1 mg/mL']] }, Atipamezole: { s: [[5, 'Antisedan 5 mg/mL']] },
    'Calcium gluconate': { s: [[100, '10% · 100 mg/mL']] }, Dextrose: { s: [[500, '50% · 500 mg/mL']] }
  };
  var EMER = [
    { g: 'Cardiac arrest (CPR)', cpr: true, items: [['Epinephrine', /nonshockable CPR/i], ['Atropine', /nonshockable CPR/i], ['Vasopressin', /shockable/i], ['Lidocaine', /shockable CPR/i], ['Amiodarone', /shockable CPR/i], ['Esmolol', /shockable CPR/i]] },
    { g: 'Bradycardia', items: [['Glycopyrrolate', /bradycardia during anesthesia/i]] },
    { g: 'Reversal', items: [['Naloxone', /revers|opioid overdose/i], ['Flumazenil', /revers|benzodiazepine/i], ['Atipamezole', /revers|alpha-?2/i]] },
    { g: 'High potassium and low glucose', items: [['Calcium gluconate', /hyperkal/i], ['Dextrose', /symptomatic hypoglycemia/i]] }
  ];
  var DRUGDB = { st: 'idle', cbs: [] };
  function loadDrugDB(cb) {
    if (window.PRAVIX_DRUGS) { DRUGDB.st = 'ok'; return cb(); }
    if (window.PvxYakuri) { DRUGDB.cbs.push(cb); if (DRUGDB.st === 'loading') return; DRUGDB.st = 'loading'; DRUGDB.slow = false;   /* n254: the doses come from Yakuri */
      /* PVX-N458 · HIG Progress indicators: if Yakuri hasn't answered in 8 s, say so (the waiting sheets repaint and wait on) */
      setTimeout(function () { if (DRUGDB.st !== 'loading') return; DRUGDB.slow = true; DRUGDB.cbs.slice().forEach(function (f) { try { f(); } catch (e) { console.warn(e); } }); }, 8000);
      var fin = function (ok) { DRUGDB.st = ok && window.PRAVIX_DRUGS ? 'ok' : 'fail'; var c = DRUGDB.cbs.splice(0); c.forEach(function (f) { try { f(); } catch (e) { console.warn(e); } }); };
      PvxYakuri.drugs().then(function (l) { window.PRAVIX_DRUGS = { v: 'yakuri', d: l }; fin(true); }, function () { fin(false); }); return; }
    DRUGDB.cbs.push(cb); if (DRUGDB.st === 'loading') return; DRUGDB.st = 'loading';
    var sc = document.createElement('script'); sc.src = '/treatment/drugs.js'; sc.async = true;
    var done = function (ok) { DRUGDB.st = ok && window.PRAVIX_DRUGS ? 'ok' : 'fail'; var c = DRUGDB.cbs.splice(0); c.forEach(function (f) { try { f(); } catch (e) { console.warn(e); } }); };
    sc.onload = function () { done(true); }; sc.onerror = function () { done(false); }; document.head.appendChild(sc);
    setTimeout(function () { if (DRUGDB.st === 'loading') done(false); }, 8000);
  }
  function tidy(x) { x = String(x || '').trim(); if (x.length >= 30) { x = x.replace(/\s+\S*$/, ''); x = x.replace(/\s+(during|in|for|with|after|until)\b.*$/i, ''); } return x.replace(/q(\d+[–-]\d+)min\b/, 'q$1 min'); }   /* the database cuts its notes at 30 characters */
  /* the regimens for this drug, species and indication, folded into one dose (or one range) */
  function regimen(name, re, sp) {
    var D = (window.PRAVIX_DRUGS && window.PRAVIX_DRUGS.d) || [], d = D.filter(function (x) { return x.n === name; })[0]; if (!d) return null;
    var rs = d.r.filter(function (x) { return x.d && x.d[3] === 'kg' && re.test(x.i || '') && (x.s || []).indexOf(sp) > -1 && !/CRI|continuous/i.test((x.ro || '') + ' ' + (x.fo || '')); });
    if (!rs.length) return null;
    var u = rs[0].d[2]; rs = rs.filter(function (x) { return x.d[2] === u; });
    return { lo: Math.min.apply(null, rs.map(function (x) { return x.d[0]; })), hi: Math.max.apply(null, rs.map(function (x) { return x.d[1]; })), u: u === 'IU' ? 'U' : u,
      route: rs[0].ro || '', freq: tidy(rs[0].fo), ind: tidy(rs[0].i), src: rs[0].u || '' };
  }
  function stockPick(name) { var st = STOCK[name]; if (!st) return null; if (!st.pick) return st.s[0]; var v = lsGet('emStock:' + name); return st.s.filter(function (x) { return x[0] === v; })[0] || null; }
  /* one end of a dose, worked out for this weight: what to draw up, and what Give drug is filled in with */
  function emerAmount(name, dose, u, kg, conc) {
    var out = { dose: dose, u: u };
    if (u === 'mL') { out.mL = dose * kg; out.mg = conc ? out.mL * conc : null; out.preset = { dose: +out.mL.toPrecision(3), unit: 'mL' }; out.big = sig(out.mL) + ' mL'; out.small = out.mg ? amt(out.mg) : ''; return out; }
    if (u === 'U') { var U = dose * kg; out.mL = U / 20; out.preset = { dose: +out.mL.toPrecision(3), unit: 'mL' }; out.big = sig(U) + ' U'; out.small = sig(out.mL) + ' mL'; return out; }
    var mgPerKg = u === 'mcg' ? dose / 1000 : u === 'g' ? dose * 1000 : dose;
    out.mg = mgPerKg * kg; out.mL = conc ? out.mg / conc : null;
    out.preset = u === 'mcg' ? { dose: dose, unit: 'mcg/kg' } : { dose: +(mgPerKg).toPrecision(4), unit: 'mg/kg' };
    out.big = u === 'g' ? sig(out.mg / 1000) + ' g' : amt(out.mg); out.small = out.mL !== null ? sig(out.mL) + ' mL' : ''; return out;
  }
  function lastGiven(r, name) {
    var ids = r.drugs.filter(function (d) { return d.name.toLowerCase() === name.toLowerCase(); }).map(function (d) { return d.id; });
    return r.doses.filter(function (x) { return !x.void && ids.indexOf(x.drugId) > -1; }).sort(function (a, b) { return b.at - a.at; })[0] || null;
  }
  function emerBody(r) {
    var kg = A.weightAt(r, now()), sp = r.patient.species, code = codeOf(r), dnr = code === 'DNR', ro = r.status !== 'active', fromFlow = r.kind === 'case' && !!sheetCode();
    var db = DRUGDB.st, wt = (r.patient.weights || []).slice(-1)[0];
    var h = '<div class="an-em-head"><div class="an-em-w"><span class="k">Weight</span>' + (kg ? '<b class="an-tnum">' + sig(kg) + ' kg</b><span class="s">' + esc((wt && wt.method === 'estimated' ? 'Estimated' : 'Weighed') + (wt && wt.at ? ' ' + fmtTime(wt.at) : '')) + ' · ' + esc(cap(sp)) + '</span>' : '<b>No weight</b><button type="button" class="an-btn plain sm" data-emw>Add weight</button>') + '</div>' +
      '<div class="an-em-code"><span class="k">Code status</span>' + (CODE_LABEL[code] ? resusPill(code) + '<span class="s">' + (fromFlow ? 'From Flow' : 'On this record') + '</span>' : '<b>Not recorded</b>') + '</div></div>';
    if (r.status === 'planned') h += '<p class="an-em-note strong">Calculated ahead for this patient. Give opens once anesthesia has started.</p>';
    else if (r.status !== 'active') h += '<p class="an-em-note strong">Anesthesia has ended, so drugs can’t be given on this record.</p>';
    if (dnr) h += '<div class="an-banner warn" role="note"><span><b>Do not resuscitate.</b> The CPR drugs are shown for reference only. Don’t give them without the doctor.</span></div>';
    if (sp === 'other') h += '<div class="an-banner info"><span>Yakuri has dog and cat doses only. Strengths are shown; enter any dose yourself.</span></div>';
    if (db === 'loading' || db === 'idle') h += DRUGDB.slow ? '<p class="an-em-note strong" role="status">Yakuri is taking longer than usual. Strengths are listed below; doses appear here as soon as it answers.</p>' : '<p class="an-em-note" role="status">Loading Yakuri…</p>';   /* PVX-N458 */
    else if (db === 'fail') h += '<div class="an-banner warn"><span>Yakuri didn’t load, so no doses are shown. Strengths are still listed.</span></div>';
    else h += '<p class="an-em-note">Reference doses from Yakuri, for this weight. No dose in Yakuri has clinical approval yet, and doses on hold aren’t shown. Check the dose and the vial before you give it.</p>';
    EMER.forEach(function (G) {
      h += '<section class="an-em-g' + (G.cpr && dnr ? ' dnr' : '') + '"><h3>' + esc(G.g) + (G.cpr && dnr ? '<span class="an-em-dnr">DNR</span>' : '') + '</h3><ul class="an-em-list">';
      G.items.forEach(function (it) {
        var name = it[0], st = STOCK[name], rec = r.drugs.filter(function (d) { return d.kind === 'drug' && d.name.toLowerCase() === name.toLowerCase(); })[0];
        var pick = rec && rec.conc ? [rec.conc, conc(rec.conc) + ' · on this record'] : stockPick(name), cc = st && st.u === 'U' ? null : pick ? pick[0] : null;
        var rg = db === 'ok' && sp !== 'other' ? regimen(name, it[1], sp) : null, lg = lastGiven(r, name);
        var row = '<li class="an-em-row" data-em="' + esc(name) + '"><div class="nm"><b>' + (window.PvxYakuri && PvxYakuri.ready() ? PvxYakuri.link(name, esc(name)) : esc(name)) + '</b><span>' +
          (rg ? esc(sig(rg.lo) + (rg.hi !== rg.lo ? '–' + sig(rg.hi) : '') + ' ' + rg.u + '/kg' + (rg.route ? ' ' + rg.route : '') + (rg.freq ? ' · ' + rg.freq : '')) : db === 'ok' && sp !== 'other' ? 'No ' + esc(sp) + ' dose in Yakuri' : '') + '</span>' +
          (lg ? '<span class="lg">Last given ' + esc(fmtTime(lg.at)) + ' · ' + esc(amt(lg.mg)) + ' (' + Math.max(0, Math.round((now() - lg.at) / 60000)) + ' min ago)</span>' : '') + '</div>';
        /* strength: one, or a choice */
        row += '<div class="st">' + (st && st.pick && !(rec && rec.conc) ? '<div class="an-chips sm" role="group" aria-label="' + esc(name) + ' strength">' + st.s.map(function (x) { return '<button type="button" class="an-chip" data-emst="' + esc(name) + '" data-v="' + x[0] + '" aria-pressed="' + (!!pick && pick[0] === x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>' : '<span class="stk">' + esc(pick ? pick[1] : st ? st.s[0][1] : '') + '</span>') + '</div>';
        var ends = rg ? (rg.hi !== rg.lo ? [rg.lo, rg.hi] : [rg.lo]) : [];
        row += '<div class="amt">';
        if (!rg) row += '<button type="button" class="an-btn sm" data-emgive="' + esc(name) + '"' + (ro || (st && st.pick && !pick) ? ' disabled' : '') + '>Give…</button>';
        else if (!kg) row += '<span class="nw">Needs a weight</span>';
        else ends.forEach(function (e, i) {
          var a = emerAmount(name, e, rg.u, kg, cc), need = st && st.pick && !pick;
          row += '<button type="button" class="an-em-give" data-emgive="' + esc(name) + '" data-dose="' + a.preset.dose + '" data-unit="' + a.preset.unit + '"' + (ro || need ? ' disabled' : '') + ' aria-label="Give ' + esc(name) + ' ' + esc(a.big) + (a.small ? ', ' + esc(a.small) : '') + (ends.length > 1 ? (i ? ', high end' : ', low end') : '') + '">' +
            '<b class="an-tnum">' + esc(a.big) + '</b><span class="an-tnum">' + (need ? 'Choose the strength' : esc(a.small || '')) + '</span>' + (ends.length > 1 ? '<i>' + (i ? 'High' : 'Low') + '</i>' : '') + '</button>';
        });
        row += '</div></li>';
        h += row;
      });
      h += '</ul></section>';
    });
    return h;
  }
  function emergencySheet(r) {
    openSheet({ title: 'Emergency drugs', primary: null, focus: '[data-x]', body: '<div class="an-em" id="anEm">' + emerBody(r) + '</div>',
      init: function (w) {
        var sh = $('.an-sheet', w); if (sh) sh.classList.add('an-emsheet');
        var xb = $('[data-x]', w); if (xb) asClose(xb);
        var paint = function () { var box = $('#anEm', w); if (!box) return; var f = document.activeElement && document.activeElement.getAttribute && (document.activeElement.getAttribute('data-emst') ? '[data-emst="' + document.activeElement.getAttribute('data-emst') + '"][data-v="' + document.activeElement.getAttribute('data-v') + '"]' : null); box.innerHTML = emerBody(recOf(r.id) || r); bind(); if (f) { var el = $(f, box); if (el) el.focus(); } };
        var bind = function () {
          $$('[data-emst]', w).forEach(function (c) { c.onclick = function () { lsSet('emStock:' + c.getAttribute('data-emst'), +c.getAttribute('data-v')); paint(); }; });
          var wb = $('[data-emw]', w); if (wb) wb.onclick = function () { weightSheet(recOf(r.id) || r); };
          $$('[data-emgive]', w).forEach(function (b) {
            b.onclick = function () {
              var name = b.getAttribute('data-emgive'), pk = stockPick(name), st = STOCK[name];
              var ps = { name: name, conc: st && st.u === 'U' ? null : pk ? pk[0] : undefined, dose: b.hasAttribute('data-dose') ? b.getAttribute('data-dose') : null, unit: b.getAttribute('data-unit') || 'mg/kg' };
              needConfirm(recOf(r.id) || r, function (r2) { doseSheet(r2, ps); });
            };
          });
        };
        bind();
        if (DRUGDB.st !== 'ok') loadDrugDB(paint);
      } });
  }
  /* Give drug, filled in from the emergency sheet: the drug (the one on the record, or added at Pravix's strength), the unit and the dose */
  function presetDose(w, r, ps, upd) {
    var nm = ps.name.toLowerCase(), onRec = r.drugs.filter(function (d) { return d.kind === 'drug' && d.name.toLowerCase() === nm; })[0];
    var li = -1; LIB.forEach(function (d, i) { if (li < 0 && d.name.toLowerCase() === nm) li = i; });
    var v = onRec ? 'rec:' + onRec.id : li > -1 ? 'lib:' + li : '';
    var chip = v && $('[data-pick="' + v + '"]', w), sel = $('[name=drug]', w);
    if (chip) chip.click();
    else if (v && sel) { var ds = $('[data-dsel]', w); if (ds) ds.hidden = false; $$('[data-pick]', w).forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-pick') === 'other')); }); sel.value = v; sel.onchange(); }
    if (!onRec && ps.conc !== undefined) { var ci = $('[name=conc]', w); if (ci) ci.value = ps.conc === null ? '' : ps.conc; }
    var uc = $('[data-chips=unit] [data-v="' + ps.unit + '"]', w); if (uc && uc.getAttribute('aria-pressed') !== 'true') uc.click();
    if (ps.dose !== null && ps.dose !== undefined) $('[name=dose]', w).value = ps.dose;
    upd();
    var ok = $('[data-ok]', w); if (ok && ps.dose !== null && ps.dose !== undefined) setTimeout(function () { try { ok.focus(); } catch (e) { } }, 0); else { var dz = $('[name=dose]', w); if (dz) setTimeout(function () { dz.focus(); }, 0); }
  }

  function infusionSheet(r) {
    openSheet({
      title: 'Start infusion', primary: 'Start', focus: recentDrugs(r, ['drug', 'fluid']).length ? '[data-pick]' : '[name=drug]',
      body: drugFields(r, ['drug', 'fluid']) +
        '<div class="an-f"><label for="iR">Rate</label><input class="an-in an-tnum" id="iR" name="rate" inputmode="decimal" autocomplete="off"></div>' +
        '<div class="an-f"><span class="lab">Unit</span>' + chips('unit', A.RATE_UNITS.map(function (u) { return [u, u]; }), 'mcg/kg/min') + '</div><div data-calc></div>' + timeField(now(), 'Started at'),
      init: function (w) {
        bindTime(w);
        var upd = function () {
          var d = curDrug(r, w), unit = val(w, 'unit'), rt = val(w, 'rate'), wt = A.weightAt(r, now()), box = $('[data-calc]', w); box.innerHTML = '';
          if (d && d.kind === 'fluid' && !/^mL/.test(unit)) { $$('[data-chips=unit] .an-chip', w).forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-v') === 'mL/kg/h'); }); $('[name=unit]', w).value = unit = 'mL/kg/h'; }
          if (!d || rt === '') return;
          var p = A.rate({ rate: rt, unit: unit, weightKg: wt, conc: d.conc });
          if (!p.ok && p.error === 'needs-weight') { box.innerHTML = '<div class="an-calc warn"><b>' + icon('scale', { slash: true, scale: 's' }) + 'Needs a weight</b><span>Per-kg infusions can’t start without a weight. Add one, or set the rate in mL/h.</span></div>'; return; }
          if (!p.ok) return;
          box.innerHTML = '<div class="an-calc" aria-live="polite"><b>Pump ' + (p.mLPerH !== null ? sig(p.mLPerH) + ' mL/h' : '—') + '</b><span>' + (p.mgPerH !== null ? amt(p.mgPerH) + ' per hour' : '') + (A.perKg(unit) ? ' · at ' + sig(wt) + ' kg' : '') + (d.conc ? ' · ' + conc(d.conc) : (d.kind === 'fluid' ? '' : ' · add the concentration to get mL/h')) + '</span></div>';
        };
        bindDrug(w, r, upd); bindChips(w, upd); $('[name=rate]', w).oninput = upd; $('[name=conc]', w).oninput = upd;
      },
      submit: function (w) {
        var pk = pickDrug(r, w, val(w, 'unit').indexOf('mL') === 0 ? 'fluid' : 'drug'), t1 = readTime(w, r);
        var op = { type: 'infusion', drugId: pk.drug.id, rate: val(w, 'rate'), unit: val(w, 'unit'), at: t1, eid: A.uid('i') };
        var trial = pk.add ? A.apply(recOf(r.id), pk.add, { by: S.me, at: now() }) : recOf(r.id);
        try { A.apply(trial, op, { by: S.me, at: now() }); } catch (e) { e.field = e.code === 'rate' ? 'rate' : null; throw e; }
        if (pk.add) change(r.id, pk.add, { quiet: true });
        change(r.id, op);
      }
    });
  }

  function infusionDetail(r, iid) {
    var inf = r.infusions.filter(function (i) { return i.id === iid; })[0]; if (!inf) return;
    var d = A.drug(r, inf.drugId) || {}, t = now(), p = A.pumpNow(r, inf, t), running = !inf.end && !inf.void, a = A.infused(r, inf, inf.end || t);
    var hist = A.segments(inf, inf.end || t).map(function (s) { return '<li><time>' + fmtTime(s.from) + '</time><span>' + sig(s.rate) + ' ' + esc(inf.unit) + '</span></li>'; }).join('');
    var signed = r.status === 'signed';
    openSheet({
      title: d.name + ' infusion', primary: running && !signed ? 'Change rate' : null, quiet: true, focus: running && !signed ? '[name=rate]' : '[data-x]',
      body: '<dl class="an-dl"><dt>Ordered</dt><dd>' + sig(A.rateAt(inf, Math.min(t, inf.end ? inf.end - 1 : t))) + ' ' + esc(inf.unit) + '</dd>' + (running && p && p.ok ? '<dt>Pump now</dt><dd>' + (p.mLPerH !== null ? sig(p.mLPerH) + ' mL/h' : '—') + '</dd>' : '') +
        '<dt>Started</dt><dd>' + fmtTime(inf.start) + ' · ' + esc(inf.by) + '</dd>' + (inf.end ? '<dt>Stopped</dt><dd>' + fmtTime(inf.end) + '</dd>' : '') +
        '<dt>Given so far</dt><dd>' + (d.kind === 'fluid' ? sig(a.mL) + ' mL' : amt(a.mg) + (a.mL ? ' · ' + sig(a.mL) + ' mL' : '')) + '</dd>' + (inf.void ? '<dt>Struck through</dt><dd>' + esc(inf.void.reason) + ' · ' + esc(inf.void.by) + '</dd>' : '') + '</dl>' +
        '<ul class="an-hist" style="border:1px solid var(--an-line);border-radius:var(--an-r-m)">' + hist + '</ul>' +
        (running && !signed ? '<div class="an-f"><label for="iNr">New rate</label><div class="an-unit"><input class="an-in an-tnum" id="iNr" name="rate" inputmode="decimal" autocomplete="off"><span class="u">' + esc(inf.unit) + '</span></div><span class="hint" data-pump></span></div>' + timeField(t) +
          '<div style="display:flex;gap:.75rem;flex-wrap:wrap"><button type="button" class="an-btn" data-stop>' + icon('stop') + 'Stop at this time</button></div>' : '') +
        (!inf.void && !signed ? '<button type="button" class="an-btn danger" data-void style="align-self:flex-start">Strike through…</button>' : ''),
      init: function (w) {
        bindTime(w);
        var rt = $('[name=rate]', w); if (rt) rt.oninput = function () { var q = A.rate({ rate: rt.value, unit: inf.unit, weightKg: A.weightAt(r, now()), conc: d.conc }); $('[data-pump]', w).textContent = q.ok && q.mLPerH !== null ? 'Pump ' + sig(q.mLPerH) + ' mL/h' : ''; };
        var st = $('[data-stop]', w); if (st) st.onclick = function () { try { change(r.id, { type: 'stop', infusionId: inf.id, at: readTime(w, r) }); closeSheet(); } catch (e) { $('[data-err]', w).textContent = e.message; } };
        var vd = $('[data-void]', w); if (vd) vd.onclick = function () { voidSheet(r, 'infusion', inf.id, d.name + ' infusion'); };
      },
      submit: function (w) { change(r.id, { type: 'rate', infusionId: inf.id, rate: val(w, 'rate'), at: readTime(w, r), eid: A.uid('c') }); }
    });
  }

  function gasSheet(r, agent) {
    var t = now(), a0 = agent || (r.gases.length ? r.gases[r.gases.length - 1].agent : 'iso');
    if (r.status === 'signed') return;
    openSheet({
      title: 'Gas', primary: 'Set', quiet: true,
      body: '<div class="an-f"><span class="lab">Agent</span>' + chips('agent', [['iso', 'Isoflurane'], ['sevo', 'Sevoflurane'], ['o2', 'Oxygen']], a0) + '</div>' +
        '<div class="an-f"><label for="gV">Setting</label><div class="an-unit"><button type="button" class="an-btn icon" data-step="-1" aria-label="Decrease">−</button><input class="an-in an-tnum" id="gV" name="value" inputmode="decimal" autocomplete="off" style="text-align:center"><button type="button" class="an-btn icon" data-step="1" aria-label="Increase">+</button><span class="u" data-gu></span></div><span class="hint" data-gnow></span></div>' + timeField(t),
      init: function (w) {
        bindTime(w);
        var sync = function () { var ag = val(w, 'agent'), cur = A.gasAt(r, ag, now()); $('[data-step="-1"]', w).setAttribute('aria-label', 'Decrease ' + AGENT[ag].name.toLowerCase()); $('[data-step="1"]', w).setAttribute('aria-label', 'Increase ' + AGENT[ag].name.toLowerCase()); $('[data-gu]', w).textContent = AGENT[ag].unit; $('[data-gnow]', w).textContent = (cur === null ? 'Not set yet.' : 'Now ' + sig(cur) + ' ' + AGENT[ag].unit + '.') + ' Up to ' + sig(A.GASLIM[ag][1]) + ' ' + AGENT[ag].unit + '; set 0 to turn it off.'; $('[name=value]', w).value = cur === null ? '' : cur; ends(); };
        /* PVX-N456 · HIG Steppers: − and + stay within what the record accepts (0 to the agent's top), and say so by being unavailable at the ends */
        var ends = function () { var ag = val(w, 'agent'), lim = A.GASLIM[ag], v = num($('[name=value]', w).value);
          $('[data-step="-1"]', w).disabled = v !== null && v <= lim[0]; $('[data-step="1"]', w).disabled = v !== null && v >= lim[1]; };
        $('[name=value]', w).addEventListener('input', function () { ends(); });
        bindChips(w, sync); sync();
        $$('[data-step]', w).forEach(function (b) { b.onclick = function () { var ag = val(w, 'agent'), v = num($('[name=value]', w).value) || 0; v = Math.min(A.GASLIM[ag][1], Math.max(A.GASLIM[ag][0], Math.round((v + (+b.getAttribute('data-step')) * AGENT[ag].step) * 100) / 100)); $('[name=value]', w).value = v; ends(); if (b.disabled) $('[name=value]', w).focus(); }; });   /* PVX-N456 */
      },
      submit: function (w) { try { change(r.id, { type: 'gas', agent: val(w, 'agent'), value: val(w, 'value'), at: readTime(w, r), eid: A.uid('g') }); } catch (e) { e.field = 'value'; throw e; } }
    });
  }

  function eventSheet(r) {
    var opts = Object.keys(A.EVENTS).filter(function (k) { return k !== 'anesthesia_start' && k !== 'anesthesia_end'; }).map(function (k) { return [k, A.EVENTS[k]]; });
    openSheet({
      title: 'Event', primary: 'Add', quiet: true,
      ready: function (w) { var k = val(w, 'kind'); return !!k && (k !== 'note' || !!val(w, 'note').trim()); },
      body: (!(A.timeoutStatus(r) || {}).complete && r.status !== 'signed' ? '<div class="an-tline an-towarn"><span>Time-out ' + (A.timeoutStatus(r) ? 'not complete' : 'not done yet') + ' — do it before incision.</span><button type="button" class="an-btn plain sm" data-dotimeout>Start time-out</button></div>' : '') + '<div class="an-f"><span class="lab">What happened</span>' + chips('kind', opts, '') + '</div><div class="an-f"><label for="eN">Note</label><textarea class="an-ta" id="eN" name="note" maxlength="300"></textarea></div>' + timeField(now()),
      focus: '.an-chip', init: function (w) { bindTime(w); bindChips(w); var dt = $('[data-dotimeout]', w); if (dt) dt.onclick = function () { leaveTo(w, function () { timeoutSheet(r); }, 'Discard and start time-out'); }; },
      submit: function (w) { if (!val(w, 'kind')) bad('Choose what happened.'); if (val(w, 'kind') === 'note' && !val(w, 'note').trim()) bad('Write the note.', 'note'); change(r.id, { type: 'event', kind: val(w, 'kind'), note: val(w, 'note'), at: readTime(w, r), eid: A.uid('e') }); }
    });
  }

  function entrySheet(r, list, id, anchor) {
    if (!lsGet('tip:value')) { lsSet('tip:value', 1); var th = $('#anTipsOk[data-tip=value]'); if (th && th.closest('.an-hint')) th.closest('.an-hint').remove(); }   /* n196: they found it - the chart-value tip retires */
    var L = { dose: r.doses, vitals: r.vitals, event: r.events, gas: r.gases, output: r.outputs || [], vent: r.vents || [] }[list] || [], x = L.filter(function (e) { return e.id === id; })[0]; if (!x) return;
    var rows = [], title = '';
    if (list === 'dose') { var d = A.drug(r, x.drugId) || {}; title = d.name; rows = [['Dose', amt(x.mg) + (x.mL !== null ? ' · ' + sig(x.mL) + ' mL' : '')], ['Ordered as', x.noWeight ? 'Typed in mg — no weight on file' : sig(x.dose) + ' ' + x.unit + (x.weightKg ? ' at ' + sig(x.weightKg) + ' kg' : '')], ['Route', x.route || '—']]; }
    if (list === 'vitals') { title = 'Vitals'; rows = VF.concat(VF2).filter(function (m) { return x[m[0]] !== undefined; }).map(function (m) { return [m[1], sig(x[m[0]]) + ' ' + m[2] + (m[0] === 'map' && x.mapCalc ? ' (worked out from SAP and DAP)' : '')]; }); }
    if (list === 'event') { title = A.EVENTS[x.kind]; if (x.note) rows.push(['Note', x.note]); }
    if (list === 'vitals' && x.ecg) rows.push(['ECG', A.ECG[x.ecg]]);
    if (list === 'vent') { title = 'Ventilation'; rows = [['Mode', A.VENT[x.mode]]].concat(ventBits(x).map(function (b) { return [b[0], b[1]]; })); }
    if (list === 'output') { title = A.OUTPUTS[x.kind]; rows = [['Volume', sig(x.mL) + ' mL']]; if (x.note) rows.push(['Note', x.note]); }
    if (list === 'gas') { title = AGENT[x.agent].name; rows = [['Setting', sig(x.value) + ' ' + AGENT[x.agent].unit]]; }
    rows.push(['Time', fmtTime(x.at)]); rows.push(['Charted by', x.by || '—']);
    if (x.void) rows.push(['Struck through', x.void.reason + ' · ' + x.void.by + ', ' + fmtTime(x.void.at)]);
    var canVoid = !x.void && r.status !== 'signed' && !(list === 'event' && /anesthesia_(start|end)/.test(x.kind));
    openSheet({
      title: title, primary: null, focus: '[data-x]', anchor: anchor,
      body: '<dl class="an-dl">' + rows.map(function (p) { return '<dt>' + esc(p[0]) + '</dt><dd>' + esc(p[1]) + '</dd>'; }).join('') + '</dl>' + (canVoid ? '<button type="button" class="an-btn danger" data-void style="align-self:flex-start">Strike through…</button>' : ''),
      init: function (w) { var b = $('[data-void]', w); if (b) b.onclick = function () { voidSheet(r, list, id, title); }; }
    });
    var xb = $('#anSheet [data-x]'); if (xb) asClose(xb);
  }
  /* n204: phones keep four tools on the bar; More holds the rest (the hidden buttons do the work, so nothing is duplicated) */
  /* PVX-N448 · HIG Pop-up and Pull-down buttons: a menu button says whether its menu is open (expanded / collapsed) */
  function menuOpen(btn, o) {
    var prev = o.onClose;
    o.onClose = function () { btn.setAttribute('aria-expanded', 'false'); if (prev) prev(); };
    var m = PvxCtx.open(o); btn.setAttribute('aria-expanded', m ? 'true' : 'false'); return m;
  }
  function moreMenu(btn) {
    if (!window.PvxCtx) return;
    function it(sel, label) { var b = $(sel); return b ? { label: label, disabled: !!b.disabled, act: function () { b.click(); } } : null; }   /* n207: dimmed, not hidden */
    menuOpen(btn, { anchor: btn, label: 'More charting tools', items: [
      it('.an-tools [data-act=infusion]', 'Infusion…'), it('.an-tools [data-act=gas]', 'Gas…'), it('.an-tools [data-act=output]', 'Output…'), it('.an-tools [data-act=airway]', 'Airway…'),
      { sep: 1 },
      { label: 'Minutes per column', sub: [5, 10, 15].map(function (m) { return { label: m + ' min', checked: S.colMin === m, act: function () { var z = $('.an-tools [data-zoom="' + m + '"]'); if (z) z.click(); } }; }) },
      it('#anInsp', (inspectorOpen() ? 'Hide' : 'Show') + ' totals and history')] });   /* PVX-N447 · HIG Menus: a toggled item says what it will do */
  }
  function voidSheet(r, list, id, what) {
    openSheet({
      title: 'Strike through', primary: 'Strike through', danger: true,
      body: '<p style="margin:0">' + esc(what) + ' stays on the record, struck through, with your name and reason. It no longer counts in the totals. A strike-through can’t be undone.</p><div class="an-f"><label for="vR">Reason</label><input class="an-in" id="vR" name="reason" maxlength="200" autocomplete="off" placeholder="For example, charted on the wrong case" list="anVoidWhy">' + dlist('anVoidWhy', VOIDWHY) + '</div>',
      submit: function (w) { try { change(r.id, { type: 'void', list: list, id: id, reason: val(w, 'reason') }); } catch (e) { e.field = 'reason'; throw e; } }
    });
  }
  function timeSheet(r, title, primary, fn, note) {
    openSheet({ title: title, primary: primary, body: (note ? '<p style="margin:0;color:var(--an-ink-3)">' + esc(note) + '</p>' : '') + timeField(now()), init: bindTime, submit: function (w) { fn(readTime(w, r)); } });
  }

  /* ---------------- n180: Recovery ---------------- */
  var RCHECK_MIN = 15, PAIN = [['0', '0 · None'], ['1', '1 · Mild'], ['2', '2 · Moderate'], ['3', '3 · Moderate to severe'], ['4', '4 · Severe']];
  function rMarkAt(r, k) {   /* a milestone; an Extubation event charted during anesthesia counts as the extubation */
    var m = r.recovery && r.recovery.marks[k]; if (m) return m.at;
    if (k === 'extubation') { var e = r.events.filter(function (x) { return x.kind === 'extubation' && !x.void; })[0]; if (e) return e.at; }
    return null;
  }
  function rChecks(r) { return r.recovery ? r.recovery.checks.filter(function (c) { return !c.void; }).sort(function (a, b) { return a.at - b.at; }) : []; }

  /* n183: SF Symbols shapes for Recovery (24-pt grid, rounded caps and joins, regular weight 1.75) */
  var SFR = {
    circle: '<circle cx="12" cy="12" r="9.1" class="ring"/>',
    done: '<circle cx="12" cy="12" r="10" class="disc"/><path class="tick" pathLength="1" d="M7.4 12.4l3.1 3.1 6.1-6.7"/>',
    warn: '<circle cx="12" cy="12" r="9.1" class="ring"/><path d="M12 7.4v5.6"/><circle cx="12" cy="16.4" r="1.15" class="dot"/>',
    thermo: '<path d="M10 4.9a2 2 0 0 1 4 0v8.4a4.1 4.1 0 1 1-4 0z"/><path d="M12 9.6v6.1"/><circle cx="12" cy="16.9" r="1.6" class="dot"/>',
    upright: '<path d="M7.5 16.5l9-9M9.6 7.5h6.9v6.9"/>', downright: '<path d="M7.5 7.5l9 9M16.5 9.6v6.9H9.6"/>',
    up: '<path d="M12 18.5v-13M7 10.5l5-5 5 5"/>', down: '<path d="M12 5.5v13M7 13.5l5 5 5-5"/>',
    clock: '<circle cx="12" cy="12" r="8.6" class="ring"/><path d="M12 7.6V12l3 1.9"/>'
  };
  function sfr(n, cls) { return '<svg class="an-sf' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (SFR[n] || '') + '</svg>'; }
  /* n181: the temperature trend from the last (up to 4) recovery temperatures: °F per hour, and when it reaches TEMP_OK at this rate */
  var TEMP_OK = 100;
  function rTemp(r, t) {
    var pts = rChecks(r).filter(function (c) { return c.temp !== undefined; }).slice(-4);
    if (pts.length < 2) return pts.length ? { last: pts[0].temp, at: pts[0].at, n: 1 } : null;
    var x0 = pts[0].at, n = pts.length, sx = 0, sy = 0, sxx = 0, sxy = 0;
    pts.forEach(function (c) { var x = (c.at - x0) / 3600000; sx += x; sy += c.temp; sxx += x * x; sxy += x * c.temp; });
    var den = n * sxx - sx * sx, last = pts[n - 1];
    if (den <= 0 || (last.at - x0) < 5 * MIN) return { last: last.temp, at: last.at, n: n };
    var slope = (n * sxy - sx * sy) / den, out = { last: last.temp, at: last.at, n: n, slope: slope };
    if (slope > 0.05 && last.temp < TEMP_OK) { var h = (TEMP_OK - last.temp) / slope; if (h <= 8) out.eta = last.at + h * 3600000; else out.slow = true; }
    return out;
  }
  /* n181: what still stands between this patient and leaving recovery — listed, never decided */
  function rReady(r, t) {
    if (!A.inRecovery(r)) return null;
    var miss = [], cs = rChecks(r), lc = cs[cs.length - 1], tt = rTemp(r, t), due = rDue(r, t);
    Object.keys(A.RMARKS).forEach(function (k) { if (!rMarkAt(r, k)) miss.push(A.RMARKS[k] + ' not recorded'); });
    if (!cs.length) miss.push('No recovery check yet'); else if (due) miss.push('Check overdue (' + due + ' min)');
    if (tt && tt.slope !== undefined && tt.slope < -0.05) miss.push('Temperature falling');
    if (lc && lc.pain !== undefined && lc.pain >= 3) miss.push('Pain ' + lc.pain + '/4 at the last check');
    if (lc && (lc.mentation === 'dysphoric' || lc.mentation === 'obtunded')) miss.push(A.MENTATION[lc.mentation] + ' at the last check');
    return miss;
  }
  function rReadyHTML(r, t) {
    var m = rReady(r, t); if (!m) return '';
    if (!m.length) return '<div class="an-rready ok" role="status"><span class="ic" aria-hidden="true">' + sfr('done') + '</span><b>Ready to leave recovery</b></div>';
    return '<div class="an-rready wait" role="status"><b><span class="ic" aria-hidden="true">' + sfr('warn') + '</span>Not ready yet</b><ul>' + m.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
  }
  function rTempHTML(r, t) {
    var tt = rTemp(r, t); if (!tt || tt.slope === undefined) return '';
    var rate = (tt.slope >= 0 ? '+' : '−') + sig(Math.abs(Math.round(tt.slope * 10) / 10)) + ' °F/h', txt, cls = '';
    if (tt.slope < -0.05) { txt = 'Temperature falling · ' + rate; cls = ' dn'; }
    else if (tt.last >= TEMP_OK) txt = 'Temperature ' + sig(tt.last) + ' °F · ' + rate;
    else if (tt.eta) txt = 'Rising ' + rate + ' · about ' + TEMP_OK + ' °F by ' + fmtTime(tt.eta);
    else if (tt.slow) { txt = 'Rising slowly · ' + rate; cls = ' dn'; }
    else txt = 'Temperature steady · ' + rate;
    return '<p class="an-rtemp' + cls + '" role="status" aria-label="Temperature forecast: ' + esc(txt) + '">' + sfr('thermo', 'th') + '<span class="tx">' + (tt.slope < -0.05 ? sfr('downright', 'tr') : tt.slope > 0.05 ? sfr('upright', 'tr') : '') + esc(txt) + '</span></p>';
  }
  function rDue(r, t) { if (!A.inRecovery(r)) return null; var c = rChecks(r), last = c.length ? c[c.length - 1].at : r.recovery.start, m = Math.floor((t - last) / MIN); return m >= RCHECK_MIN ? m : null; }
  function recoveryHTML(r, t) {
    var rc = r.recovery; if (!rc) return '';
    var open = A.inRecovery(r), due = rDue(r, t), cs = rChecks(r);
    var marks = Object.keys(A.RMARKS).map(function (k) {
      var at = rMarkAt(r, k);
      return '<button type="button" class="an-rmk' + (at ? ' done' : '') + '" data-rmk="' + k + '"' + (open ? '' : ' disabled') + ' aria-label="' + esc(A.RMARKS[k]) + (at ? ' at ' + fmtTime(at) + (open ? '. Change the time' : '') : open ? '. Record it now' : ', not recorded') + '">' +
        '<span class="ic" aria-hidden="true">' + (at ? sfr('done', S.fresh === k ? 'bounce fresh' : '') : sfr('circle')) + '</span><b>' + esc(A.RMARKS[k]) + '</b><span class="tm">' + (at ? esc(fmtTime(at)) : open ? 'Not yet' : '—') + '</span></button>';
    }).join('');
    var rows = cs.slice(-4).reverse().map(function (c, i, arr) {
      var prev = cs[cs.indexOf(c) - 1], tr = '';
      if (c.temp !== undefined && prev && prev.temp !== undefined) tr = c.temp > prev.temp ? ' <i class="up" role="img" aria-label="rising">' + sfr('up') + '</i>' : c.temp < prev.temp ? ' <i class="dn" role="img" aria-label="falling">' + sfr('down') + '</i>' : '';
      var bits = [];
      if (c.temp !== undefined) bits.push('<b>' + sig(c.temp) + ' °F' + tr + '</b>');
      if (c.hr !== undefined) bits.push('HR ' + sig(c.hr)); if (c.rr !== undefined) bits.push('RR ' + sig(c.rr)); if (c.spo2 !== undefined) bits.push('SpO₂ ' + sig(c.spo2) + '%');
      if (c.pain !== undefined) bits.push('Pain ' + c.pain + '/4'); if (c.mentation) bits.push(esc(A.MENTATION[c.mentation]));
      return '<li><button type="button" class="an-rck" data-rck="' + c.id + '"><span class="tm">' + esc(fmtTime(c.at)) + '</span><span class="vals">' + bits.join(' · ') + '</span></button></li>';
    }).join('');
    return '<section class="an-rec' + (open ? ' open' : ' done') + '" aria-labelledby="anRecH">' +
      '<div class="an-rech"><div><h2 id="anRecH">Recovery</h2><p>' + (open ? 'Since ' + esc(fmtTime(rc.start)) + ' · ' + dur(t - rc.start) : esc(fmtTime(rc.start)) + '–' + esc(fmtTime(rc.end)) + ' · to ' + esc(A.RDEST[rc.dest] || rc.dest)) + '</p></div>' +
      (due ? dueSay('rd:' + r.id + ':' + (cs.length ? cs[cs.length - 1].at : rc.start), 'Recovery check due') + '<span class="an-pill warn due">' + sfr('clock', 'pc') + 'Check due · ' + due + ' min</span>' : '') + '</div>' +   /* PVX-N459 */
      rReadyHTML(r, t) +
      '<div class="an-rmarks" role="group" aria-label="Recovery milestones">' + marks + '</div>' +
      (open ? '<button type="button" class="an-btn an-dc an-rcheckb" id="anRCheck">' + icon('heart') + 'Recovery check</button>' : '') +
      rTempHTML(r, t) + (rows ? '<ul class="an-rchecks" aria-label="Recovery checks">' + rows + '</ul>' + (cs.length > 4 ? '<p class="an-rmore">' + (cs.length - 4) + ' earlier ' + (cs.length - 4 === 1 ? 'check' : 'checks') + ' in History</p>' : '') : open ? '<p class="an-rnone">No checks yet. The first is due ' + (due ? 'now' : 'in ' + Math.max(1, RCHECK_MIN - Math.floor((t - rc.start) / MIN)) + ' min') + '.</p>' : '') +
      '</section>';
  }
  function rMark(r, k, anchor) {
    var at = rMarkAt(r, k), own = r.recovery && r.recovery.marks[k];
    if (!at) { change(r.id, { type: 'rmark', kind: k, at: now(), eid: k }); return; }
    openSheet({ title: A.RMARKS[k], primary: 'Save', quiet: true, anchor: anchor,
      body: timeField(at, 'Time', true) + (own ? '<button type="button" class="an-btn plain destr" data-rclear style="align-self:flex-start">Clear ' + esc(A.RMARKS[k].toLowerCase()) + '</button>' : '<p class="hint" style="margin:0">From the Extubation event on the chart.</p>'),
      init: function (w) { bindTime(w); var c = $('[data-rclear]', w); if (c) c.onclick = function () { try { change(r.id, { type: 'rmark', kind: k, at: null }, { noUndo: true }); closeSheet(); } catch (e) { toast(e.message, { error: true }); } }; },
      submit: function (w) { change(r.id, { type: 'rmark', kind: k, at: readTime(w, r), eid: k }, { noUndo: true }); } });
  }
  function rCheckSheet(r) {
    var cs = rChecks(r), last = cs[cs.length - 1];
    var fld = function (n, l, u, ph) { return '<div class="an-f"><label for="rc_' + n + '">' + l + '</label><div class="an-unit"><input class="an-in an-tnum" id="rc_' + n + '" name="' + n + '" inputmode="decimal" autocomplete="off"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '><span class="u">' + u + '</span></div><em class="err" data-ferr="' + n + '"></em></div>'; };
    openSheet({ title: 'Recovery check', primary: 'Save',
      body: (last ? '<p class="hint" style="margin:0">Last check ' + esc(fmtTime(last.at)) + (last.temp !== undefined ? ' · ' + sig(last.temp) + ' °F' : '') + '</p>' : '') +
        '<div class="an-two">' + fld('temp', 'Temperature', '°F') + fld('hr', 'Heart rate', 'bpm') + '</div><div class="an-two">' + fld('rr', 'Respiratory rate', 'br/min') + fld('spo2', 'SpO₂', '%', 'If measured') + '</div>' +
        '<div class="an-f"><span class="lab" id="rcPl">Pain score</span>' + chips('pain', PAIN, '') + '<span class="hint">0–4, as on the acute pain scale.</span></div>' +
        '<div class="an-f"><span class="lab">Mentation</span>' + chips('mentation', Object.keys(A.MENTATION).map(function (k) { return [k, A.MENTATION[k]]; }), '') + '</div>' +
        '<div class="an-f"><label for="rc_note">Note</label><input class="an-in" id="rc_note" name="note" maxlength="300" autocomplete="off" placeholder="Optional"></div>' + timeField(now()),
      focus: '#rc_temp',
      init: function (w) { bindTime(w); bindChips(w); },
      submit: function (w) {
        var v = { temp: val(w, 'temp'), hr: val(w, 'hr'), rr: val(w, 'rr'), spo2: val(w, 'spo2'), pain: val(w, 'pain'), mentation: val(w, 'mentation'), note: val(w, 'note') };
        try { change(r.id, { type: 'rcheck', values: v, at: readTime(w, r) }); }
        catch (e) {
          if (e.code === 'rcheck' && e.errors) { var k0 = Object.keys(e.errors)[0]; $$('[data-ferr]', w).forEach(function (x) { x.textContent = e.errors[x.getAttribute('data-ferr')] ? 'Enter ' + e.errors[x.getAttribute('data-ferr')] : ''; }); e.field = k0; }
          else if (e.code === 'empty') e.field = 'temp';
          throw e;
        }
      } });
  }
  function rCheckDetail(r, id, anchor) {
    var c = (r.recovery ? r.recovery.checks : []).filter(function (x) { return x.id === id; })[0]; if (!c) return;
    var rows = [['Time', fmtTime(c.at)], ['By', c.by]];
    if (c.temp !== undefined) rows.push(['Temperature', sig(c.temp) + ' °F']); if (c.hr !== undefined) rows.push(['Heart rate', sig(c.hr) + ' bpm']); if (c.rr !== undefined) rows.push(['Respiratory rate', sig(c.rr) + ' br/min']);
    if (c.spo2 !== undefined) rows.push(['SpO₂', sig(c.spo2) + '%']); if (c.pain !== undefined) rows.push(['Pain score', c.pain + ' of 4']); if (c.mentation) rows.push(['Mentation', A.MENTATION[c.mentation]]); if (c.note) rows.push(['Note', c.note]);
    var canVoid = !c.void && r.status !== 'signed';
    openSheet({ title: 'Recovery check', primary: null, focus: '[data-x]', anchor: anchor,
      body: '<dl class="an-dl">' + rows.map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>' + (canVoid ? '<button type="button" class="an-btn danger" data-void style="align-self:flex-start">Strike through…</button>' : ''),
      init: function (w) { var b = $('[data-void]', w); if (b) b.onclick = function () { voidSheet(r, 'rcheck', id, 'This recovery check'); }; } });
    var xb = $('#anSheet [data-x]'); if (xb) asClose(xb);
  }
  function rEndSheet(r) {
    var missing = Object.keys(A.RMARKS).filter(function (k) { return !rMarkAt(r, k); }).map(function (k) { return A.RMARKS[k]; }), cs = rChecks(r), last = cs[cs.length - 1];
    openSheet({ title: 'End recovery', primary: 'End recovery',
      body: '<div class="an-f"><span class="lab">Where is the patient going?</span>' + chips('dest', Object.keys(A.RDEST).map(function (k) { return [k, A.RDEST[k]]; }), '') + '</div>' +
        (missing.length ? '<div class="an-calc warn"><b>Not recorded: ' + esc(missing.join(', ')) + '</b><span>You can still end recovery. Record them first if they happened.</span></div>' : '') +
        (function () { var o = (rReady(r, now()) || []).filter(function (x) { return !/not recorded$/.test(x); }); return o.length ? '<div class="an-calc warn"><b>' + esc(o.join(' · ')) + '</b><span>The team decides; this is what the record shows.</span></div>' : ''; })() +
        (last ? '<p class="hint" style="margin:0">Last check ' + esc(fmtTime(last.at)) + (last.temp !== undefined ? ' · ' + sig(last.temp) + ' °F' : '') + (last.pain !== undefined ? ' · pain ' + last.pain + '/4' : '') + '</p>' : '<div class="an-calc warn"><b>No recovery checks recorded</b><span>Add one before the patient leaves, if you can.</span></div>') +
        timeField(now()),
      init: function (w) { bindTime(w); bindChips(w); var ok = $('[data-ok]', w), sync = function () { ok.disabled = !val(w, 'dest'); ok.title = ok.disabled ? 'Choose where the patient is going first' : ''; }; $$('[data-chips=dest] .an-chip', w).forEach(function (c) { c.addEventListener('click', function () { setTimeout(sync, 0); }); }); sync(); },
      submit: function (w) { if (!val(w, 'dest')) bad('Choose where the patient is going.', 'dest'); change(r.id, { type: 'rend', dest: val(w, 'dest'), at: readTime(w, r) }); } });
  }

  function signSheet(r) {
    openSheet({
      title: 'Sign record', primary: 'Sign',
      body: '<p style="margin:0">Sign as <b>' + esc(S.me) + '</b>. After signing the record is read-only; corrections go in an addendum.</p>' +
        (A.weightAt(r, now()) ? '' : '<div class="an-calc warn"><b>No weight on this record</b><span>Doses were typed in mg.</span></div>'),
      submit: function () { fire('sign:' + r.id); change(r.id, { type: 'sign' }); }
    });
  }
  function addendumSheet(r) {
    openSheet({ title: 'Addendum', primary: 'Add', quiet: true, body: '<div class="an-f"><label for="aT">Addendum</label><textarea class="an-ta" id="aT" name="text" maxlength="1000"></textarea></div>', submit: function (w) { try { change(r.id, { type: 'addendum', text: val(w, 'text') }); } catch (e) { e.field = 'text'; throw e; } } });
  }

  /* PVX-N429 · an error, or a link to copy by hand, stays until it's closed (an error is read at once); other messages
     go after 6 s, but the time doesn't run while the message is pointed at or focused, or while the page is hidden */
  function toast(msg, o) { o = o || {}; var el = $('#anToast'); if (!el) return; clearTimeout(S.toastT); S.toastLeft = 0; S.toastPaused = false;
    var stay = !!(o.error || o.stay); el.setAttribute('role', o.error ? 'alert' : 'status'); el.setAttribute('aria-live', o.error ? 'assertive' : 'polite');
    el.innerHTML = '<span>' + esc(msg) + '</span>' + (stay ? '<button type="button" class="an-tx" id="anToastX" aria-label="Dismiss" title="Dismiss">' + icon('close') + '</button>' : '');
    showToast(el);
    if (stay) { $('#anToastX').onclick = function () { el.hidden = true; }; return; }
    toastRun(el, 6000); }
  function toastRun(el, ms) { clearTimeout(S.toastT); S.toastLeft = ms; S.toastAt = Date.now(); S.toastT = setTimeout(function () { el.hidden = true; S.toastLeft = 0; }, ms); }
  (function () { var el = $('#anToast'); if (!el) return;
    function pause() { if (S.toastLeft > 0 && !S.toastPaused) { clearTimeout(S.toastT); S.toastLeft = Math.max(0, S.toastLeft - (Date.now() - S.toastAt)); S.toastPaused = true; } }
    function resume() { if (!S.toastPaused || el.hidden || document.hidden || el.matches(':hover') || el.contains(document.activeElement)) return; S.toastPaused = false; toastRun(el, Math.max(S.toastLeft, 2000)); }
    el.addEventListener('mouseenter', pause); el.addEventListener('focusin', pause);
    el.addEventListener('mouseleave', resume); el.addEventListener('focusout', function () { setTimeout(resume, 0); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else resume(); }); })();
  function showToast(el) { el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
  /* every change offers Undo — the message stays until the next change or until it is closed (no time limit);
     ⌘Z / Ctrl+Z steps back through your own changes from the last 2 minutes, ⇧⌘Z redoes; later fixes are a strike-through */
  function liveUndo() { var t = now(); S.undoStack = S.undoStack.filter(function (e) { return t - e.ts <= A.UNDO_MS && e.rid === S.cur; }); return S.undoStack; }
  function offerUndo(msg, redo) {
    var el = $('#anToast'); if (!el) return; clearTimeout(S.toastT); S.toastLeft = 0; S.toastPaused = false; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');   /* PVX-N429 */
    var ue = S.undoStack[S.undoStack.length - 1], left = !redo && ue ? Math.max(0, Math.round(A.UNDO_MS - (now() - ue.ts))) : 0;
    el.innerHTML = '<span class="an-tok" aria-hidden="true">' + icon('checkd', { scale: 's' }) + '</span><span>' + esc(msg) + '</span><button type="button" class="an-tbtn' + (left ? ' ring' : '') + '" id="anUndo" title="' + (redo ? 'Make the change again' : 'Take back the last change') + ' (' + (redo ? (window.PvxKeys && PvxKeys.mac ? '⇧⌘Z' : 'Ctrl+Shift+Z') : kt('Z', 1)) + ')"' + (left ? ' style="--an-ud:' + A.UNDO_MS + 'ms;--an-ue:-' + (A.UNDO_MS - left) + 'ms"' : '') + '>' + (redo ? 'Redo' : 'Undo') + '</button>' + (redo && liveUndo().length ? '<button type="button" class="an-tbtn" id="anUndoMore" aria-label="Undo ' + esc(liveUndo()[liveUndo().length - 1].label) + '" title="Take back: ' + esc(liveUndo()[liveUndo().length - 1].label) + ' (' + kt('Z', 1) + ')">Undo</button>' : '') + '<button type="button" class="an-tx" id="anToastX" aria-label="Dismiss" title="Dismiss">' + icon('close') + '</button>';
    showToast(el);
    $('#anUndo').onclick = function () { if (redo) redoLast(); else undoLast(); };
    var um = $('#anUndoMore'); if (um) um.onclick = function () { undoLast(); };   /* PVX-N440 · Undo and redo: undo again, not only Redo */
    $('#anToastX').onclick = function () { el.hidden = true; };
    var ub = $('#anUndo'); if (ub && left) { clearTimeout(S.undoRingT); S.undoRingT = setTimeout(function () { if (ub.isConnected) ub.classList.add('spent'); }, left); }
    swipeAway(el);
  }
  /* the undo message follows a finger or mouse sideways or down, and a flick sends it away */
  function swipeAway(el) {
    if (el.__sw) return; el.__sw = true; var x0 = null, y0 = 0, dx = 0, dy = 0, t0 = 0;
    el.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; t0 = performance.now(); el.style.transition = 'none'; try { el.setPointerCapture(e.pointerId); } catch (x) { } });
    el.addEventListener('pointermove', function (e) { if (x0 === null) return; dx = e.clientX - x0; dy = Math.max(0, e.clientY - y0); el.style.translate = dx + 'px ' + dy + 'px'; el.style.opacity = String(Math.max(.2, 1 - (Math.abs(dx) + dy) / 260)); });
    el.addEventListener('pointerup', function () {
      if (x0 === null) return; x0 = null; var v = (Math.abs(dx) + dy) / Math.max(1, performance.now() - t0); el.style.transition = '';
      if (Math.abs(dx) > 90 || dy > 50 || v > .6) { el.style.translate = (Math.abs(dx) > dy ? (dx > 0 ? 1 : -1) * 420 + 'px 0' : '0 120px'); el.style.opacity = '0'; setTimeout(function () { el.hidden = true; el.style.translate = ''; el.style.opacity = ''; }, 220); }
      else { el.style.translate = ''; el.style.opacity = ''; }
    });
  }
  function undoLast() {
    var e = liveUndo().pop(); var el = $('#anToast');
    if (!e) { toast('Nothing to undo. Changes can be undone for 2 minutes; to correct an older entry, open it on the chart and strike it through.'); return; }   /* PVX-N440 */
    try { change(e.rid, e.uop); } catch (x) { toast(x.message, { error: true }); return; }
    if (e.kind === 'weight') { S.pumpNotice = null; render(); }
    S.redoStack.push(e); scrollChartTo(e.t);
    offerUndo('Undid: ' + e.label, true);
  }
  function redoLast() {
    var e = S.redoStack.pop(); if (!e) { toast('Nothing to redo.'); return; }
    try { change(e.rid, JSON.parse(JSON.stringify(e.op)), { fromRedo: true }); } catch (x) { toast(x.message, { error: true }); return; }
    scrollChartTo(e.t);
  }
  document.addEventListener('keydown', function (e) {
    var a = document.activeElement, typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    if ($('#anSheet')) { if (e.key === 'Escape' && !$('#anSheet').contains(document.activeElement)) { e.preventDefault(); var xb = $('#anSheet [data-x]'); if (xb) xb.click(); } return; }   /* n172: Esc before focus has moved into a new sheet */
    if (!typing && !S.cur && e.altKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyN') { var nb = $('#anNew'); if (nb && !nb.disabled) { e.preventDefault(); nb.click(); } return; }   /* PVX-N435 · File management: ⌥N, New */
    if (!typing && !S.cur && e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) { var fq = $('#anFind'); if (fq) { e.preventDefault(); fq.focus(); fq.select(); } return; }   /* PVX-N440 */
    if (typing || !S.cur) return;
    if (e.key === 'Escape' && XP && !e.defaultPrevented) { e.preventDefault(); setExpanded(false); return; }   /* an open sheet takes Esc first */
    if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyF' && window.innerWidth > 600) { e.preventDefault(); setExpanded(!XP); return; }
    if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyT') { var ib = $('#anInsp'); if (ib) { e.preventDefault(); ib.click(); } return; }   /* PVX-N445 · HIG Split views: a hidden pane has a keyboard shortcut too */
    if ((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); if (e.shiftKey) redoLast(); else undoLast(); return; }
    /* shortcuts for the frequent actions (shown in each button's tooltip) */
    if (e.altKey && !e.metaKey && !e.ctrlKey) {
      var map = { KeyV: 'vitals', KeyD: 'dose', KeyI: 'infusion', KeyG: 'gas', KeyE: 'event', KeyO: 'output', KeyA: 'airway' }, act = map[e.code];
      if (act) { var b = $('[data-act="' + act + '"]'); if (b && !b.disabled) { e.preventDefault(); lsSet('tip:kb', 1); b.click(); } }   /* n196: the shortcut tip has done its job */
      if (e.code === 'KeyR') { var eb = $('#anEmer'); if (eb && !eb.disabled) { e.preventDefault(); eb.click(); } }   /* PVX-N449 · HIG Toolbars: every toolbar item is a command too */
    }
  });

  /* keep the clock, now line and totals moving while a case runs (never while a sheet is open) */
  function sigOf() { try { return S.cur ? JSON.stringify(recOf(S.cur)) + '|' + S.loaded : JSON.stringify(allIds().map(recOf)) + '|' + S.loaded + S.filter; } catch (e) { return Math.random() + ''; } }
  function softRender() { var g = sigOf(); if (g === S.shownSig && !S.dirtyUi) return; render(true); }
  /* the clock, the now line, the tiles' ages and "vitals due" update in place; the page is rebuilt only when the chart must grow */
  function tick() {
    if (!S.cur || $('#anSheet')) return; var r = recOf(S.cur); if (!r || r.status !== 'active') return;
    var t = now(), cm = S.cm, due = vitalsDue(r, t), pill = $('.an-nh .an-pill.warn');
    if (!cm || t > cm.to - cm.col || (!!due) !== (!!pill)) { if (!S.vOpen) render(true); return; }
    var ck = $('.an-clock b'); if (ck) ck.textContent = dur(t - r.start);
    glideNow();
    if (pill) pill.textContent = 'Vitals due · ' + due + ' min';
    var vb = $('[data-act="vitals"]'); if (vb) vb.setAttribute('aria-label', 'Vitals now' + (due ? ', vitals due ' + due + ' minutes' : ''));
    $$('.an-tile [data-at]').forEach(function (el) { var age = Math.floor((t - +el.getAttribute('data-at')) / MIN); el.textContent = age < 1 ? 'Just now' : age + ' min ago'; el.closest('.an-tile').classList.toggle('stale', age >= 15); });
    var nt = $('.an-nt'); if (nt) nt.textContent = fmtTime(t);
    var nla = $('[data-last]'); if (nla) nla.textContent = ago(t - +nla.getAttribute('data-last'));
    $$('[data-abxdue]').forEach(function (el) { var st = abxState({ dueAt: +el.getAttribute('data-abxdue'), redoseMin: 1 }, t, true), row2 = el.closest('.an-abx'); el.textContent = st.txt; if (row2) { var was = row2.classList.contains('due') || row2.classList.contains('late'); row2.classList.remove('ok', 'due', 'late', 'unset'); row2.classList.add(st.cls); var ic2 = $('.an-abxic', row2), nk2 = 'abx:' + S.cur + ':' + row2.getAttribute('data-abx') + ':' + el.getAttribute('data-abxdue'); if (!was && (st.cls === 'due' || st.cls === 'late') && ic2 && !fired(nk2)) { fire(nk2); ic2.classList.remove('nudge'); void ic2.offsetWidth; ic2.classList.add('nudge'); } } });
  }
  function ago(ms) { var a = Math.floor(ms / MIN); return a < 1 ? 'just now' : a + ' min ago'; }
  setInterval(tick, TICK);
  /* coming back to the tab: catch up at once, and retry a waiting save (Multitasking) */
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { tick(); flush(); } });

  window.anesiaApp = { S: S, recOf: recOf, change: change, render: render, tick: tick };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* n158 — glass guard. Real blur stays on only while this device keeps up with it.
   While the page scrolls or a sheet opens, frame times are sampled for about a second. If more than one in ten of the
   frames take longer than 25 ms, blur is switched off for good on this device (html.an-noblur → frosted solid, no blur). */
(function () {
  var KEY = 'anesia:v1:blur', root = document.documentElement;
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { if (window.ANESIA_WATCH) return; try { localStorage.setItem(KEY, v); } catch (e) { } }
  if (get() === '0') { root.classList.add('an-noblur'); return; }
  var busy = false, rounds = 0;
  function sample() {
    if (busy || root.classList.contains('an-noblur') || rounds >= 6) return;
    busy = true; rounds++;
    var d = [], last = 0, t0 = 0;
    requestAnimationFrame(function f(t) {
      if (!t0) { t0 = last = t; return requestAnimationFrame(f); }
      d.push(t - last); last = t;
      if (t - t0 < 1000) return requestAnimationFrame(f);
      busy = false;
      if (d.length > 10 && d.filter(function (x) { return x > 25; }).length / d.length > 0.1) {
        root.classList.add('an-noblur'); set('0'); window.__anBlurOff = { frames: d.length, at: Date.now() };
      } else if (rounds >= 3) set('1');
    });
  }
  window.addEventListener('scroll', sample, { passive: true, capture: true });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-act]')) sample(); }, true);
  window.anesiaGlass = { sample: sample };
})();

/* n159 — toolbar behaviour, Liquid Glass style: a scroll-edge fade when content runs under it, and it shrinks to
   icons while you scroll down (labels come back when you scroll up). Classes live on <html>, so re-renders keep them. */
(function () {
  var root = document.documentElement, lastY = window.scrollY, ticking = false, down = 0;
  function update() {
    ticking = false;
    var bar = document.querySelector('.an-tools'), y = window.scrollY, dy = y - lastY; lastY = y;
    var stuck = !!bar && getComputedStyle(bar).position === 'sticky' && bar.getBoundingClientRect().top <= 12 && y > 40;
    var h1 = document.querySelector('.an-rhead .an-id h1'); root.classList.toggle('an-titled', !!(stuck && h1 && h1.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom));   /* n170: the name moves into the toolbar */
    root.classList.toggle('an-stuck', stuck);
    var phone = window.innerWidth <= 600; root.classList.toggle('an-ptitled', !!(phone && h1 && h1.getBoundingClientRect().bottom < 8));   /* n208 */
    if (!stuck) { root.classList.remove('an-compact'); down = 0; return; }
    if (dy > 0) { down += dy; if (down > 48) root.classList.add('an-compact'); }
    else if (dy < -4) { down = 0; root.classList.remove('an-compact'); }
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  document.addEventListener('click', function (e) {   /* n208: the compact title goes back to the top */
    var t = e.target.closest && e.target.closest('.an-tbt,.an-ptitle'); if (!t) return;
    var rm = false; try { rm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (x) { }
    window.scrollTo({ top: 0, behavior: rm ? 'auto' : 'smooth' });
  });
  window.anesiaBar = { update: update };
})();

/* n164 — Larger Text: read the real root text size (iOS/iPadOS Dynamic Type sets it through -apple-system-body)
   and switch to the stacked header when text is big. */
(function () {
  var root = document.documentElement, last = '';
  function check() {
    var px = parseFloat(getComputedStyle(root).fontSize) || 16, k = px >= 25 ? 'huge' : px >= 20 ? 'big' : '';
    if (k !== last) { last = k; root.classList.toggle('an-bigtext', !!k); root.classList.toggle('an-hugetext', k === 'huge'); }
    if (typeof fit === 'function') fit();
  }
  check(); window.addEventListener('resize', check); document.addEventListener('visibilitychange', check);
  new MutationObserver(check).observe(root, { attributes: true, attributeFilter: ['style'] });
  /* the toolbar drops its labels when they would push it onto a second row */
  function fit() {
    var bar = document.querySelector('.an-tools'); if (!bar) return;
    root.classList.remove('an-toolsicons');
    var first = bar.firstElementChild, h = first ? first.getBoundingClientRect().height : 44;
    if (bar.getBoundingClientRect().height > h * 1.6) root.classList.add('an-toolsicons');
  }
  window.addEventListener('resize', function () { requestAnimationFrame(fit); });
  window.anesiaText = { check: check, fit: fit };
})();

/* PVX-N429 · Anesia against Apple's HIG (Accessibility: spacing; Design principles: agency). Markers that fall close
   together on a chart row (doses, events, outputs) used to share at most two lanes at fixed widths, so a third, or a long
   name, covered another: at 2:00 PM "Anesthesia start" sat under Intubation and Induction and couldn't be pointed at or
   tapped. After each drawing of the chart, a row whose markers overlap takes as many lanes as it needs, measured from the
   markers themselves (so larger text and touch sizes are counted), and grows to fit them. Rows with no overlap, and rows
   whose doses sit above an infusion bar, are left as drawn. */
(function () {
  'use strict';
  var GAP = 6, PAD = 6;
  function lay(trk) {
    if (trk.classList.contains('both')) return;
    var mks = [].filter.call(trk.children, function (m) { return m.classList && m.classList.contains('an-mk'); });
    if (mks.length < 2) return;
    var rs = mks.map(function (m) { return m.getBoundingClientRect(); }), hit = false;
    for (var i = 0; i < rs.length && !hit; i++) for (var j = i + 1; j < rs.length; j++) {
      var a = rs[i], b = rs[j]; if (a.width && b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) { hit = true; break; } }
    if (!hit) return;
    var items = mks.map(function (m) { return { m: m, cx: parseFloat(m.style.left) || 0, w: m.offsetWidth, h: m.offsetHeight }; }).sort(function (a, b) { return a.cx - b.cx; });
    var ends = [], hMax = 0;
    items.forEach(function (it) { var l = it.cx - it.w / 2, k = -1;
      for (var n = 0; n < ends.length; n++) if (ends[n] + GAP <= l) { k = n; break; }
      if (k < 0) { k = ends.length; ends.push(0); }
      ends[k] = it.cx + it.w / 2; it.lane = k; hMax = Math.max(hMax, it.h); });
    var laneH = hMax + GAP;
    trk.style.minHeight = (PAD * 2 + ends.length * laneH) + 'px';
    items.forEach(function (it) { it.m.classList.remove('l1', 'l2'); it.m.style.top = (PAD + it.lane * laneH + laneH / 2) + 'px'; });
    trk.setAttribute('data-lanes', String(ends.length));
  }
  var queued = false;
  function run() { queued = false; [].forEach.call(document.querySelectorAll('.an-chart .an-trk'), lay); }
  function soon() { if (!queued) { queued = true; requestAnimationFrame(run); } }
  window.anLayLanes = run;
  try { new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (ms[i].type === 'childList' && ms[i].addedNodes.length) { soon(); return; } })
    .observe(document.documentElement, { childList: true, subtree: true }); } catch (e) { }
  window.addEventListener('resize', soon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
  soon();
})();
