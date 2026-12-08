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
   cc2 (Dec 8 2026 — hospital and navigation):
   - Two groups of settings, "hospital" (name, address, logos) and "nav" (the top bar's order and More menu), are also
     kept in a public copy, pvx_public/{hospital}, which needs no sign-in. Every page reads it: a sign-in screen,
     client check-in, the family tracker, the form-verification page and Yakuri get the hospital's name, logo and
     top bar from it; a signed-in staff page then lays the live settings over it. The copy is kept on this browser
     (localStorage), so the next page has it at once. Nothing staff-only is ever in it (the rules refuse it).
   - pvxConfig.list(id, fallback) gives a list setting; pvxConfig.asset(value) gives a logo as a data: address, from
     this browser's copy when it has one (pvxConfig.assetNow, without waiting).
   Loaded by assets/pvx-appearance.js, which every staff page loads first, by the Command Center itself, and by the
   pages without a sign-in. assets/pvx-apply.js, loaded with it, is what puts the settings on a page. */
(function () {
  'use strict';
  if (window.pvxConfig) return;
  var HOSPITAL = 'shoreline';            /* one hospital today; when there are more, this comes from the person's membership */
  var TTL = 10 * 60 * 1000;              /* how old this tab's copy may get before it is read again */
  var CACHE = 'pvx:cfg:', PREVIEW = 'pvx:cfg:preview', PUB = 'pvx:pub:', ASSET = 'pvx:asset:';
  /* the suite's own database, for a page that has no Firebase library to say so (Yakuri, the form-verification page) */
  var PROJECT = 'shoreline-flow', KEY = 'AIzaSyCf8iXW_wWRLvHi1G4YnYRH-iLpaDufZQE';
  var live = {}, seq = 0, staged = null, shown = {}, user = null, readAt = 0, askedAt = 0, busy = null, subs = [];
  var pub = {}, pubSeq = 0, pubAsked = 0, pubBusy = null;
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
  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {}
    return null;
  }
  function previewing() { return ss(PREVIEW) === '1'; }
  try {
    var q = /(?:^|[?&])pvx-preview=([01])(?:&|$)/.exec(location.search.slice(1));
    if (q) ss(PREVIEW, q[1] === '1' ? '1' : null);
  } catch (e) {}

  /* tell the page, when what it would get from get() has changed */
  function tell(why) {
    var base = readAt ? live : pub;       /* the live settings once this person's have been read; until then, and for anyone signed out, the public copy */
    var next = staged ? apply(base, staged) : base, changed = !same(next, shown);
    shown = next;
    bar();
    if (!changed && why !== 'first') return;
    if (changed) prune();
    var info = { seq: readAt ? seq : pubSeq, preview: !!staged, signedIn: !!readAt };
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

  /* ── the public copy: the hospital and navigation groups, for anyone ── */
  function site() {
    try { var o = firebase.app().options; return o && o.projectId && o.apiKey ? { pid: o.projectId, key: o.apiKey } : null; } catch (e) {}
    return window.firebase ? null : { pid: PROJECT, key: KEY };   /* the library is there but not started yet: asked again shortly */
  }
  function docs(s) { return 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(s.pid) + '/databases/(default)/documents'; }
  function readPublic(force) {
    if (!window.fetch) return Promise.resolve();
    if (!force && Date.now() - pubAsked < TTL) return Promise.resolve();
    if (pubBusy) return pubBusy;
    var s = site(); if (!s) return Promise.resolve();
    pubAsked = Date.now();
    /* asked as a batch of one: the answer is "missing" (not an error in the page's console) while nothing is published */
    pubBusy = fetch(docs(s) + ':batchGet?key=' + encodeURIComponent(s.key), { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documents: ['projects/' + s.pid + '/databases/(default)/documents/pvx_public/' + HOSPITAL] }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var row = Array.isArray(j) ? j[0] : null; if (!row) return;
        if (row.found) { var d = fields(row.found.fields); pub = isMap(d.values) ? d.values : {}; pubSeq = Number(d.seq) || 0; }
        else if (row.missing) { pub = {}; pubSeq = 0; }
        else return;
        ls(PUB + HOSPITAL, JSON.stringify({ seq: pubSeq, values: pub, at: Date.now() }));
        tell();
      }).catch(function () {}).then(function () { pubBusy = null; });
    return pubBusy;
  }
  try {   /* this browser's copy first: a page has its hospital's name, logo and top bar before the network answers */
    var pc = JSON.parse(ls(PUB + HOSPITAL) || 'null');
    if (pc && isMap(pc.values)) { pub = pc.values; pubSeq = Number(pc.seq) || 0; pubAsked = Number(pc.at) || 0; shown = pub; }
  } catch (e) {}

  /* ── logos: {data: 'data:image/png;base64,…'} while only staged (the owner's preview), {asset: '<sha256>'} once
     published (pvx_public/{hospital}/assets/{sha256}, which anyone may read by its address) ── */
  var HEX = /^[0-9a-f]{64}$/, IMG = /^data:image\/png;base64,[A-Za-z0-9+\/]+=*$/, mem = {}, asking = {};
  function assetNow(v) {
    if (!isMap(v)) return null;
    if (typeof v.data === 'string') return IMG.test(v.data) ? v.data : null;
    if (typeof v.asset !== 'string' || !HEX.test(v.asset)) return null;
    if (mem[v.asset]) return mem[v.asset];
    var c = ls(ASSET + v.asset);
    if (c && IMG.test(c)) { mem[v.asset] = c; return c; }
    return null;
  }
  function refs(x, out) {
    if (Array.isArray(x)) x.forEach(function (y) { refs(y, out); });
    else if (isMap(x)) { if (typeof x.asset === 'string') out[x.asset] = 1; Object.keys(x).forEach(function (k) { refs(x[k], out); }); }
  }
  function prune(also) {     /* this browser keeps the logos the settings use now, and drops the ones they no longer use */
    try {
      var want = {}, drop = []; refs(shown, want); refs(pub, want); refs(live, want); if (also) want[also] = 1;
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(ASSET) === 0 && !want[k.slice(ASSET.length)]) drop.push(k); }
      drop.forEach(function (k) { localStorage.removeItem(k); delete mem[k.slice(ASSET.length)]; });
    } catch (e) {}
  }
  function keep(id, url) { ls(ASSET + id, url); prune(id); }
  function asset(v) {
    var now = assetNow(v); if (now) return Promise.resolve(now);
    if (!isMap(v) || typeof v.asset !== 'string' || !HEX.test(v.asset) || !window.fetch) return Promise.resolve(null);
    var id = v.asset; if (asking[id]) return asking[id];
    var s = site(); if (!s) return Promise.resolve(null);
    asking[id] = fetch(docs(s) + '/pvx_public/' + encodeURIComponent(HOSPITAL) + '/assets/' + id + '?key=' + encodeURIComponent(s.key))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var d = j && j.fields ? fields(j.fields) : null;
        var url = d && d.mime === 'image/png' && typeof d.b64 === 'string' ? 'data:image/png;base64,' + d.b64 : null;
        if (!url || !IMG.test(url)) return null;
        mem[id] = url; keep(id, url); return url;
      }).catch(function () { return null; }).then(function (u) { delete asking[id]; return u; });
    return asking[id];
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
    readPublic(false);     /* asks once it can (the page's Firebase app has started, or the page has none) */
    try {
      if (window.firebase && firebase.apps && firebase.apps.length && firebase.auth) { firebase.auth().onAuthStateChanged(signedIn); return; }
    } catch (e) {}
    if (++tries < 100) setTimeout(poll, 150); else if (settle) { tell('first'); settle(); settle = null; }   /* a page without a sign-in: the public copy only */
  })();
  /* a page with no sign-in library at all doesn't wait those fifteen seconds: it is ready when the public copy has answered */
  addEventListener('load', function () {
    if (window.firebase && firebase.auth) return;
    (readPublic(false) || Promise.resolve()).then(function () { if (settle && !user) { tell('first'); settle(); settle = null; } });
  });
  function look() { if (document.visibilityState !== 'hidden') { load(false); readPublic(false); } }
  document.addEventListener('visibilitychange', look);
  setInterval(look, 60 * 1000);

  window.pvxConfig = {
    /* a setting, or the page's own built-in value when it isn't set */
    get: function (id, fallback) { var v = lookup(shown, id); return v === undefined ? fallback : clone(v); },
    has: function (id) { return lookup(shown, id) !== undefined; },
    all: function () { return clone(shown); },
    version: function () { return readAt ? seq : pubSeq; },
    /* a list setting (of text), or the fallback when it isn't set or isn't a list */
    list: function (id, fallback) { var v = lookup(shown, id); return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }) : fallback; },
    /* a logo as a data: address: asset() waits for it, assetNow() gives it only if this browser already has it */
    asset: asset, assetNow: assetNow,
    preview: function () { return !!staged; },
    hospital: function () { return HOSPITAL; },
    /* resolves once the settings have been read (or couldn't be): get() is safe before it, it just gives fallbacks */
    ready: ready,
    on: function (fn) { if (typeof fn !== 'function') return function () {}; subs.push(fn); return function () { var i = subs.indexOf(fn); if (i > -1) subs.splice(i, 1); }; },
    refresh: function () { return Promise.all([load(true), readPublic(true)]); },
    util: { apply: apply, lookup: lookup, same: same, clone: clone, safeId: safeId }
  };
})();
