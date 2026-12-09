/* Pravix · what an account may open, made plain on screen.
   ro1 (Nov 4 2026; Daniel: Sarah Schiff and Mara Kraenzlin, "access only to the intern review portal").
   A staff_members/{uid} record with role 'reviewer' opens Intern reviews (https://shoreline.pravix.app/sgvp/assessment/)
   as an evaluator, and nothing else. The Firestore rules are what keep the account out of the other apps; this file
   only makes that plain on screen:
   - on Intern reviews, the top bar and the program's sub-nav show nothing the account can't open;
   - on any other Pravix page, the page is covered by one card that says so and offers Intern reviews or Log out.

   cc3 (Dec 8 2026; people and roles, from the Command Center). Once the owner turns roles on, a staff record carries
   "access": three yes-or-no answers (care, admit, program) that the rules enforce. This file again only makes them plain:
   - a closed area's links leave the top bar, and its pages are covered by a card that says so (care: Flow, Rounds,
     Ultrasound, OR, Treatment, Anesia, Forms; program: the graduate program's pages except Intern reviews);
   - "admit" decides the Admit controls in Flow, Rounds, Ultrasound and Treatment, in place of the Directory's list;
   - a record without "access" (every record until roles are turned on) changes nothing here.
   It also tells the Command Center who each account is: a staff record holds no name, so once a day this file writes
   the signed-in person's own name, address and the time to pvx_people/shoreline/who/{uid} (the rules let each person
   write only their own, with the address they signed in with, and only the owner read them).
   And the owner can look at Pravix as a role (?pvx-as=technician, from the Command Center's Roles tab): only this
   screen changes, a bar at the bottom says so, and Exit ends it. The database still answers the owner as the owner.

   Everyone else is left exactly as they were. The record is read through Firestore's REST address with the person's
   sign-in token, so it works on pages without the Firestore library.
   Loaded by assets/pvx-appearance.js (every staff page) and yakuri/pvx-guard-n243.js (Yakuri's pages). */
