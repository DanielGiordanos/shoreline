/* Pravix · one set of live settings for every staff app (cc1, Dec 8 2026 — Command Center foundation).
   The owner changes settings in the Command Center (/command/); every staff page reads them here.
   - A page asks for a setting with its own built-in value as the fallback:
         pvxConfig.get('hospital.name', 'VCA Shoreline')
     so a setting nobody has published, a signed-out page, a network failure or rules that aren't published yet all give
     exactly what the page did before this file existed. This file never throws and never blocks a page.
   - The settings are one document, pvx_config/{hospital} (rules: staff of that hospital read it; only the owner writes
     it). It is read with the person's own sign-in token through Firestore's REST address, as assets/pvx-scope.js reads
     the role, so it works on pages without the Firestore library and never touches a page's own Firestore (its offline
     copy, its listeners, its sign-out clean-up).
   - It is read when someone signs in, and again when the tab is looked at and the copy is more than ten minutes old.
     The copy is kept for this tab only (sessionStorage) and removed at sign-out.
   - A change tells the page: document gets a 'pvx-config' event, and pvxConfig.on(fn) calls fn.
   - Preview (the owner only): a page opened with ?pvx-preview=1 also reads the owner's staged changes
     (pvx_config/{hospital}/draft/current, which the rules give to nobody else) and lays them over the live settings in
     that tab, with a small "Preview" bar that says so and turns it off. Nobody else can turn preview on: for them the
     staged changes can't be read, so nothing changes.
   Loaded by assets/pvx-appearance.js, which every staff page loads first, and by the Command Center itself. */