(function () {
  'use strict';
  if (window.pvxScope) return;
  var HOME = '/sgvp/assessment/', HINT = 'pvx_scope_ro', AS = 'pvx_as', d = document.documentElement, path = location.pathname;
  var onHome = path.indexOf(HOME) === 0;
  var onCare = /^\/(?:index\.html)?$/.test(path) || /^\/(?:rounds|ultrasound|or|treatment|anesia|forms)(?:\/|$)/.test(path);
  var onProgram = path.indexOf('/sgvp/') === 0 && !onHome;
  var CARE_NAV = ['navFlow', 'navUltrasound', 'navTreatment', 'navRounds', 'navOR', 'navAnesia', 'navForms'], PROGRAM_NAV = ['navCurriculum', 'navAssets'];
  var ROLE = { admin: 'Admin', management: 'Management', doctor: 'Doctor', intern: 'Intern', liaison: 'Liaison', technician: 'Technician', staff: 'Staff', reviewer: 'Reviewer' };
  function all() { return { care: true, admit: true, program: true }; }
  var api = window.pvxScope = { role: null, reviewOnly: false, access: all(), enforced: false, viewAs: null };
  var FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",system-ui,"Segoe UI","Helvetica Neue",Arial,sans-serif';
  var css = document.createElement('style'); css.id = 'pvx-scope-css';
  css.textContent = [
    'html.pvx-scope-wait body{visibility:hidden!important}',
    /* on Intern reviews: only what the account can open */
    'html.pvx-scope-ro .nav-item:not([href*="/sgvp/assessment"]){display:none!important}',
    'html.pvx-scope-ro #pvxSubnav .seg:not([href*="/sgvp/assessment"]){display:none!important}',
    'html.pvx-scope-ro a.a-btn[href="/"]{display:none!important}',
    /* cc3: a link to an area this account's record has closed */
    '[data-pvx-noaccess]{display:none!important}',
    /* everywhere else: one card */
    'html.pvx-scope-off body{overflow:hidden!important}',
    '.pvx-scope-box{position:fixed;inset:0;z-index:2147483001;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;',
    '  background:#0A1222;color:#E6EEF6;font-family:' + FONT + '}',
    'html.pvx-scope-light .pvx-scope-box{background:#F2F4F8;color:#0E1A2B}',
    '.pvx-scope-box .c{max-width:420px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px}',
    '.pvx-scope-box h1{margin:0;font-size:1.75rem;line-height:1.2;font-weight:700;letter-spacing:-.01em}',
    '.pvx-scope-box p{margin:0;font-size:.9375rem;line-height:1.45;color:#A7C2D8}',
    'html.pvx-scope-light .pvx-scope-box p{color:#52698A}',
    '.pvx-scope-box .acts{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:8px}',
    '.pvx-scope-box a,.pvx-scope-box button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:999px;',
    '  font:inherit;font-weight:600;font-size:.9375rem;text-decoration:none;cursor:pointer;border:0}',
    '.pvx-scope-box a{background:linear-gradient(150deg,#38BDD2,#2C7FB8);color:#fff}',
    '.pvx-scope-box button{background:rgba(255,255,255,.08);color:inherit;box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}',
    'html.pvx-scope-light .pvx-scope-box button{background:#fff;box-shadow:inset 0 0 0 1px rgba(14,26,43,.14)}',
    '.pvx-scope-box a:focus-visible,.pvx-scope-box button:focus-visible{outline:2px solid #38BDD2;outline-offset:3px}',
    /* cc3: the owner is looking at Pravix as a role */
    '.pvx-scope-as{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483002;display:flex;align-items:center;gap:12px;',
    '  max-width:calc(100vw - 24px);box-sizing:border-box;padding:6px 6px 6px 18px;border-radius:999px;background:#0D1730;color:#E6EEF6;border:1px solid rgba(150,185,220,.4);',
    '  box-shadow:0 14px 34px -12px rgba(0,0,0,.55);font:600 .875rem/1.3 ' + FONT + '}',
    '.pvx-scope-as button{flex:none;min-height:44px;padding:0 18px;border-radius:999px;border:0;background:#38BDD2;color:#03242C;font:inherit;font-weight:700;cursor:pointer}',
    '.pvx-scope-as button:focus-visible{outline:2px solid #6FD3E4;outline-offset:3px}',
    '@media (forced-colors:active){.pvx-scope-box a,.pvx-scope-box button,.pvx-scope-as,.pvx-scope-as button{border:1px solid ButtonText}}'
  ].join('\n');
  (document.head || d).appendChild(css);

  /* the owner asked to look as a role: remembered for this tab, never on the Command Center itself */
  var viewRole = null;
  try {
    var asked = new URLSearchParams(location.search).get('pvx-as');
    if (asked && ROLE[asked]) sessionStorage.setItem(AS, asked);
    viewRole = sessionStorage.getItem(AS); if (!ROLE[viewRole]) viewRole = null;
  } catch (e) {}
  if (path.indexOf('/command/') === 0) viewRole = null;

  /* someone this browser last saw without this page (review-only, or with this area closed): keep the page hidden until the record is read */
  var hint = ''; try { hint = localStorage.getItem(HINT) || ''; } catch (e) {}
  if (((hint === '1' || hint === 'ro') && !onHome) || (/c/.test(hint) && hint !== 'ro' && onCare) || (/p/.test(hint) && onProgram)) d.classList.add('pvx-scope-wait');
  var waitT = setTimeout(function () { d.classList.remove('pvx-scope-wait'); }, 4000);   /* never a blank page for long */

  function ready(f) { if (document.body && document.readyState !== 'loading') f(); else document.addEventListener('DOMContentLoaded', f); }
  var box = null, mo = null, who = '', real = null;
  function inert(v) {
    if (!document.body) return;
    [].forEach.call(document.body.children, function (c) {
      if (c === box || c.id === 'pvxScopeAs' || c.tagName === 'SCRIPT' || c.tagName === 'STYLE') return;
      if (v) { if (!c.hasAttribute('data-pvx-scope')) { c.setAttribute('data-pvx-scope', c.hasAttribute('inert') ? '1' : '0'); c.setAttribute('inert', ''); } }
      else if (c.hasAttribute('data-pvx-scope')) { if (c.getAttribute('data-pvx-scope') === '0') c.removeAttribute('inert'); c.removeAttribute('data-pvx-scope'); }
    });
  }
  function esc(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* what covers this page, if anything */
  function spec() {
    var subject = api.viewAs ? 'The ' + ROLE[api.viewAs] + ' role' : who;
    if (api.reviewOnly) return onHome ? null : { key: 'ro', title: 'Intern reviews only', href: HOME, go: 'Open Intern reviews',
      text: subject + ' is set up to review interns. The other Pravix apps aren’t open to this account.' };
    if (onCare && !api.access.care) return { key: 'care', title: 'Patient care apps aren’t open to this account', href: '/directory/', go: 'Open the Directory',
      text: subject + ' is set up without Flow, Rounds, Ultrasound, OR, Treatment, Anesia and Forms. If that’s wrong, ask the hospital’s Pravix owner.' };
    if (onProgram && !api.access.program) return { key: 'program', title: 'The graduate program isn’t open to this account', href: '/directory/', go: 'Open the Directory',
      text: subject + ' is set up without the graduate program’s pages. If that’s wrong, ask the hospital’s Pravix owner.' };
    return null;
  }
  function exitView() {
    try { sessionStorage.removeItem(AS); } catch (e) {}
    var u = new URL(location.href); u.searchParams.delete('pvx-as'); location.replace(u.toString());
  }
  function cover() {
    ready(function () {
      var sp = spec();
      if (!sp) { uncover(); return; }
      var light = /(?:^|;\s*)pvx_theme=light/.test(document.cookie);
      if (!/(?:^|;\s*)pvx_theme=/.test(document.cookie)) { try { light = !(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) {} }
      d.classList.toggle('pvx-scope-light', light);
      d.classList.add('pvx-scope-off');
      var key = sp.key + '|' + (api.viewAs || '');
      if (box && box.getAttribute('data-key') !== key) { box.remove(); box = null; }
      if (!box) {
        box = document.createElement('main'); box.className = 'pvx-scope-box'; box.setAttribute('data-key', key);
        box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-labelledby', 'pvxScopeT'); box.setAttribute('aria-describedby', 'pvxScopeD');
        box.innerHTML = '<div class="c"><h1 id="pvxScopeT">' + esc(sp.title) + '</h1>'
          + '<p id="pvxScopeD">' + esc(sp.text) + '</p>'
          + '<div class="acts"><a id="pvxScopeGo" href="' + esc(sp.href) + '">' + esc(sp.go) + '</a>'
          + '<button type="button" id="pvxScopeOut">' + (api.viewAs ? 'Stop viewing as ' + esc(ROLE[api.viewAs]) : 'Log out') + '</button></div></div>';
        document.body.appendChild(box);
        box.querySelector('#pvxScopeOut').onclick = function () {
          if (api.viewAs) { exitView(); return; }
          try { localStorage.removeItem(HINT); } catch (e) {}
          try { firebase.auth().signOut(); } catch (e) {}
        };
        setTimeout(function () { try { box.querySelector('#pvxScopeGo').focus(); } catch (e) {} }, 60);
      }
      inert(true);
      if (!mo) {   /* the page keeps adding its own cards and banners: keep them out of reach */
        var busy = false;
        mo = new MutationObserver(function () { if (busy || !box) return; busy = true; setTimeout(function () { busy = false; if (box) inert(true); }, 60); });
        mo.observe(document.body, { childList: true });
      }
    });
  }
  function uncover() {
    if (mo) { mo.disconnect(); mo = null; }
    if (box) { box.remove(); box = null; }
    d.classList.remove('pvx-scope-off', 'pvx-scope-light');
    inert(false);
  }
  /* cc3: the top bar keeps only the links this account can open (the bar's own layout skips a hidden link) */
  function nav() {
    ready(function () {
      var touched = false;
      CARE_NAV.concat(PROGRAM_NAV).forEach(function (id) {
        var a = document.getElementById(id); if (!a) return;
        var off = CARE_NAV.indexOf(id) > -1 ? !api.access.care : !api.access.program;
        if (off && !a.hasAttribute('data-pvx-noaccess')) { a.setAttribute('data-pvx-noaccess', a.hidden ? '1' : '0'); a.hidden = true; touched = true; }
        else if (!off && a.hasAttribute('data-pvx-noaccess')) { if (a.getAttribute('data-pvx-noaccess') === '0') a.hidden = false; a.removeAttribute('data-pvx-noaccess'); touched = true; }
      });
      if (touched) { try { if (window.pvxTopbar && pvxTopbar.layout) pvxTopbar.layout(); } catch (e) {} }
    });
  }
  /* cc3: who may admit. Each app asks its own pvxCanAdmit / tsCanAdmit, which follow the Directory's list; once a record
     carries its own answer, that answer decides instead (the rules enforce the same one) */
  function admitGuard(refresh) {
    var wrapped = false;
    ['pvxCanAdmit', 'tsCanAdmit'].forEach(function (k) {
      var f = window[k]; if (typeof f !== 'function' || f.pvxScope) return;
      var g = function () { return api.enforced ? api.access.admit === true : f.apply(this, arguments); };
      g.pvxScope = true; try { window[k] = g; wrapped = true; } catch (e) {}
    });
    if (refresh || wrapped) ['pvxAdmitRefresh', 'tsAdmitRefresh'].forEach(function (k) { try { if (typeof window[k] === 'function') window[k](); } catch (e) {} });
  }
  function bar() {
    ready(function () {
      var old = document.getElementById('pvxScopeAs'); if (old) old.remove();
      if (!api.viewAs) return;
      var b = document.createElement('div'); b.id = 'pvxScopeAs'; b.className = 'pvx-scope-as'; b.setAttribute('role', 'status');
      var t = document.createElement('span'), x = document.createElement('button');
      t.textContent = 'Viewing as ' + ROLE[api.viewAs] + (api.viewAs !== 'reviewer' && !api.enforced ? ' · roles are off, so nothing is closed' : '');
      x.type = 'button'; x.id = 'pvxScopeAsExit'; x.textContent = 'Exit'; x.onclick = exitView;
      b.appendChild(t); b.appendChild(x); document.body.appendChild(b);
    });
  }
  function clean(a) { if (!a || typeof a !== 'object') return null; var care = a.care !== false; return { care: care, admit: care && a.admit !== false, program: a.program !== false }; }
  /* rec: the signed-in person's own record as {role, access} (access null when the record has none), or null */
  function decide(rec) {
    real = rec || null;
    var role = real ? real.role : null, acc = real ? clean(real.access) : null, ro = role === 'reviewer', as = null;
    if (role === 'owner' && viewRole) {
      as = viewRole; acc = null; ro = as === 'reviewer';
      if (!ro) { try { var t = window.pvxConfig && pvxConfig.get('access.roles'); acc = t ? clean(t[as]) : null; } catch (e) {} }
    }
    api.role = role; api.viewAs = as; api.reviewOnly = ro;
    api.enforced = !!acc && (role !== 'owner' || !!as);            /* the owner's own record is never limited */
    api.access = api.enforced ? acc : all();
    d.classList.toggle('pvx-scope-ro', ro);
    d.classList.remove('pvx-scope-wait'); clearTimeout(waitT);
    if (!as) { try { var h = ro ? '1' : (api.access.care ? '' : 'c') + (api.access.program ? '' : 'p'); if (h) localStorage.setItem(HINT, h); else localStorage.removeItem(HINT); } catch (e) {} }
    if (ro && onHome) ready(function () {   /* the brand goes back to Intern reviews, not the program's Overview */
      [].forEach.call(document.querySelectorAll('a[href$="/sgvp/"]'), function (a) { if (!a.closest('#pvxSubnav')) a.setAttribute('href', HOME); });
    });
    cover(); nav(); bar(); admitGuard(true);
    try { document.dispatchEvent(new CustomEvent('pvx-scope', { detail: { reviewOnly: ro, access: { care: api.access.care, admit: api.access.admit, program: api.access.program }, enforced: api.enforced, viewAs: as } })); } catch (e) {}
  }
  /* an app's own script can arrive after the record was read: its Admit check and its links are looked at again */
  [1000, 4000].forEach(function (ms) { setTimeout(function () { admitGuard(false); if (api.enforced) nav(); }, ms); });
  document.addEventListener('pvx-config', function () { if (viewRole && real && real.role === 'owner') decide(real); });   /* the matrix the owner is looking through arrives with the settings */

  /* cc3: who this account is, for the Command Center's People list. Once a day per browser; a refusal is not retried until tomorrow */
  function seen(u, pid, tok) {
    var email = String(u.email || '').toLowerCase(), key = 'pvx_seen_' + u.uid, day = new Date().toISOString().slice(0, 10);
    if (!email || /(?:^\?|&)watch=1(?:&|$)/.test(location.search)) return;   /* cc6: a page watched from the Command Center writes nothing */
    try { if (localStorage.getItem(key) === day) return; localStorage.setItem(key, day); } catch (e) { return; }
    var base = 'projects/' + pid + '/databases/(default)/documents';
    try {
      fetch('https://firestore.googleapis.com/v1/' + base + ':commit', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ writes: [{ update: { name: base + '/pvx_people/shoreline/who/' + u.uid,
          fields: { uid: { stringValue: u.uid }, email: { stringValue: email }, name: { stringValue: String(u.displayName || '').trim().slice(0, 120) } } },
          updateTransforms: [{ fieldPath: 'seen_at', setToServerValue: 'REQUEST_TIME' }] }] }) }).catch(function () {});
    } catch (e) {}
  }
  /* the signed-in person's own staff_members record (rules: only her own; anyone without one reads nothing) */
  var seq = 0;
  function check(u) {
    var n = ++seq;
    if (!u) { who = ''; decide(null); return; }
    who = u.email || '';
    var cacheKey = 'pvx_scope_' + u.uid, cached = null, had = false;
    try { cached = sessionStorage.getItem(cacheKey); } catch (e) {}
    if (cached !== null) {
      had = true;
      var rec = null; try { rec = cached.charAt(0) === '{' ? JSON.parse(cached) : (cached ? { role: cached, access: null } : null); } catch (e) {}
      decide(rec && rec.role ? rec : null);
    }
    var pid = ''; try { pid = firebase.app().options.projectId; } catch (e) {}
    if (!pid || !window.fetch) { if (!had) decide(null); return; }
    var token = '';
    u.getIdToken().then(function (tok) {
      token = tok;
      return fetch('https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(pid) + '/databases/(default)/documents/staff_members/' + encodeURIComponent(u.uid),
        { headers: { Authorization: 'Bearer ' + tok }, cache: 'no-store' });
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (n !== seq) return;
      var f = (j && j.fields) || {};
      var role = (f.role && f.role.stringValue) || '';
      var ok = f.active && f.active.booleanValue === true && f.tenant_id && f.tenant_id.stringValue === 'shoreline';
      var am = f.access && f.access.mapValue && f.access.mapValue.fields, acc = null;
      if (am) acc = { care: !(am.care && am.care.booleanValue === false), admit: !(am.admit && am.admit.booleanValue === false), program: !(am.program && am.program.booleanValue === false) };
      var rec = ok && role ? { role: role, access: acc } : null;
      try { sessionStorage.setItem(cacheKey, rec ? JSON.stringify(rec) : ''); } catch (e) {}
      decide(rec);
      if (rec) seen(u, encodeURIComponent(pid), token);
    }).catch(function () { if (n === seq && !had) decide(null); });
  }
  var tries = 0;
  (function poll() {
    try {
      if (window.firebase && firebase.apps && firebase.apps.length && firebase.auth) { firebase.auth().onAuthStateChanged(check); return; }
    } catch (e) {}
    if (++tries < 80) setTimeout(poll, 150); else decide(null);
  })();
})();