(function () {
  'use strict';
  if (window.pvxConfig) return;
  var HOSPITAL = 'shoreline';            /* one hospital today; when there are more, this comes from the person's membership */
  var TTL = 10 * 60 * 1000;              /* how old this tab's copy may get before it is read again */
  var CACHE = 'pvx:cfg:', PREVIEW = 'pvx:cfg:preview';
  var live = {}, seq = 0, staged = null, shown = {}, user = null, readAt = 0, askedAt = 0, busy = null, subs = [];
  var settle, ready = new Promise(function (r) { settle = r; });

  /* ── values: plain nested data, a setting's id is its path ("hospital.name") ── */
  function isMap(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function same(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  function safeId(id) { return typeof id === 'string' && /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/.test(id); }
  function lookup(obj, id) {
    if (!safeId(id)) return undefined;
    var ks = id.split('.'), cur = obj;
    for (var i = 0; i < ks.length; i++) {
      if (!isMap(cur) || !Object.prototype.hasOwnProperty.call(cur, ks[i])) return undefined;
      cur = cur[ks[i]];
    }
    return cur;
  }
  function put(obj, id, v) {
    var ks = id.split('.'), cur = obj;
    for (var i = 0; i < ks.length - 1; i++) { if (!isMap(cur[ks[i]])) cur[ks[i]] = {}; cur = cur[ks[i]]; }
    cur[ks[ks.length - 1]] = clone(v);
  }
  function drop(obj, id) {
    var ks = id.split('.'), path = [], cur = obj;
    for (var i = 0; i < ks.length - 1; i++) { if (!isMap(cur[ks[i]])) return; path.push([cur, ks[i]]); cur = cur[ks[i]]; }
    delete cur[ks[ks.length - 1]];
    for (var j = path.length - 1; j >= 0; j--) {   /* an emptied group goes too, so "not set" always looks the same */
      if (Object.keys(path[j][0][path[j][1]]).length) break;
      delete path[j][0][path[j][1]];
    }
  }
  /* staged items laid over a set of values: [{id, value}] sets, [{id, unset: true}] goes back to the built-in value.
     The Command Center publishes with this same function, so a preview is exactly what a publish gives. */
  function apply(values, items) {
    var out = clone(isMap(values) ? values : {}) || {};
    (Array.isArray(items) ? items : []).forEach(function (it) {
      if (!it || !safeId(it.id)) return;
      if (it.unset) drop(out, it.id); else if (it.value !== undefined) put(out, it.id, it.value);
    });
    return out;
  }

  /* ── Firestore's REST answer, turned into plain data ── */
  function decode(v) {
    if (!v || typeof v !== 'object') return null;
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('timestampValue' in v) return v.timestampValue;
    if ('mapValue' in v) return fields(v.mapValue && v.mapValue.fields);
    if ('arrayValue' in v) return ((v.arrayValue && v.arrayValue.values) || []).map(decode);
    return null;
  }
  function fields(f) { var o = {}; Object.keys(f || {}).forEach(function (k) { o[k] = decode(f[k]); }); return o; }
  function projectId() { try { return firebase.app().options.projectId || ''; } catch (e) { return ''; } }
  function read(tok, pid, path) {
    return fetch('https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(pid) + '/databases/(default)/documents/' + path,
      { headers: { Authorization: 'Bearer ' + tok }, cache: 'no-store' })
      .then(function (r) { if (r.status === 404) return { status: 404, data: null }; if (!r.ok) return { status: r.status, data: null };
        return r.json().then(function (j) { return { status: 200, data: fields(j && j.fields) }; }); });
  }

  /* ── this tab's copy ── */
  function ss(k, v) {
    try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {}
    return null;
  }
  function previewing() { return ss(PREVIEW) === '1'; }
  try {
    var q = /(?:^|[?&])pvx-preview=([01])(?:&|$)/.exec(location.search.slice(1));
    if (q) ss(PREVIEW, q[1] === '1' ? '1' : null);
  } catch (e) {}

  /* tell the page, when what it would get from get() has changed */
  function tell(why) {
    var next = staged ? apply(live, staged) : live, changed = !same(next, shown);
    shown = next;
    bar();
    if (!changed && why !== 'first') return;
    var info = { seq: seq, preview: !!staged };
    subs.slice().forEach(function (f) { try { f(info); } catch (e) {} });
    try { document.dispatchEvent(new CustomEvent('pvx-config', { detail: info })); } catch (e) {}
  }
  function forget() { live = {}; seq = 0; staged = null; readAt = 0; askedAt = 0; }

  function load(force) {
    if (!user || !window.fetch) return Promise.resolve();
    /* asked recently: wait (a refusal counts as asked, so a page never keeps knocking). In preview the wait is short. */
    if (!force && Date.now() - askedAt < (previewing() ? 20 * 1000 : TTL)) return Promise.resolve();
    if (busy) return busy;
    var u = user, pid = projectId();
    if (!pid) return Promise.resolve();
    askedAt = Date.now();
    busy = u.getIdToken().then(function (tok) {
      var base = 'pvx_config/' + encodeURIComponent(HOSPITAL);
      return Promise.all([read(tok, pid, base), previewing() ? read(tok, pid, base + '/draft/current') : null]);
    }).then(function (a) {
      if (user !== u) return;
      var l = a[0], d = a[1];
      if (l.status === 200 && isMap(l.data)) { live = isMap(l.data.values) ? l.data.values : {}; seq = Number(l.data.seq) || 0; readAt = Date.now(); }
      else if (l.status === 404) { live = {}; seq = 0; readAt = Date.now(); }   /* nothing published yet: every built-in value stands */
      /* anything else (rules not published, no network): keep what this tab already had */
      staged = d && d.status === 200 && isMap(d.data) ? (Array.isArray(d.data.items) ? d.data.items : []).filter(function (it) { return it && safeId(it.id); })
        : (d && d.status === 404 ? [] : null);
      if (d && (d.status === 403 || d.status === 401)) ss(PREVIEW, null);       /* not the owner: preview isn't theirs to turn on */
      if (readAt) ss(CACHE + u.uid, JSON.stringify({ seq: seq, values: live, at: readAt }));
      tell();
    }).catch(function () {}).then(function () { busy = null; });
    return busy;
  }

  /* ── the Preview bar (only in a tab the owner opened in preview) ── */
  var el = null;
  function bar() {
    var on = !!staged && !!document.body;
    if (!on) { if (el) { el.remove(); el = null; } return; }
    if (!document.getElementById('pvx-config-css')) {
      var css = document.createElement('style'); css.id = 'pvx-config-css';
      css.textContent = '.pvx-cfg-bar{position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));z-index:2147482000;'
        + 'display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:6px 6px 6px 14px;border-radius:999px;'
        + 'background:#0D1730;color:#E6EEF6;border:1px solid rgba(150,185,220,.32);box-shadow:0 12px 32px -10px rgba(0,0,0,.55);'
        + 'font:600 0.8125rem/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,"Segoe UI","Helvetica Neue",Arial,sans-serif}'
        + '.pvx-cfg-bar button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:0 14px;border-radius:999px;'
        + 'background:#38BDD2;color:#03242C;font:inherit;font-weight:700;cursor:pointer}'
        + '.pvx-cfg-bar button:focus-visible{outline:2px solid #fff;outline-offset:2px}'
        + '@media (pointer:coarse){.pvx-cfg-bar button{min-height:44px}}'
        + '@media print{.pvx-cfg-bar{display:none}}'
        + '@media (forced-colors:active){.pvx-cfg-bar,.pvx-cfg-bar button{border:1px solid ButtonText}}';
      (document.head || document.documentElement).appendChild(css);
    }
    if (!el) {
      el = document.createElement('div'); el.className = 'pvx-cfg-bar'; el.setAttribute('role', 'status');
      var t = document.createElement('span'); t.className = 'pvx-cfg-t'; el.appendChild(t);
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Exit preview'; el.appendChild(b);
      b.addEventListener('click', function () { ss(PREVIEW, null); staged = null; tell(); });
      document.body.appendChild(el);
    }
    var n = staged.length;
    el.firstChild.textContent = n ? 'Preview · ' + n + ' staged change' + (n === 1 ? '' : 's') + ', only you see ' + (n === 1 ? 'it' : 'them')
      : 'Preview · nothing is staged';
  }

  /* ── who is signed in ── */
  function signedIn(u) {
    if (!u) { if (user) ss(CACHE + user.uid, null); user = null; forget(); tell(); if (settle) { settle(); settle = null; } return; }
    if (user && user.uid !== u.uid) forget();
    user = u;
    try {   /* this tab's copy first, so a page has its settings before the network answers */
      var c = JSON.parse(ss(CACHE + u.uid) || 'null');
      if (c && isMap(c.values)) { live = c.values; seq = Number(c.seq) || 0; readAt = askedAt = Number(c.at) || 0; tell(); }
    } catch (e) {}
    load(previewing()).then(function () { if (settle) { tell('first'); settle(); settle = null; } });
  }
  var tries = 0;
  (function poll() {
    try {
      if (window.firebase && firebase.apps && firebase.apps.length && firebase.auth) { firebase.auth().onAuthStateChanged(signedIn); return; }
    } catch (e) {}
    if (++tries < 100) setTimeout(poll, 150); else if (settle) { settle(); settle = null; }   /* a page without Firebase: built-in values only */
  })();
  function look() { if (document.visibilityState !== 'hidden') load(false); }
  document.addEventListener('visibilitychange', look);
  setInterval(look, 60 * 1000);

  window.pvxConfig = {
    /* a setting, or the page's own built-in value when it isn't set */
    get: function (id, fallback) { var v = lookup(shown, id); return v === undefined ? fallback : clone(v); },
    has: function (id) { return lookup(shown, id) !== undefined; },
    all: function () { return clone(shown); },
    version: function () { return seq; },
    preview: function () { return !!staged; },
    hospital: function () { return HOSPITAL; },
    /* resolves once the settings have been read (or couldn't be): get() is safe before it, it just gives fallbacks */
    ready: ready,
    on: function (fn) { if (typeof fn !== 'function') return function () {}; subs.push(fn); return function () { var i = subs.indexOf(fn); if (i > -1) subs.splice(i, 1); }; },
    refresh: function () { return load(true); },
    util: { apply: apply, lookup: lookup, same: same, clone: clone, safeId: safeId }
  };
})();
