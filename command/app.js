/* Pravix Command Center (cc1, Dec 8 2026 — the foundation; cc2 — hospital, top bar and announcement; cc3 — people and roles).
   The owner's page. From here a setting is staged, previewed, published to every staff app and, if needed, undone.

   What is where
   - pvx_config/{hospital}                 the live settings every staff app reads (assets/pvx-config.js)
   - pvx_config/{hospital}/draft/current   the staged changes: [{id, value}] or [{id, unset: true}]
   - pvx_config/{hospital}/log/{000001…}   one entry per published version: who, when, and each change's before and after
   The Firestore rules are what keep all three to the owner (and the live settings readable by the hospital's staff).
   This page only makes that usable; it holds no data of its own, and anyone else who opens it gets a card that says so.

   Publishing is one transaction: the live settings move to the next version together with that version's log entry,
   and the draft is cleared. The rules refuse either half without the other, a skipped or repeated version, and a
   sign-in older than 15 minutes, so the page asks for the password again before it publishes when it has to.
   Undo is a publish too: it puts back what one entry changed, as a new version, and leaves the history intact.

   cc2: the same transaction also writes
   - pvx_public/{hospital}                 the "hospital" and "nav" groups of the new version, for the pages with no
                                           sign-in (the rules refuse a version without it, and anything else in it)
   - pvx_public/{hospital}/assets/{sha256} a logo that was staged, stored once under the SHA-256 of its content; the
                                           settings then hold {asset, w, h}, never the picture itself

   cc3: people and roles. These are not staged: a change to a person takes effect when it is confirmed.
   - staff_members/{uid}                   each person's record: role, active, an optional end time ("until") and, once
                                           roles are turned on, "access" (care, admit, program), which the rules read
   - pvx_people/{hospital}/who/{uid}       who an account is (name, address, last seen), written by that person's own
                                           browser (assets/pvx-scope.js): a staff record holds no name
   - pvx_people/{hospital}/log/{auto id}   one entry per change to a record, written in the same batch as the change
                                           (the rules refuse either without the other)
   What each role can open is the setting access.roles. Turning roles on publishes it and then writes each person's
   three answers onto their record, eight people to a write (the rules can't check more in one).
   This page can't create a sign-in, delete an account or sign someone out everywhere: those need a server.

   Everything on screen is built with createElement and textContent. No setting, name or log entry is ever parsed as
   HTML. */
(function () {
  'use strict';
  if (window.top !== window.self) return;   /* never inside a frame (command/boot.js has already blanked the page): nothing starts, nothing can be clicked */
  var HOSPITAL = { id: 'shoreline', name: 'VCA Shoreline' };
  var FRESH_MS = 14 * 60 * 1000;      /* the rules allow 15 minutes; ask a minute early */
  var IDLE_MS = Math.min(15, Number(window.CC_IDLE_MIN) > 0 ? Number(window.CC_IDLE_MIN) : 15) * 60 * 1000;   /* without a touch, click or key, the page locks (a test can only shorten it) */
  var VIEWS = { home: 'Home', people: 'People', roles: 'Roles', settings: 'Settings', activity: 'Activity' };
  var EXT = window.ccViews || {};      /* cc4: sections kept in files of their own (Insights). Each is {label, view(tools) → what to show, reset()} */
  Object.keys(EXT).forEach(function (k) { VIEWS[k] = EXT[k].label; });
  var U = window.pvxConfig.util, REG = window.ccSettings || [];
  var doc = document, root = doc.documentElement;
  function $(id) { return doc.getElementById(id); }

  firebase.initializeApp({ apiKey: 'AIzaSyCf8iXW_wWRLvHi1G4YnYRH-iLpaDufZQE', authDomain: 'shoreline-flow.firebaseapp.com', projectId: 'shoreline-flow',
    storageBucket: 'shoreline-flow.firebasestorage.app', messagingSenderId: '237404385636', appId: '1:237404385636:web:1ee3ba27f22c946f748a71' });
  var auth = firebase.auth(), db = firebase.firestore();
  var liveRef = db.collection('pvx_config').doc(HOSPITAL.id);
  var draftRef = liveRef.collection('draft').doc('current');
  var logCol = liveRef.collection('log');
  var pubRef = db.collection('pvx_public').doc(HOSPITAL.id);
  var memCol = db.collection('staff_members');
  var whoCol = db.collection('pvx_people').doc(HOSPITAL.id).collection('who');
  var plogCol = db.collection('pvx_people').doc(HOSPITAL.id).collection('log');

  var S = { user: null, owner: false, view: 'home', blocked: false, busy: false,
            live: { seq: 0, values: {}, at: null, by: '' }, draft: [], log: [],
            got: { live: false, draft: false, log: false }, edits: {},
            mem: [], who: {}, plog: [], pgot: { mem: false, who: false, log: false }, pblocked: false,
            open: '', until: {}, add: { uid: '', role: 'staff' }, matrix: null, dir: {}, asked: {} };
  var offs = [], turn = 0;

  /* ── small tools ── */
  function h(tag, a, kids) {
    var e = doc.createElement(tag); a = a || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k]; if (v == null || v === false) return;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c != null && c !== false) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return e;
  }
  function toDate(x) { if (!x) return null; if (typeof x.toDate === 'function') return x.toDate(); var d = new Date(x); return isNaN(d) ? null : d; }
  function when(x) {
    var d = toDate(x); if (!d) return 'just now';
    var t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), n = new Date(), y = new Date(n); y.setDate(n.getDate() - 1);
    if (d.toDateString() === n.toDateString()) return 'today at ' + t;
    if (d.toDateString() === y.toDateString()) return 'yesterday at ' + t;
    return d.toLocaleDateString([], d.getFullYear() === n.getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' }) + ' at ' + t;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function isMap(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function hospName() { var n = S && U.lookup(S.live.values, 'hospital.name'); return typeof n === 'string' && n.trim() ? n.trim() : HOSPITAL.name; }
  function meta(id) { for (var i = 0; i < REG.length; i++) if (REG[i].id === id) return REG[i]; return { id: id, label: id, area: 'Other', type: 'text', help: '' }; }
  function fullName(u) { return (u.displayName || '').trim() || String(u.email || '').split('@')[0].replace(/[._]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
  function initials(n) { var p = n.split(/\s+/).filter(Boolean); return ((p[0] || '').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase(); }
  function ts() { return firebase.firestore.FieldValue.serverTimestamp(); }
  function pad(n) { return ('000000' + n).slice(-6); }
  function say(text) { var l = $('ccLive'); l.textContent = ''; setTimeout(function () { l.textContent = text; }, 30); }
  var toastT = 0;
  function toast(text) {
    var old = doc.querySelector('.cc-toast'); if (old) old.remove();
    var t = h('div', { class: 'cc-toast', text: text }); doc.body.appendChild(t); say(text);
    clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, 6000);
  }
  function plain(err) {
    var c = String((err && err.code) || '');
    if (c === 'cc/cancelled') return '';
    if (c === 'cc/nothing') return 'Nothing to publish: the live settings already match.';
    if (c === 'cc/moved') return 'The live settings changed while this was open. Look again, then publish.';
    if (c === 'cc/busy') return 'Something else is still saving. Try again in a moment.';
    if (err && err.done) return 'Saved for ' + err.done + ' ' + (err.done === 1 ? 'person' : 'people') + ', then stopped. Open Roles to finish.';
    if (/permission-denied/.test(c)) return 'Pravix refused this change. If it keeps happening, the Command Center’s database rules may not be published yet.';
    if (/unavailable|network|deadline|failed-precondition/.test(c)) return 'Couldn’t reach Pravix. Check the connection, then try again.';
    return 'That didn’t go through. Try again.';
  }

  /* a value on screen, in words. The built-in value has no value of its own: it says so, with what the apps do then */
  var TONES = { info: 'Info', warning: 'Warning', critical: 'Critical' };
  function appLabel(m, id) { var a = (m.apps || []).filter(function (x) { return x.id === id; })[0]; return a ? a.label : id; }
  function show(m, v) {
    if (m.type === 'image') return isMap(v) ? 'Image · ' + (v.w || '?') + ' × ' + (v.h || '?') + ' px' : 'Image';
    if (m.type === 'navbar' && isMap(v)) {
      var more = Array.isArray(v.more) ? v.more : [], order = Array.isArray(v.order) ? v.order : [];
      var bar = order.filter(function (id) { return more.indexOf(id) < 0; }).map(function (id) { return appLabel(m, id); });
      var kept = order.filter(function (id) { return more.indexOf(id) > -1; }).map(function (id) { return appLabel(m, id); });
      return 'Bar: ' + (bar.join(', ') || 'nothing') + ' · More: ' + (kept.join(', ') || 'nothing');
    }
    if (m.type === 'roles' && isMap(v)) {
      var off = [];
      (m.roles || []).forEach(function (r) {
        var a = isMap(v[r.id]) ? v[r.id] : {}, no = (m.caps || []).filter(function (c) { return a[c.id] === false || (c.id === 'admit' && a.care === false); }).map(function (c) { return 'no ' + c.short; });
        if (no.length) off.push(r.label + ': ' + no.join(', '));
      });
      return off.length ? off.join(' · ') : 'Every role opens everything';
    }
    if (m.type === 'banner' && isMap(v)) return '“' + String(v.text || '') + '” · ' + (TONES[v.tone] || 'Info') + (v.until ? ' · until ' + when(v.until) : ' · no end time');
    return typeof v === 'string' ? v : v === true ? 'On' : v === false ? 'Off' : JSON.stringify(v);
  }
  function chip(v, m) {
    m = m || { type: 'text' };
    if (v === undefined) {
      if (m.type === 'roles') return h('span', { class: 'cc-val is-builtin', text: 'Not turned on' });
      var b = m.builtin !== undefined ? show(m, m.builtin) : m.type === 'banner' ? 'no announcement' : '';
      return h('span', { class: 'cc-val is-builtin', text: b ? 'Built-in · ' + b : 'Built-in' });
    }
    var t = show(m, v);
    return h('span', { class: m.type && m.type !== 'text' ? 'cc-val is-words' : 'cc-val', text: t.length > 220 ? t.slice(0, 217) + '…' : t });
  }
  function changeLine(c) {
    var m = meta(c.id);
    return h('li', { class: 'cc-change' }, [h('b', { text: m.label }), ': ',
      chip('before' in c ? c.before : undefined, m), ' → ', chip('after' in c ? c.after : undefined, m)]);
  }
  /* what a set of staged items would really change, against the live settings */
  function changesFor(values, items) {
    var out = [];
    (items || []).forEach(function (it) {
      if (!it || !U.safeId(it.id)) return;
      var b = U.lookup(values, it.id), a = it.unset ? undefined : it.value;
      if ((b === undefined) === (a === undefined) && U.same(b, a)) return;
      var c = { id: it.id }; if (b !== undefined) c.before = U.clone(b); if (a !== undefined) c.after = U.clone(a);
      out.push(c);
    });
    return out;
  }
  function staged() { return changesFor(S.live.values, S.draft); }

  /* ── who may be here ── */
  function gate(mode, text) {
    var open = mode === 'open';
    $('ccGate').hidden = open; $('ccView').hidden = !open; $('ccTabs').hidden = !open; $('ccFoot').hidden = !open;
    $('ccOwnerOnly').hidden = !open; $('ccHospital').hidden = !open; $('ccMe').hidden = !open; $('ccLogout').hidden = !open; $('ccWallBtn').hidden = !open;
    if (open) return;
    wallOff(true);
    $('ccGateText').textContent = text;
    $('ccGateSpin').hidden = mode !== 'loading';
    $('ccSignIn').hidden = mode !== 'signin';
    $('ccGateOut').hidden = mode !== 'denied';
    $('ccGateRetry').hidden = mode !== 'offline';
    if (mode === 'signin') setTimeout(function () { try { $('ccEmail').focus(); } catch (e) {} }, 50);
  }
  function stop() { offs.forEach(function (f) { try { f(); } catch (e) {} }); offs = []; }
  function reset() {
    stop(); S.owner = false; S.blocked = false; S.busy = false; S.draft = []; S.log = []; S.edits = {};
    S.live = { seq: 0, values: {}, at: null, by: '' }; S.got = { live: false, draft: false, log: false };
    S.mem = []; S.who = {}; S.plog = []; S.pgot = { mem: false, who: false, log: false }; S.pblocked = false;
    S.open = ''; S.until = {}; S.add = { uid: '', role: 'staff' }; S.matrix = null; S.dir = {}; S.asked = {};
    hold = false; root.classList.remove('cc-dragging');      /* a row that was being dragged when the sign-in ended is let go */
    Object.keys(EXT).forEach(function (k) { try { if (EXT[k].reset) EXT[k].reset(); } catch (e) {} });      /* what a section had read goes with the sign-in */
    $('ccView').replaceChildren(); unlock(true); closeSheets(); doc.title = 'Command Center · Pravix';
  }
  /* the person's own staff_members record says whether they are the owner (the rules let each person read only their own).
     No record, another role, another hospital or a refusal: the card. No answer at all: say so, and offer to try again. */
  function admit(u) {
    var mine = ++turn; reset(); S.user = u || null;
    if (!u) { gate('signin', 'Sign in with your Pravix account.'); return; }
    gate('loading', 'Opening…');
    var no = (u.email || 'This account') + ' can’t open the Command Center. It’s for the owner of Pravix.';
    db.collection('staff_members').doc(u.uid).get().then(function (s) {
      if (mine !== turn) return;
      var d = s && s.exists ? s.data() : null;
      if (d && d.active === true && d.tenant_id === HOSPITAL.id && d.role === 'owner') openFor(u); else gate('denied', no);
    }).catch(function (e) {
      if (mine !== turn) return;
      if (/permission-denied|unauthenticated/.test(String((e && e.code) || ''))) gate('denied', no);
      else gate('offline', 'Couldn’t reach Pravix. Check the connection, then try again.');
    });
  }
  auth.onAuthStateChanged(function (u) {
    if (u && S.user && S.owner && u.uid === S.user.uid) { S.user = u; return; }   /* the same person, already in: nothing to redo */
    admit(u);
  });
  $('ccGateTry').addEventListener('click', function () { admit(auth.currentUser); });
  $('ccSignIn').addEventListener('submit', function (e) {
    e.preventDefault(); var go = $('ccSignInGo'), err = $('ccSignInErr'); err.textContent = ''; go.disabled = true;
    auth.signInWithEmailAndPassword($('ccEmail').value.trim(), $('ccPassword').value).then(function () { $('ccPassword').value = ''; })
      .catch(function (x) { err.textContent = /network/i.test((x && x.code) || '') ? 'Couldn’t reach Pravix. Check the connection.' : 'That email or password didn’t work.'; })
      .then(function () { go.disabled = false; });
  });
  function logout() { try { auth.signOut(); } catch (e) {} }
  $('ccGateLogout').addEventListener('click', logout);
  $('ccGateRetryOut').addEventListener('click', logout);
  $('ccLogout').addEventListener('click', logout);

  function openFor(u) {
    S.owner = true; lastAct = Date.now();
    var n = fullName(u);
    $('ccAvatar').textContent = initials(n); $('ccMeName').textContent = n;
    $('ccLogout').setAttribute('aria-label', 'Log out ' + n);
    $('ccHospital').textContent = hospName();
    gate('open'); route();
    Object.keys(EXT).forEach(function (k) { try { if (EXT[k].open) EXT[k].open(KIT); } catch (e) {} });      /* cc5: a section that listens (Pulse) starts with the sign-in, so its tab can count */
    function refused(e) { if (/permission-denied/.test(String((e && e.code) || ''))) { S.blocked = true; S.got = { live: true, draft: true, log: true }; draw(); } }
    offs.push(liveRef.onSnapshot(function (s) {
      var d = s.exists ? s.data() : null;
      S.live = d ? { seq: Number(d.seq) || 0, values: (d.values && typeof d.values === 'object') ? d.values : {}, at: d.published_at || null, by: d.published_by || '' }
                 : { seq: 0, values: {}, at: null, by: '' };
      S.got.live = true; S.blocked = false; draw();
    }, refused));
    offs.push(draftRef.onSnapshot(function (s) {
      var d = s.exists ? s.data() : null; S.draft = d && Array.isArray(d.items) ? d.items : []; S.got.draft = true; draw();
    }, refused));
    offs.push(logCol.orderBy('seq', 'desc').limit(100).onSnapshot(function (q) {
      var rows = []; q.forEach(function (x) { rows.push(x.data()); });
      rows.sort(function (a, b) { return (b.seq || 0) - (a.seq || 0); }); S.log = rows; S.got.log = true; draw();
    }, refused));
    /* cc3: the hospital's staff records, who each account is, and the log of changes to them */
    function pRefused(e) { if (/permission-denied/.test(String((e && e.code) || ''))) { S.pblocked = true; S.pgot = { mem: true, who: true, log: true }; draw(); } }
    offs.push(memCol.where('tenant_id', '==', HOSPITAL.id).onSnapshot(function (q) {
      var rows = []; q.forEach(function (x) { rows.push(member(x.id, x.data() || {})); });
      S.mem = rows; S.pgot.mem = true; S.pblocked = false; draw();
    }, pRefused));
    offs.push(whoCol.onSnapshot(function (q) {
      var by = {}; q.forEach(function (x) { by[x.id] = x.data() || {}; });
      S.who = by; S.pgot.who = true; directory(); draw();
    }, pRefused));
    offs.push(plogCol.orderBy('at', 'desc').limit(100).onSnapshot(function (q) {
      var rows = []; q.forEach(function (x) { var d = x.data() || {}; d.id = x.id; rows.push(d); });
      rows.sort(function (a, b) { return (toDate(b.at) || 0) - (toDate(a.at) || 0); }); S.plog = rows; S.pgot.log = true; draw();
    }, pRefused));
  }

  /* ── staging ── */
  function saveDraft(items) {
    var p = items.length ? draftRef.set({ items: items, updated_at: ts(), updated_by_uid: S.user.uid }) : draftRef.delete();
    return p.catch(function (e) { toast(plain(e)); });
  }
  function stage(id, value) {       /* value undefined: back to the built-in value */
    var items = S.draft.filter(function (x) { return x && x.id !== id; }), liveV = U.lookup(S.live.values, id);
    if (value === undefined) { if (liveV !== undefined) items.push({ id: id, unset: true }); }
    else if (!U.same(value, liveV) || liveV === undefined) items.push({ id: id, value: value });
    delete S.edits[id];
    return saveDraft(items);
  }
  function unstage(id) { delete S.edits[id]; return saveDraft(S.draft.filter(function (x) { return x && x.id !== id; })); }

  /* ── publishing (and undo, which is a publish of what an entry changed, reversed) ── */
  function authAge() {
    return S.user.getIdTokenResult().then(function (r) { var t = Date.parse(r && r.authTime); return isNaN(t) ? Infinity : Date.now() - t; })
      .catch(function () { return Infinity; });
  }
  function ensureFresh(force) {
    return (force ? Promise.resolve(Infinity) : authAge()).then(function (age) { return age < FRESH_MS ? null : askPassword('publish'); });
  }
  /* one transaction: the next version of the live settings, its log entry and (for a publish) the cleared draft.
     `items` are the ones the sheet listed and `expect` the version they were listed against: if someone (another tab)
     published in between, nothing is written and the owner is told to look again. */
  /* a staged logo is {data: 'data:image/png;base64,…'}. To publish it, the picture goes to its own document, named by
     the SHA-256 of its content (the rules check the name), and the setting keeps only {asset, w, h}. */
  function hex(buf) { return [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function prepare(items) {
    var out = [], assets = [], jobs = [];
    (items || []).forEach(function (it, i) {
      out.push(it);
      var v = it && !it.unset ? it.value : null;
      if (!isMap(v) || typeof v.data !== 'string') return;
      var b64 = v.data.slice(v.data.indexOf(',') + 1);
      jobs.push(crypto.subtle.digest('SHA-256', new TextEncoder().encode(b64)).then(function (d) {
        var id = hex(d);
        out[i] = { id: it.id, value: { asset: id, w: Number(v.w) || 1, h: Number(v.h) || 1 } };
        if (!assets.some(function (a) { return a.id === id; })) assets.push({ id: id, b64: b64, w: Math.round(Number(v.w)) || 1, h: Math.round(Number(v.h)) || 1 });
      }));
    });
    return Promise.all(jobs).then(function () { return { items: out, assets: assets }; });
  }
  function write(kind, items0, expect, undoOf, keepDraft) {
    var me = S.user, email = String(me.email || '').toLowerCase();
    return prepare(items0).then(function (ready) {
      var items = ready.items;
      return db.runTransaction(function (tx) {
        var refs = ready.assets.map(function (a) { return pubRef.collection('assets').doc(a.id); });
        return Promise.all([tx.get(liveRef)].concat(refs.map(function (r) { return tx.get(r); }))).then(function (got) {
          var ls = got[0], cur = ls.exists ? ls.data() : null, values = cur && cur.values && typeof cur.values === 'object' ? cur.values : {};
          var seq = cur ? Number(cur.seq) || 0 : 0;
          if (seq !== expect) { var moved = new Error('moved'); moved.code = 'cc/moved'; throw moved; }
          var changes = changesFor(values, items);
          if (!changes.length) { var none = new Error('nothing'); none.code = 'cc/nothing'; throw none; }
          var n = seq + 1, id = pad(n), next = U.apply(values, items), open = {};
          var entry = { seq: n, at: ts(), by: email, by_uid: me.uid, kind: kind, changes: changes,
            summary: changes.map(function (c) { return meta(c.id).label; }).join(', ').slice(0, 300) };
          if (undoOf) entry.undo_of = undoOf;
          tx.set(liveRef, { tenant_id: HOSPITAL.id, seq: n, log_id: id, values: next,
            published_at: ts(), published_by: email, published_by_uid: me.uid });
          tx.set(logCol.doc(id), entry);
          /* the public copy: these two groups exactly as the live settings now have them, and nothing else */
          ['hospital', 'nav'].forEach(function (g) { if (Object.prototype.hasOwnProperty.call(next, g)) open[g] = next[g]; });
          tx.set(pubRef, { tenant_id: HOSPITAL.id, seq: n, values: open, updated_at: ts() });
          ready.assets.forEach(function (a, i) {
            if (got[i + 1].exists) return;        /* the same picture was published before: it is stored once */
            tx.set(refs[i], { mime: 'image/png', b64: a.b64, w: a.w, h: a.h, bytes: Math.floor(a.b64.length * 3 / 4), created_at: ts(), created_by_uid: me.uid });
          });
          if (kind === 'publish' && !keepDraft) tx.delete(draftRef);     /* cc3: Roles publishes its one setting and leaves whatever else is staged */
          return n;
        });
      });
    });
  }
  function publish(kind, items, expect, undoOf) {
    if (S.busy) return Promise.reject({ code: 'cc/busy' });
    S.busy = true;
    var again = false;
    function go(force) {
      return ensureFresh(force).then(function () { return write(kind, items, expect, undoOf); }).catch(function (e) {
        /* this computer's clock can disagree with the server's about "15 minutes": ask once, then try once more */
        if (!again && /permission-denied/.test(String((e && e.code) || ''))) { again = true; return go(true); }
        throw e;
      });
    }
    return go(false).then(function (n) {
      S.busy = false;
      toast(kind === 'undo' ? 'Version ' + undoOf + ' is undone. That is version ' + n + '.' : 'Version ' + n + ' is live. Staff apps pick it up within about ten minutes.');
      try { window.pvxConfig.refresh(); } catch (e) {}
      return n;
    }, function (e) { S.busy = false; throw e; });
  }
  function undoPlan(entry) {
    var items = [], skipped = 0;
    (entry.changes || []).forEach(function (c) {
      var cur = U.lookup(S.live.values, c.id);
      var still = 'after' in c ? (cur !== undefined && U.same(cur, c.after)) : cur === undefined;
      if (!still) { skipped++; return; }
      items.push('before' in c ? { id: c.id, value: c.before } : { id: c.id, unset: true });
    });
    return { items: items, skipped: skipped };
  }
  function undoneBy(seq) { for (var i = 0; i < S.log.length; i++) if (S.log[i].undo_of === seq) return S.log[i].seq; return 0; }

  /* ── sheets ── */
  var confirmRun = null;
  function confirmSheet(o) {
    var d = $('ccConfirm');
    $('ccConfirmTitle').textContent = o.title; $('ccConfirmText').textContent = o.text; $('ccConfirmErr').textContent = '';
    var rows = o.lines ? o.lines.map(function (t) { return h('li', { class: 'cc-change', text: t }); }) : (o.changes || []).map(changeLine);
    $('ccConfirmList').replaceChildren.apply($('ccConfirmList'), rows); $('ccConfirmList').hidden = !rows.length;
    var go = $('ccConfirmGo'); go.textContent = o.action; go.disabled = false; $('ccConfirmCancel').disabled = false;
    go.className = o.danger ? 'cc-btn is-danger' : 'cc-btn is-primary';
    confirmRun = o.run;
    if (!d.open) d.showModal();
  }
  $('ccConfirmForm').addEventListener('submit', function (e) {
    e.preventDefault(); if (!confirmRun) return;
    var go = $('ccConfirmGo'), err = $('ccConfirmErr'); err.textContent = ''; go.disabled = true;
    confirmRun().then(function () { confirmRun = null; if ($('ccConfirm').open) $('ccConfirm').close(); })
      .catch(function (x) { err.textContent = plain(x); go.disabled = false; });
  });
  $('ccConfirmCancel').addEventListener('click', function () { confirmRun = null; $('ccConfirm').close(); });
  /* the sheet's "close" arrives a moment after it closes: if another question is already open by then, it is left alone.
     A menu that was changed and then cancelled goes back to what is saved. */
  $('ccConfirm').addEventListener('close', function () { if (!$('ccConfirm').open) confirmRun = null; draw(); });

  var passDone = null, passMode = '';
  function askPassword(mode) {
    var d = $('ccPass'); passMode = mode;
    var acct = S.user.email || 'your account', wall = mode === 'wall-exit' || mode === 'wall-names';
    $('ccPassTitle').textContent = mode === 'lock' ? 'Command Center is locked' : wall ? 'Wall mode is locked' : 'Enter your password to continue';
    $('ccPassText').textContent = mode === 'lock' ? 'Nobody used this page for 15 minutes. Enter the password for ' + acct + ' to carry on.'
      : wall ? 'It locked itself after 15 minutes, so the screen keeps showing but nobody can change it. Enter the password for ' + acct + ' to ' + (mode === 'wall-names' ? 'show patient names.' : 'leave Wall mode.')
      : 'A change that reaches every app needs a sign-in from the last 15 minutes. Enter the password for ' + acct + '.';
    $('ccPassCancel').textContent = mode === 'lock' ? 'Log out' : 'Cancel';
    $('ccPassGo').textContent = mode === 'lock' ? 'Unlock' : 'Continue';
    $('ccPassErr').textContent = ''; $('ccPassInput').value = ''; $('ccPassGo').disabled = false;
    return new Promise(function (res, rej) {
      passDone = { ok: res, no: rej };
      if (!d.open) d.showModal();
      setTimeout(function () { try { $('ccPassInput').focus(); } catch (e) {} }, 50);
    });
  }
  function passEnd(ok) {
    var p = passDone; passDone = null; $('ccPassInput').value = '';
    if ($('ccPass').open) $('ccPass').close();
    if (p) { if (ok) p.ok(); else p.no({ code: 'cc/cancelled' }); }
  }
  $('ccPassForm').addEventListener('submit', function (e) {
    e.preventDefault(); if (!passDone || !S.user) return;
    var go = $('ccPassGo'), err = $('ccPassErr'), pw = $('ccPassInput').value; err.textContent = '';
    if (!pw) { err.textContent = 'Enter your password.'; return; }
    go.disabled = true;
    var cred = firebase.auth.EmailAuthProvider.credential(S.user.email, pw);
    S.user.reauthenticateWithCredential(cred).then(function () { lastAct = Date.now(); passEnd(true); }).catch(function (x) {
      var c = String((x && x.code) || '');
      err.textContent = /too-many/.test(c) ? 'Too many tries. Wait a few minutes, then try again.'
        : /network/.test(c) ? 'Couldn’t reach Pravix. Check the connection.' : 'That password didn’t work.';
      go.disabled = false; $('ccPassInput').select();
    });
  });
  $('ccPassCancel').addEventListener('click', function () { if (passMode === 'lock') { passEnd(false); logout(); } else passEnd(false); });
  $('ccPass').addEventListener('cancel', function (e) { if (passMode === 'lock') e.preventDefault(); });   /* Esc doesn't unlock */
  $('ccPass').addEventListener('close', function () {
    if (!passDone) return;
    /* a browser closes a sheet on a second Esc whatever the page says: a locked page puts its sheet straight back */
    if (passMode === 'lock' && locked) { setTimeout(function () { if (passDone && locked && !$('ccPass').open) $('ccPass').showModal(); }, 0); return; }
    passEnd(false);
  });
  function closeSheets() {
    confirmRun = null; if ($('ccConfirm').open) $('ccConfirm').close();
    var p = passDone; passDone = null; if ($('ccPass').open) $('ccPass').close(); if (p) p.no({ code: 'cc/cancelled' });
  }

  /* ── the page locks when nobody is using it ── */
  var lastAct = Date.now(), locked = false;
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) {
    addEventListener(t, function () { if (!locked) lastAct = Date.now(); }, { capture: true, passive: true });
  });
  function unlock(quiet) { locked = false; root.classList.remove('cc-locked'); if (!quiet) lastAct = Date.now(); }
  function lock() {
    if (W.on) { seal(); return; }      /* cc8: a TV keeps showing; what it seals is the way out */
    if (locked || !S.owner) return;
    closeSheets(); Object.keys(EXT).forEach(function (k) { if (EXT[k].lock) EXT[k].lock(); }); locked = true; root.classList.add('cc-locked');
    askPassword('lock').then(function () { unlock(); say('Unlocked.'); }, function () {});
  }
  setInterval(function () { if (S.owner && !locked && !W.sealed && Date.now() - lastAct > IDLE_MS) lock(); }, Math.min(15000, IDLE_MS / 2));
  doc.addEventListener('visibilitychange', function () { if (doc.visibilityState === 'visible' && S.owner && !locked && !W.sealed && Date.now() - lastAct > IDLE_MS) lock(); });

  /* ── cc8 · Wall mode: a TV in the office. Full screen, big type, Pulse then the Today board then Insights, round and round.
     Initials instead of patient names by default; names come back with the switch. After 15 minutes untouched it seals itself:
     the screen keeps showing, and leaving Wall mode or bringing names back asks for the password ── */
  var WALL = [{ v: 'pulse', part: 'live', label: 'Pulse' }, { v: 'pulse', part: 'today', label: 'Today' }, { v: 'insights', label: 'Insights' }];
  var WALL_MS = Math.max(3, Number(window.CC_WALL_SEC) || 20) * 1000;      /* a test can shorten the turn */
  var W = { on: false, i: 0, paused: false, t0: 0, gone: 0, timer: 0, hideT: 0, initials: true, sealed: false, wake: null, fs: false, layer: null, z: 1 };
  try { W.initials = localStorage.getItem('pvx_cc_wall_names') !== '1'; } catch (e) {}
  function wallIco(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  function wallKit() { return W.on ? { part: WALL[W.i].part || '', initials: W.initials } : null; }
  function wallOn() {
    if (W.on || !S.owner || locked) return;
    closeSheets(); Object.keys(EXT).forEach(function (k) { if (EXT[k].lock) EXT[k].lock(); });
    W.on = true; W.sealed = false; W.paused = false; root.classList.add('cc-wall');
    var lay = h('div', { class: 'cc-wall-ui', id: 'ccWall' }, [
      h('div', { class: 'cc-wall-top', id: 'ccWallTop' }, [
        h('span', { class: 'cc-wall-where' }, [h('b', { id: 'ccWallHosp', text: hospName() }), h('span', { class: 'cc-wall-steps', id: 'ccWallSteps', 'aria-hidden': 'true' },
          WALL.map(function (p, i) { return h('i', { 'data-i': String(i), text: p.label }); }))]),
        h('span', { class: 'cc-wall-flags' }, [h('span', { class: 'cc-wall-flag', id: 'ccWallPriv' }), h('span', { class: 'cc-wall-flag is-lock', id: 'ccWallSealed', hidden: true })]),
        h('span', { class: 'cc-wall-clock', id: 'ccWallClock', 'aria-hidden': 'true' }),
        h('span', { class: 'cc-wall-prog', 'aria-hidden': 'true' }, [h('i', { id: 'ccWallProg' })])
      ]),
      h('div', { class: 'cc-wall-bar', id: 'ccWallBar', role: 'toolbar', 'aria-label': 'Wall mode' }, [
        h('div', { class: 'cc-wall-pages', role: 'group', 'aria-label': 'Show' }, WALL.map(function (p, i) {
          return h('button', { type: 'button', class: 'cc-wall-page', 'data-wall': String(i), 'aria-pressed': 'false', text: p.label, onclick: function () { wallGo(i, true); } }); })),
        h('button', { type: 'button', class: 'cc-btn cc-wall-pause', id: 'ccWallPause', onclick: function () { wallPause(!W.paused); } }),
        h('button', { type: 'button', class: 'cc-wall-switch', id: 'ccWallNames', role: 'switch', 'aria-checked': 'false', onclick: function () { wallNames(W.initials); } },
          [h('span', { class: 'cc-wall-knob', 'aria-hidden': 'true' }), 'Patient names']),
        h('button', { type: 'button', class: 'cc-btn is-primary', id: 'ccWallExit', onclick: wallExit, text: 'Exit Wall mode' })
      ])
    ]);
    doc.body.appendChild(lay); W.layer = lay;
    $('ccWallSealed').innerHTML = wallIco('<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.3 10.5V8a3.7 3.7 0 0 1 7.4 0v2.5"/>') + '<span>Locked</span>';
    ['ccBar', 'ccTabs', 'ccFoot'].forEach(function (id) { $(id).inert = true; });
    try { if (doc.documentElement.requestFullscreen && !doc.fullscreenElement) doc.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(function () { W.fs = true; }, function () {}); } catch (e) {}
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { W.wake = l; }, function () {}); } catch (e) {}      /* the TV doesn't dim */
    wallFlags(); wallGo(0); wallShow();
    W.timer = setInterval(wallTick, 250); wallTick();
    say('Wall mode. It shows Pulse, the Today board and Insights in turn, every ' + Math.round(WALL_MS / 1000) + ' seconds. Escape leaves it.');
  }
  function wallGo(i, by) {
    W.i = (i + WALL.length) % WALL.length; W.t0 = Date.now(); W.gone = 0;
    S.view = WALL[W.i].v; paint(); wallFit();
    [].forEach.call(W.layer.querySelectorAll('[data-wall]'), function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-wall') === W.i)); });
    [].forEach.call(W.layer.querySelectorAll('#ccWallSteps i'), function (b) { b.classList.toggle('is-on', +b.getAttribute('data-i') === W.i); });
    if (by) { say(WALL[W.i].label + '.'); wallShow(); }
  }
  function wallTick() {
    if (!W.on) return;
    var now = Date.now(), el = W.paused ? W.gone : now - W.t0;
    if (!W.paused && el >= WALL_MS) { wallGo(W.i + 1); el = 0; }
    $('ccWallProg').style.transform = 'scaleX(' + Math.min(1, el / WALL_MS).toFixed(4) + ')';
    var c = new Date(now), t = c.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    if ($('ccWallClock').textContent !== t) $('ccWallClock').textContent = t;
    if (now - (W.fitAt || 0) > 4000) wallFit();
    if (!W.sealed && S.owner && Date.now() - lastAct > IDLE_MS) seal();
  }
  /* the page grows to fill the screen, and shrinks a little when there is more than fits */
  function wallFit() {
    if (!W.on) return; W.fitAt = Date.now();
    var v = $('ccView'), wz = Math.max(1, Math.min(2.6, innerWidth / 1240)), top = 72 * wz;
    root.style.setProperty('--wz', String(Math.round(wz * 100) / 100));
    v.style.zoom = '1'; var hgt = v.scrollHeight || 1;
    var z = Math.max(1, Math.min(wz, (innerHeight - top - 40) / hgt));      /* never smaller than the page itself: what doesn't fit scrolls */
    v.style.zoom = String(Math.round(z * 100) / 100); W.z = z;
  }
  function wallPause(p) {
    if (!W.on) return;
    if (p) { W.gone = Date.now() - W.t0; W.paused = true; } else { W.t0 = Date.now() - W.gone; W.paused = false; }
    wallFlags(); say(p ? 'Paused on ' + WALL[W.i].label + '.' : 'Playing.');
  }
  function wallFlags() {
    var b = $('ccWallPause'); if (!b) return;
    b.innerHTML = W.paused ? wallIco('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>') + '<span>Play</span>' : wallIco('<path d="M9 5.5v13M15 5.5v13"/>') + '<span>Pause</span>';
    b.setAttribute('aria-label', W.paused ? 'Play' : 'Pause');
    $('ccWallNames').setAttribute('aria-checked', String(!W.initials));
    $('ccWallPriv').textContent = W.initials ? 'Initials only' : 'Names shown';
    $('ccWallPriv').classList.toggle('is-names', !W.initials);
    $('ccWallSealed').hidden = !W.sealed;
    root.classList.toggle('cc-wall-sealed', W.sealed);
  }
  function wallNames(show) {
    if (!W.on) return;
    var go = function () { W.initials = !show; try { localStorage.setItem('pvx_cc_wall_names', show ? '1' : '0'); } catch (e) {} wallFlags(); paint(); say(show ? 'Patient names shown.' : 'Initials only.'); };
    if (show && W.sealed) askPassword('wall-names').then(function () { W.sealed = false; lastAct = Date.now(); go(); }, function () { wallFlags(); });      /* hiding names never asks */
    else go();
  }
  function seal() { if (!W.on || W.sealed) return; closeSheets(); W.sealed = true; wallFlags(); say('Wall mode locked. It keeps showing; the password ends it.'); }
  function wallExit() {
    if (!W.on) return;
    if (W.sealed) askPassword('wall-exit').then(function () { wallOff(); say('Wall mode ended.'); }, function () {});
    else { wallOff(); say('Wall mode ended.'); }
  }
  function wallOff(quiet) {
    if (!W || !W.on) return;
    W.on = false; W.sealed = false; clearInterval(W.timer); clearTimeout(W.hideT);
    if (W.layer) W.layer.remove(); W.layer = null;
    root.classList.remove('cc-wall', 'cc-wall-sealed', 'cc-wall-idle'); $('ccView').style.zoom = ''; root.style.removeProperty('--wz');
    ['ccBar', 'ccTabs', 'ccFoot'].forEach(function (id) { $(id).inert = false; });
    try { if (W.fs && doc.fullscreenElement) doc.exitFullscreen(); } catch (e) {} W.fs = false;
    try { if (W.wake) W.wake.release(); } catch (e) {} W.wake = null;
    lastAct = Date.now();
    if (quiet) return;
    route(); try { $('ccWallBtn').focus(); } catch (e) {}
  }
  /* the controls come up when the mouse moves or a key is pressed, and fade after a few seconds */
  function wallShow() {
    if (!W.on) return; root.classList.remove('cc-wall-idle'); clearTimeout(W.hideT);
    W.hideT = setTimeout(function () { if (W.on && !W.layer.querySelector('.cc-wall-bar').contains(doc.activeElement) && !W.over) root.classList.add('cc-wall-idle'); }, 4000);
  }
  $('ccWallBtn').addEventListener('click', wallOn);
  ['pointermove', 'pointerdown', 'keydown'].forEach(function (t) { addEventListener(t, function () { if (W.on) wallShow(); }, { passive: true }); });
  addEventListener('focusin', function (e) { if (W.on && W.layer && W.layer.contains(e.target)) wallShow(); });
  addEventListener('pointerover', function (e) { if (W.on && W.layer) W.over = W.layer.querySelector('.cc-wall-bar').contains(e.target); });
  addEventListener('resize', function () { if (W.on) wallFit(); });
  addEventListener('keydown', function (e) {
    if (!W.on || $('ccPass').open || $('ccConfirm').open || e.altKey || e.ctrlKey || e.metaKey) return;
    var inBar = W.layer && W.layer.contains(doc.activeElement) && doc.activeElement.tagName === 'BUTTON';
    if (e.key === 'Escape') { e.preventDefault(); wallExit(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); wallGo(W.i + 1, true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); wallGo(W.i - 1, true); }
    else if (e.key === ' ' && !inBar) { e.preventDefault(); wallPause(!W.paused); }
  });
  doc.addEventListener('visibilitychange', function () { if (W.on && doc.visibilityState === 'visible' && !W.wake && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { W.wake = l; }, function () {}); });

  /* ── what the owner sees ── */
  function askPublish() {
    var ch = staged(); if (!ch.length) return;
    var items = S.draft.slice(), at = S.live.seq;
    confirmSheet({ title: 'Publish to every app?', action: 'Publish', changes: ch,
      text: ch.length + ' change' + (ch.length === 1 ? '' : 's') + ' will reach every Pravix app at ' + hospName() + '. You can undo ' + (ch.length === 1 ? 'it' : 'them') + ' from Activity.',
      run: function () { return publish('publish', items, at); } });
  }
  function askUndo(entry) {
    var plan = undoPlan(entry); if (!plan.items.length) return;
    var ch = changesFor(S.live.values, plan.items), at = S.live.seq;
    confirmSheet({ title: 'Undo version ' + entry.seq + '?', action: 'Undo', changes: ch,
      text: 'This puts back what version ' + entry.seq + ' changed, in every app, as a new version.'
        + (plan.skipped ? ' ' + plan.skipped + ' setting' + (plan.skipped === 1 ? ' has' : 's have') + ' changed again since and will be left as ' + (plan.skipped === 1 ? 'it is' : 'they are') + '.' : ''),
      run: function () { return publish('undo', plan.items, at, entry.seq); } });
  }
  function stagedCard() {
    var ch = staged(), n = ch.length;
    if (!n) return h('section', { class: 'cc-card cc-pad', 'aria-label': 'Staged changes' }, [
      h('h3', { text: 'Nothing is staged' }),
      h('p', { class: 'cc-note', text: 'Change a setting to stage it. Nothing reaches the apps until you publish.' }),
      S.view === 'settings' ? null : h('div', { class: 'cc-actions' }, [h('a', { class: 'cc-btn', href: '#settings', text: 'Open Settings' })])
    ]);
    return h('section', { class: 'cc-card cc-pad is-staged', 'aria-label': 'Staged changes' }, [
      h('div', { class: 'cc-card-head' }, [h('h3', { text: n + ' change' + (n === 1 ? '' : 's') + ' staged' }), h('span', { class: 'cc-warn-text', text: 'Not live yet' })]),
      h('ul', { class: 'cc-plain-list' }, ch.map(changeLine)),
      h('div', { class: 'cc-actions' }, [
        h('button', { type: 'button', class: 'cc-btn', id: 'ccDiscardAll', text: 'Discard', onclick: function () { S.edits = {}; saveDraft([]); } }),
        h('a', { class: 'cc-btn', id: 'ccPreview', href: '/?pvx-preview=1', target: '_blank', rel: 'noopener', text: 'Preview in Flow' }),
        h('button', { type: 'button', class: 'cc-btn is-primary', id: 'ccPublish', text: 'Publish to all apps', disabled: S.blocked, onclick: askPublish })
      ])
    ]);
  }
  function blockedBanner() {
    return h('div', { class: 'cc-banner', role: 'status' }, [
      h('p', {}, [h('b', { text: 'The Command Center can’t save yet. ' }),
        'Its database rules aren’t published. In GitHub, open the shoreline repository, then Actions, then “Publish Firestore rules”, and run it. Then reload this page.'])
    ]);
  }
  function entryRow(e, withUndo) {
    var by = undoneBy(e.seq), plan = withUndo && !by ? undoPlan(e) : null;
    var title = 'Version ' + e.seq + ' · ' + (e.kind === 'undo' ? 'Undid version ' + e.undo_of : 'Published');
    return h('li', {}, [
      h('div', { class: 'cc-row-main' }, [
        h('div', { class: 'cc-row-title', text: title }),
        h('div', { class: 'cc-row-sub', text: cap(when(e.at)) + ' · ' + (e.by || 'unknown') }),
        h('ul', { class: 'cc-plain-list cc-row-changes' }, (e.changes || []).map(changeLine))
      ]),
      by ? h('span', { class: 'cc-tag', text: 'Undone in version ' + by })
        : !withUndo ? null
        : plan.items.length ? h('button', { type: 'button', class: 'cc-btn', id: 'ccUndo' + e.seq, text: 'Undo', 'aria-label': 'Undo version ' + e.seq, disabled: S.blocked, onclick: function () { askUndo(e); } })
        : h('span', { class: 'cc-tag', text: 'Changed again since' })
    ]);
  }
  function loading() { return h('div', { class: 'cc-card cc-empty', role: 'status', text: 'Loading…' }); }

  function viewHome() {
    var L = S.live, ch = staged();
    var today = new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    return [
      h('header', { class: 'cc-head' }, [
        h('div', {}, [h('h1', { text: 'Command Center' }), h('p', { class: 'cc-sub', text: hospName() + ' · ' + today })]),
        h('span', { class: 'cc-tag' }, [h('span', { class: 'cc-dot ' + (S.blocked ? 'is-warn' : 'is-ok'), 'aria-hidden': 'true' }), S.blocked ? 'Setup needed' : 'Ready'])
      ]),
      S.blocked ? blockedBanner() : null,
      h('div', { class: 'cc-cols' }, [
        h('section', { class: 'cc-main-col', 'aria-labelledby': 'ccLiveH' }, [
          h('div', { class: 'cc-col-head' }, [h('h2', { id: 'ccLiveH', text: 'Live settings' }), h('span', { class: 'cc-tag', text: 'What every app is using' })]),
          h('div', { class: 'cc-stats' }, [
            h('div', { class: 'cc-card cc-stat' }, [
              h('div', { class: 'cc-stat-label', text: 'Version' }),
              h('div', { class: 'cc-stat-value', id: 'ccVersion', text: L.seq ? String(L.seq) : 'Built-in' }),
              h('div', { class: 'cc-stat-sub', text: L.seq ? 'Published ' + when(L.at) + ' by ' + (L.by || 'unknown') : 'Nothing published yet. Every app uses its built-in settings.' })
            ]),
            h('div', { class: 'cc-card cc-stat' }, [
              h('div', { class: 'cc-stat-label', text: 'Staged changes' }),
              h('div', { class: 'cc-stat-value', id: 'ccStagedN', text: String(ch.length) }),
              h('div', { class: 'cc-stat-sub', text: ch.length ? 'Not live yet' : 'Nothing waiting' })
            ]),
            peopleStat()
          ]),
          h('section', { class: 'cc-card', 'aria-labelledby': 'ccRecentH' }, [
            h('div', { class: 'cc-card-head' }, [h('h3', { id: 'ccRecentH', text: 'Recent activity' }), S.log.length ? h('a', { class: 'cc-btn is-quiet', href: '#activity', text: 'See all' }) : null]),
            S.log.length ? h('ul', { class: 'cc-rows' }, S.log.slice(0, 3).map(function (e) { return entryRow(e, false); }))
              : h('p', { class: 'cc-empty', text: 'No changes yet. The first thing you publish shows up here.' })
          ])
        ]),
        h('aside', { class: 'cc-side-col', 'aria-labelledby': 'ccCtlH' }, [
          h('div', { class: 'cc-col-head' }, [h('h2', { id: 'ccCtlH', text: 'Controls' }), h('span', { class: 'cc-tag is-accent', text: 'Applies to every app' })]),
          stagedCard(),
          h('section', { class: 'cc-card cc-pad', 'aria-labelledby': 'ccHowH' }, [
            h('h3', { id: 'ccHowH', text: 'How a change reaches the apps' }),
            h('ol', { class: 'cc-plain-list' }, [
              h('li', {}, [h('b', { text: 'Stage. ' }), 'Change a setting. Nothing reaches the apps yet.']),
              h('li', {}, [h('b', { text: 'Preview. ' }), 'Open any app with the staged change. Only you see it.']),
              h('li', {}, [h('b', { text: 'Publish. ' }), 'Staff apps pick it up within about ten minutes, or the next time a page opens.']),
              h('li', {}, [h('b', { text: 'Undo. ' }), 'Every version is in Activity and can be put back.'])
            ])
          ]),
          h('section', { class: 'cc-card cc-pad', 'aria-labelledby': 'ccSafeH' }, [
            h('h3', { id: 'ccSafeH', text: 'Protection' }),
            h('ul', { class: 'cc-plain-list' }, [
              h('li', { text: 'Only the owner’s account opens this page’s data. The database enforces it.' }),
              h('li', { text: 'Publishing asks for your password again after 15 minutes.' }),
              h('li', { text: 'The page locks after 15 minutes without use.' }),
              h('li', { text: 'Every change is logged. Entries can’t be edited or deleted.' })
            ])
          ])
        ])
      ])
    ];
  }

  /* ── one setting: its live and staged value, then the editor for its kind ── */
  function stagedItem(id) { var st = null; S.draft.forEach(function (x) { if (x && x.id === id) st = x; }); return st; }
  function rowShell(m, st, liveV, labelFor, edit) {
    return h('li', { class: 'cc-setting', 'data-setting': m.id }, [
      h('div', { class: 'cc-row-main' }, [
        labelFor ? h('label', { class: 'cc-row-title', for: labelFor, text: m.label }) : h('div', { class: 'cc-row-title', id: labelId(m), text: m.label }),
        h('div', { class: 'cc-row-sub', text: m.help || '' }),
        h('div', { class: 'cc-kv' }, [h('span', { text: 'Live' }), h('span', {}, [chip(liveV, m)])]),
        st ? h('div', { class: 'cc-kv' }, [h('span', { text: 'Staged' }), h('span', {}, [chip(st.unset ? undefined : st.value, m)])]) : null
      ]),
      h('div', { class: 'cc-setting-edit' }, edit)
    ]);
  }
  function key(m) { return 'ccSet-' + m.id.replace(/\./g, '-'); }
  function labelId(m) { return key(m) + '-label'; }
  function endButtons(m, st, shownV, builtinWord) {
    var k = key(m);
    return [
      st ? h('button', { type: 'button', class: 'cc-btn', id: k + '-discard', text: 'Discard staged', onclick: function () { unstage(m.id); } }) : null,
      shownV !== undefined ? h('button', { type: 'button', class: 'cc-btn', id: k + '-builtin', text: builtinWord || 'Use built-in', onclick: function () { stage(m.id, undefined); } }) : null
    ];
  }

  function textRow(m) {
    var liveV = U.lookup(S.live.values, m.id), st = stagedItem(m.id);
    var shownV = st ? (st.unset ? undefined : st.value) : liveV;
    var text = m.id in S.edits ? S.edits[m.id] : (typeof shownV === 'string' ? shownV : '');
    var inputId = key(m);
    function typed() { var v = String(S.edits[m.id] != null ? S.edits[m.id] : text).trim(); return v ? v.slice(0, m.max || 500) : undefined; }
    function changed() { var v = typed(); return !((v === undefined) === (shownV === undefined) && U.same(v, shownV)); }
    var stageBtn = h('button', { type: 'button', class: 'cc-btn is-primary', id: inputId + '-stage', text: 'Stage change', disabled: !changed(),
      onclick: function () { stage(m.id, typed()); } });
    var input = h('input', { class: 'cc-input', id: inputId, type: 'text', maxlength: String(m.max || 500), value: text, autocomplete: 'off',
      placeholder: typeof m.builtin === 'string' ? m.builtin : 'Built-in',
      oninput: function (e) { S.edits[m.id] = e.target.value; stageBtn.disabled = !changed(); },
      onkeydown: function (e) { if (e.key === 'Enter' && changed()) { e.preventDefault(); stage(m.id, typed()); } } });
    return rowShell(m, st, liveV, inputId, [input, h('div', { class: 'cc-actions' }, [stageBtn].concat(endButtons(m, st, shownV)))]);
  }

  /* a logo: redrawn here as a PNG (which drops anything a file could carry besides its picture), trimmed of empty
     margins, no taller than four times the top bar's 58 px */
  var LOGO_H = 232, LOGO_W = 960, LOGO_MAX = 300000;
  function readLogo(file) {
    return new Promise(function (done, fail) {
      if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return fail({ code: 'cc/logo-type' });
      if (file.size > 5 * 1024 * 1024) return fail({ code: 'cc/logo-big' });
      var fr = new FileReader();
      fr.onerror = function () { fail({ code: 'cc/logo-read' }); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { fail({ code: 'cc/logo-read' }); };
        img.onload = function () {
          try {
            var w0 = img.naturalWidth, h0 = img.naturalHeight, vector = file.type === 'image/svg+xml';
            if (!w0 || !h0) return fail({ code: 'cc/logo-read' });
            var scale = Math.min(LOGO_H / h0, LOGO_W / w0); if (!vector) scale = Math.min(1, scale);
            for (var turn = 0; turn < 4; turn++, scale *= 0.7) {
              var w = Math.max(1, Math.round(w0 * scale)), hh = Math.max(1, Math.round(h0 * scale));
              var cv = doc.createElement('canvas'); cv.width = w; cv.height = hh;
              var cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, w, hh);
              var box = trimBox(cx.getImageData(0, 0, w, hh));
              if (!box) return fail({ code: 'cc/logo-empty' });
              if (box.w !== w || box.h !== hh) {
                var c2 = doc.createElement('canvas'); c2.width = box.w; c2.height = box.h;
                c2.getContext('2d').drawImage(cv, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h); cv = c2;
              }
              var url = cv.toDataURL('image/png');
              if (url.length <= LOGO_MAX) return done({ data: url, w: cv.width, h: cv.height });
            }
            fail({ code: 'cc/logo-heavy' });
          } catch (e) { fail({ code: 'cc/logo-read' }); }
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function trimBox(d) {    /* the smallest box that holds every pixel that isn't clear */
    var w = d.width, hh = d.height, a = d.data, x0 = w, y0 = hh, x1 = -1, y1 = -1;
    for (var y = 0; y < hh; y++) for (var x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  var LOGO_ERR = { 'cc/logo-type': 'That file isn’t a PNG, SVG, JPEG or WebP image.', 'cc/logo-big': 'That file is over 5 MB. Use a smaller one.',
    'cc/logo-empty': 'That image is completely clear. Choose another.', 'cc/logo-heavy': 'That image is too detailed to store as a logo. Use a simpler one.',
    'cc/logo-read': 'Couldn’t read that image. Try a PNG.' };
  function imageRow(m) {
    var liveV = U.lookup(S.live.values, m.id), st = stagedItem(m.id);
    var shownV = st ? (st.unset ? undefined : st.value) : liveV, k = key(m);
    var pic = h('img', { alt: shownV === undefined ? 'The built-in logo' : 'The ' + (st ? 'staged' : 'live') + ' logo', id: k + '-img' });
    var now = shownV === undefined ? m.builtinSrc : window.pvxConfig.assetNow(shownV);
    if (now) pic.src = now;
    else window.pvxConfig.asset(shownV).then(function (u) { if (u) pic.src = u; });
    var file = h('input', { class: 'cc-file', id: k, type: 'file', accept: 'image/png,image/svg+xml,image/jpeg,image/webp',
      onchange: function (e) {
        var f = e.target.files && e.target.files[0]; if (!f) return;
        readLogo(f).then(function (v) { return stage(m.id, v); }, function (x) { toast(LOGO_ERR[x && x.code] || LOGO_ERR['cc/logo-read']); })
          .then(function () { try { e.target.value = ''; } catch (x) {} });
      } });
    return rowShell(m, st, liveV, k, [
      h('div', { class: 'cc-logo-prev is-' + (m.surface === 'light' ? 'light' : 'dark') }, [pic]),
      h('div', { class: 'cc-note', text: shownV === undefined ? 'The built-in logo, as it sits in the top bar.' : 'As it will sit in the top bar.' }),
      file,
      h('div', { class: 'cc-actions' }, endButtons(m, st, shownV))
    ]);
  }

  /* the top bar: every app link in order, with a "Keep in More" tick. A row is moved by dragging its handle (mouse, pen
     or finger) or with Move up / Move down, which are what the keyboard and a screen reader use: the handle is hidden
     from both, so nothing is announced twice. */
  function navRow(m) {
    var liveV = U.lookup(S.live.values, m.id), st = stagedItem(m.id);
    var shownV = st ? (st.unset ? undefined : st.value) : liveV, k = key(m), ids = m.apps.map(function (a) { return a.id; });
    function norm(v) {     /* every known app exactly once, in the order given; unknown ids dropped */
      v = isMap(v) ? v : m.builtin;
      var order = (Array.isArray(v.order) ? v.order : []).filter(function (id, i, arr) { return ids.indexOf(id) > -1 && arr.indexOf(id) === i; });
      ids.forEach(function (id) { if (order.indexOf(id) < 0) order.push(id); });
      return { order: order, more: order.filter(function (id) { return Array.isArray(v.more) && v.more.indexOf(id) > -1; }) };
    }
    var base = norm(shownV), cur = S.edits[m.id] ? norm(S.edits[m.id]) : base;
    function now() { return S.edits[m.id] ? norm(S.edits[m.id]) : base; }     /* what the editor holds at this moment: two quick presses both count */
    function changed() { return !U.same(cur, base); }
    function set(next) { S.edits[m.id] = next; draw(); }
    function move(id, by) {
      var c = now(), o = c.order.slice(), i = o.indexOf(id), j = i + by; if (j < 0 || j >= o.length) return;
      o.splice(i, 1); o.splice(j, 0, id);
      /* at either end the button just pressed can go no further and is switched off: focus goes to the app's other Move button, so the keyboard never loses its place */
      if (j === 0) focusNext = k + '-down-' + id; else if (j === o.length - 1) focusNext = k + '-up-' + id;
      set({ order: o, more: c.more });
      say(appLabel(m, id) + ' is now ' + (j + 1) + ' of ' + o.length + '.');
    }
    function keep(id, on) { var c = now(); set({ order: c.order, more: c.order.filter(function (x) { return x === id ? on : c.more.indexOf(x) > -1; }) }); }
    /* dragging: the row follows the pointer, the rows it passes make room, and letting go drops it there. Esc, or the
       browser taking the pointer away, puts everything back. Near the top or bottom of the screen the page scrolls,
       so a long list can be crossed on a phone. While a row is held the page isn't redrawn (see paint). */
    function drag(e, id) {
      if (hold || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var grip = e.currentTarget, li = grip.closest('li'), rows = [].slice.call(li.parentNode.children), from = rows.indexOf(li), to = from, pid = e.pointerId;
      /* where each row is when the drag starts, in page terms (rows can differ in height: some names have a note under them) */
      var box = rows.map(function (r) { var b = r.getBoundingClientRect(); return { top: b.top + scrollY, bottom: b.bottom + scrollY, mid: b.top + scrollY + b.height / 2 }; });
      var room = box[from].bottom - box[from].top + (rows.length > 1 ? box[1].top - box[0].bottom : 0);      /* the space the held row takes: its height and one gap */
      var startY = e.clientY + scrollY, lastY = e.clientY, raf = 0;
      e.preventDefault();
      try { grip.setPointerCapture(pid); } catch (x) {}
      hold = true; root.classList.add('cc-dragging'); li.classList.add('is-dragging');
      function at(pageY) {
        var dy = Math.max(box[0].top - box[from].top, Math.min(box[rows.length - 1].bottom - box[from].bottom, pageY - startY));
        li.style.transform = 'translateY(' + dy + 'px)';
        /* a row is passed once the held row's leading edge is over its middle */
        to = from;
        if (dy > 0) { while (to < rows.length - 1 && box[from].bottom + dy > box[to + 1].mid) to++; }
        else if (dy < 0) { while (to > 0 && box[from].top + dy < box[to - 1].mid) to--; }
        rows.forEach(function (r, i) {
          if (r === li) return;
          var shift = from < to && i > from && i <= to ? -room : from > to && i >= to && i < from ? room : 0;
          r.style.transform = shift ? 'translateY(' + shift + 'px)' : '';
        });
      }
      function creep() {
        raf = 0; var edge = 64, over = lastY < edge ? lastY - edge : lastY > innerHeight - edge ? lastY - (innerHeight - edge) : 0;
        if (!over) return;
        var y0 = scrollY; scrollBy(0, Math.max(-16, Math.min(16, over / 3)));
        if (scrollY !== y0) { at(lastY + scrollY); raf = requestAnimationFrame(creep); }
      }
      function moved(ev) { if (ev.pointerId !== pid) return; ev.preventDefault(); lastY = ev.clientY; at(lastY + scrollY); if (!raf) raf = requestAnimationFrame(creep); }
      function end(commit) {
        grip.removeEventListener('pointermove', moved); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', cancel);
        grip.removeEventListener('lostpointercapture', cancel); removeEventListener('keydown', esc, true); cancelAnimationFrame(raf);
        try { grip.releasePointerCapture(pid); } catch (x) {}
        hold = false; root.classList.remove('cc-dragging');
        if (commit && to !== from) {
          var c = now(), o = c.order.slice(), i = o.indexOf(id);
          if (i > -1) { o.splice(i, 1); o.splice(to, 0, id); S.edits[m.id] = { order: o, more: c.more }; say(appLabel(m, id) + ' is now ' + (to + 1) + ' of ' + o.length + '.'); }
        }
        paint();      /* at once, not on the next frame: the rows never show their old order in between */
      }
      function up(ev) { if (ev.pointerId === pid) end(true); }
      function cancel(ev) { if (ev.pointerId === pid) end(false); }
      function esc(ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end(false); } }
      grip.addEventListener('pointermove', moved); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', cancel);
      grip.addEventListener('lostpointercapture', cancel); addEventListener('keydown', esc, true);
    }
    var list = h('ol', { class: 'cc-order', 'aria-labelledby': labelId(m) }, cur.order.map(function (id, i) {
      var a = m.apps.filter(function (x) { return x.id === id; })[0], name = a.label, tick = k + '-more-' + id;
      return h('li', { 'data-app': id }, [
        h('span', { class: 'cc-grip', id: k + '-grip-' + id, 'aria-hidden': 'true', title: 'Drag to move ' + name, onpointerdown: function (e) { drag(e, id); } }, [arrow('M3 5h10M3 8h10M3 11h10')]),
        h('span', { class: 'cc-order-n', 'aria-hidden': 'true', text: String(i + 1) }),
        h('span', { class: 'cc-order-name' }, [name, a.note ? h('span', { class: 'cc-order-note', text: a.note }) : null]),
        h('label', { class: 'cc-check', for: tick }, [h('input', { type: 'checkbox', id: tick, checked: cur.more.indexOf(id) > -1,
          'aria-label': 'Keep ' + name + ' in More', onchange: function (e) { keep(id, e.target.checked); } }), h('span', { class: 'cc-tick', 'aria-hidden': 'true' }), 'More']),
        h('button', { type: 'button', class: 'cc-icon', id: k + '-up-' + id, 'aria-label': 'Move ' + name + ' up', disabled: i === 0, onclick: function () { move(id, -1); } }, [arrow('M4 10l4-4 4 4')]),
        h('button', { type: 'button', class: 'cc-icon', id: k + '-down-' + id, 'aria-label': 'Move ' + name + ' down', disabled: i === cur.order.length - 1, onclick: function () { move(id, 1); } }, [arrow('M4 6l4 4 4-4')])
      ]);
    }));
    return rowShell(m, st, liveV, null, [list, h('div', { class: 'cc-actions' }, [
      h('button', { type: 'button', class: 'cc-btn is-primary', id: k + '-stage', text: 'Stage change', disabled: !changed(),
        onclick: function () { stage(m.id, U.same(cur, norm(m.builtin)) ? undefined : cur); } }),
      S.edits[m.id] ? h('button', { type: 'button', class: 'cc-btn', id: k + '-reset', text: 'Reset', onclick: function () { delete S.edits[m.id]; draw(); } }) : null
    ].concat(endButtons(m, st, shownV)))]);
  }
  function arrow(d) {
    var NS = 'http://www.w3.org/2000/svg', s = doc.createElementNS(NS, 'svg'), pth = doc.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true'); pth.setAttribute('d', d); s.appendChild(pth); return s;
  }

  /* the announcement: its words, how loud it is, and when it goes away by itself */
  function localStamp(iso) {    /* an ISO time as the value of a "date and time" field, in this computer's time zone */
    var d = toDate(iso); if (!d) return '';
    function p(n) { return ('0' + n).slice(-2); }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function bannerRow(m) {
    var liveV = U.lookup(S.live.values, m.id), st = stagedItem(m.id);
    var shownV = st ? (st.unset ? undefined : st.value) : liveV, k = key(m), has = isMap(shownV);
    var e0 = { text: has ? String(shownV.text || '') : '', tone: has && TONES[shownV.tone] ? shownV.tone : 'info', until: has && shownV.until ? localStamp(shownV.until) : '' };
    function cur() { return S.edits[m.id] || e0; }       /* what the editor holds at this moment */
    var e = cur();
    function words() { return cur().text.trim().slice(0, m.max || 200); }
    function value() {
      var c = cur(), t = words(); if (!t) return undefined;
      var v = { text: t, tone: c.tone }, d = c.until ? new Date(c.until) : null;
      if (d && !isNaN(d)) v.until = d.toISOString();
      return v;
    }
    function past() { var c = cur(), d = c.until ? new Date(c.until) : null; return !!d && !isNaN(d) && d.getTime() <= Date.now(); }
    function changed() { var v = value(); return v !== undefined && !past() && !U.same(v, has ? shownV : undefined); }
    function edit(patch) { S.edits[m.id] = Object.assign({}, cur(), patch); draw(); }
    function leftText() { var n = (m.max || 200) - cur().text.length; return n + ' character' + (n === 1 ? '' : 's') + ' left'; }
    var count = h('div', { class: 'cc-left', id: k + '-count', text: leftText() });
    var sample = h('div', { class: 'cc-ann', 'data-tone': e.tone, 'aria-label': 'How it will look', hidden: !words() }, [h('span', { text: words() })]);
    var stageBtn = h('button', { type: 'button', class: 'cc-btn is-primary', id: k + '-stage', text: 'Stage change', disabled: !changed(), onclick: function () { stage(m.id, value()); } });
    return rowShell(m, st, liveV, k, [
      /* typing doesn't redraw the row (a redraw would end a word being composed on a Japanese or Chinese keyboard): the count, the sample and the button follow in place */
      h('input', { class: 'cc-input', id: k, type: 'text', maxlength: String(m.max || 200), value: e.text, autocomplete: 'off', placeholder: 'What staff should know', 'aria-describedby': k + '-count',
        oninput: function (x) {
          S.edits[m.id] = Object.assign({}, cur(), { text: x.target.value });
          count.textContent = leftText(); sample.hidden = !words(); sample.firstChild.textContent = words(); stageBtn.disabled = !changed();
        },
        onkeydown: function (x) { if (x.key === 'Enter' && changed()) { x.preventDefault(); stage(m.id, value()); } } }),
      count,
      h('fieldset', { class: 'cc-seg' }, [h('legend', { text: 'Tone' })].concat(Object.keys(TONES).map(function (t) {
        return h('label', { for: k + '-tone-' + t }, [h('input', { type: 'radio', name: k + '-tone', id: k + '-tone-' + t, value: t, checked: e.tone === t,
          onchange: function () { edit({ tone: t }); } }), h('span', { text: TONES[t] })]);
      }))),
      h('div', { class: 'cc-note', text: e.tone === 'critical' ? 'Critical stays until it ends or you remove it. Staff can’t dismiss it.' : 'Each person can dismiss it for their session.' }),
      h('label', { class: 'cc-field-label', for: k + '-until', text: 'Ends (optional)' }),
      h('input', { class: 'cc-input', id: k + '-until', type: 'datetime-local', value: e.until, 'aria-describedby': past() ? k + '-past' : null,
        onchange: function (x) { edit({ until: x.target.value }); } }),
      past() ? h('div', { class: 'cc-warn-text', id: k + '-past', role: 'alert', text: 'That time has already passed.' }) : null,
      sample,
      h('div', { class: 'cc-actions' }, [stageBtn].concat(endButtons(m, st, shownV, 'Remove announcement')))
    ]);
  }
  function settingRow(m) {
    return m.type === 'image' ? imageRow(m) : m.type === 'navbar' ? navRow(m) : m.type === 'banner' ? bannerRow(m) : textRow(m);
  }
  function viewSettings() {
    var areas = [], by = {};
    REG.forEach(function (m) { if (m.hidden) return; if (!by[m.area]) { by[m.area] = []; areas.push(m.area); } by[m.area].push(m); });
    return [
      h('header', { class: 'cc-head' }, [h('div', {}, [h('h1', { text: 'Settings' }),
        h('p', { class: 'cc-sub', text: 'Changes are staged first. Nothing reaches the apps until you publish.' })])]),
      S.blocked ? blockedBanner() : null,
      h('div', { class: 'cc-cols' }, [
        h('div', { class: 'cc-main-col' }, areas.map(function (a) {
          return h('section', { class: 'cc-card', 'aria-label': a }, [
            h('div', { class: 'cc-card-head' }, [h('h3', { text: a }), h('span', { class: 'cc-note', text: by[a].length + ' setting' + (by[a].length === 1 ? '' : 's') })]),
            h('ul', { class: 'cc-rows' }, by[a].map(settingRow))
          ]);
        })),
        h('aside', { class: 'cc-side-col' }, [stagedCard()])
      ])
    ];
  }
  function viewActivity() {
    return [
      h('header', { class: 'cc-head' }, [h('div', {}, [h('h1', { text: 'Activity' }),
        h('p', { class: 'cc-sub', text: 'Every published setting and every change to a person, newest first. Entries can’t be edited or deleted.' })])]),
      S.blocked ? blockedBanner() : null,
      h('section', { class: 'cc-card', 'aria-labelledby': 'ccLogH' }, [
        h('div', { class: 'cc-card-head' }, [h('h3', { id: 'ccLogH', text: 'Settings' }), h('span', { class: 'cc-note', text: 'Each version can be undone' })]),
        S.log.length ? h('ul', { class: 'cc-rows', id: 'ccLog' }, S.log.map(function (e) { return entryRow(e, true); }))
          : h('p', { class: 'cc-empty', text: 'No changes yet.' })
      ]),
      h('section', { class: 'cc-card', 'aria-labelledby': 'ccPLogH' }, [
        h('div', { class: 'cc-card-head' }, [h('h3', { id: 'ccPLogH', text: 'People' }), h('span', { class: 'cc-note', text: 'Roles, suspensions and end times' })]),
        S.pblocked ? h('p', { class: 'cc-empty', text: 'Not available until the database rules are published.' })
          : S.plog.length ? h('ul', { class: 'cc-rows', id: 'ccPLog' }, S.plog.map(plogRow))
          : h('p', { class: 'cc-empty', text: 'No changes to people yet.' })
      ])
    ];
  }

  /* ══ cc3: people and roles ══ */
  var RM = meta('access.roles');       /* the roles setting: its roles, its three columns and where the matrix starts */
  var CAPS = RM.caps || [], ROLES = RM.roles || [];
  var ROLE_NAMES = { owner: 'Owner', reviewer: 'Reviewer' };
  ROLES.forEach(function (r) { ROLE_NAMES[r.id] = r.label; });
  var ROLE_PICK = ROLES.map(function (r) { return r.id; }).concat(['reviewer']);
  var KINDS = { add: 'Added', role: 'Role changed', suspend: 'Suspended', reactivate: 'Reactivated', until: 'End time changed', access: 'Role applied' };
  var LOSE = { care: 'Can no longer open the patient care apps', admit: 'Can no longer admit patients', program: 'Can no longer open the graduate program' };
  var GAIN = { care: 'Can open the patient care apps again', admit: 'Can admit patients', program: 'Can open the graduate program again' };
  function roleName(r) { return ROLE_NAMES[r] || (r ? cap(String(r)) : 'No role'); }
  function people(n) { return n + (n === 1 ? ' person' : ' people'); }
  function names(a) { return a.length <= 6 ? a.join(', ') : a.slice(0, 6).join(', ') + ' and ' + (a.length - 6) + ' more'; }
  function template() { var t = U.lookup(S.live.values, 'access.roles'); return isMap(t) ? t : null; }      /* null: roles aren't turned on */
  /* the three answers a role gets from a matrix; null when the matrix has no row for it (owner, reviewer). Admitting needs the patient care apps */
  function accessFor(t, role) {
    var a = t && isMap(t[role]) ? t[role] : null; if (!a) return null;
    var care = a.care !== false;
    return { care: care, admit: care && a.admit !== false, program: a.program !== false };
  }
  function whole(t) {       /* a matrix with every role in it, in one fixed order: what isn't answered starts as the built-in template says */
    var o = {}; ROLES.forEach(function (r) { o[r.id] = accessFor(t, r.id) || accessFor(RM.template, r.id) || { care: true, admit: true, program: true }; }); return o;
  }
  function eqAccess(a, b) { return (!a && !b) || (!!a && !!b && a.care === b.care && a.admit === b.admit && a.program === b.program); }
  function member(id, d) {
    var a = isMap(d.access) ? { care: d.access.care !== false, admit: d.access.admit !== false, program: d.access.program !== false } : null;
    return { uid: id, active: d.active === true, role: String(d.role || ''), kura: d.kura_owner === true, rm: d.review_manager === true, access: a, until: toDate(d.until) };
  }
  function person(m) {
    var w = S.who[m.uid] || null, email = w && w.email ? String(w.email) : '', name = w && w.name ? String(w.name).trim() : '';
    if (!w && S.user && m.uid === S.user.uid) { email = String(S.user.email || '').toLowerCase(); name = (S.user.displayName || '').trim(); }   /* the owner's own row never waits for its record */
    if (!name && email) name = fullName({ email: email });
    return { name: name || 'Account ' + m.uid.slice(0, 6), email: email, seen: w ? w.seen_at : null, me: !!S.user && m.uid === S.user.uid };
  }
  function sorted() {
    return S.mem.slice().sort(function (a, b) {
      function rank(m) { return S.user && m.uid === S.user.uid ? 0 : m.role === 'owner' ? 1 : 2; }       /* you, then any other owner, then everyone by name */
      var oa = rank(a), ob = rank(b); if (oa !== ob) return oa - ob;
      var na = person(a).name.toLowerCase(), nb = person(b).name.toLowerCase(); return na < nb ? -1 : na > nb ? 1 : a.uid < b.uid ? -1 : 1;
    });
  }
  function ended(m) { return !!m.until && m.until.getTime() <= Date.now(); }
  function status(m) {
    if (m.role === 'owner') return { text: 'Owner', dot: 'is-ok' };
    if (!m.active) return { text: 'Suspended', dot: 'is-bad' };
    if (ended(m)) return { text: 'Access ended ' + when(m.until), dot: 'is-bad' };
    if (m.until) return { text: 'Access ends ' + when(m.until), dot: 'is-warn' };
    return { text: 'Active', dot: 'is-ok' };
  }
  /* what the Directory says each person is (assets/pvx-admit.js, the list that decides who may admit while roles are
     off). Only used to warn when it disagrees with the account's role about admitting. */
  function directory() {
    if (!window.PvxRoles || !PvxRoles.resolve) return;
    Object.keys(S.who).forEach(function (uid) {
      var w = S.who[uid] || {}, key = String(w.email || '');
      if (!key || S.asked[uid] === key) return; S.asked[uid] = key;
      try { PvxRoles.resolve(w.email, w.name || '').then(function (r) { S.dir[uid] = r || ''; draw(); }).catch(function () {}); } catch (e) {}
    });
  }
  function dirKnown(m) { return Object.prototype.hasOwnProperty.call(S.dir, m.uid); }
  function dirAdmits(m) { var r = S.dir[m.uid]; return !!r && !!window.PvxRoles && PvxRoles.canAdmit(r); }
  function dirWord(r) { return r === 'management' ? 'a manager' : r === 'liaison' ? 'a liaison' : r === 'admin' ? 'an admin' : 'a doctor'; }

  /* ── saving: each change is a record and its log entry in one write. The rules may read only so many documents while
     checking one write; eight people fit (the emulator checks that), so more than that go in turns. If the database
     refuses a turn of several people, the page goes on one person to a write, in case the live database counts
     differently. If a turn still fails, the people before it are saved and the error says how many ── */
  var CHUNK = 8;
  function flat(x) { return { role: x.role, active: x.active, access: x.access ? { care: x.access.care, admit: x.access.admit, program: x.access.program } : null, until: x.until ? x.until.toISOString() : null }; }
  function savePeople(changes, kind) {
    var email = String(S.user.email || '').toLowerCase(), uid = S.user.uid, done = 0, size = CHUNK;
    function turn(i) {
      if (i >= changes.length) return Promise.resolve(done);
      var part = changes.slice(i, i + size), b = db.batch();
      part.forEach(function (c) {
        var ref = plogCol.doc(), n = c.next;
        var rec = { active: n.active, tenant_id: HOSPITAL.id, role: n.role, kura_owner: c.m ? c.m.kura : false, review_manager: c.m ? c.m.rm : false,
          log_id: ref.id, changed_at: ts(), changed_by_uid: uid };
        if (n.access) rec.access = { care: n.access.care, admit: n.access.admit, program: n.access.program };
        if (n.until) rec.until = firebase.firestore.Timestamp.fromDate(n.until);
        var e = { at: ts(), by: email, by_uid: uid, uid: c.uid, who: String(c.label || '').slice(0, 160), kind: kind, after: flat(n) };
        if (c.m) e.before = flat(c.m);
        b.set(memCol.doc(c.uid), rec); b.set(ref, e);
      });
      return b.commit().then(function () { done += part.length; return turn(i + part.length); }, function (e) {
        if (size > 1 && part.length > 1 && /permission-denied/.test(String((e && e.code) || ''))) { size = 1; return turn(i); }
        throw e;
      });
    }
    return turn(0).catch(function (e) { throw { code: String((e && e.code) || ''), done: done }; });
  }
  /* a fresh sign-in first; if the database still refuses (this computer's clock can disagree about "15 minutes"), ask
     once and try once more, unless part of it is already saved */
  function guarded(fn) {
    if (S.busy) return Promise.reject({ code: 'cc/busy' });
    S.busy = true; var again = false;
    function go(force) {
      return ensureFresh(force).then(fn).catch(function (e) {
        if (!again && !(e && e.done) && /permission-denied/.test(String((e && e.code) || ''))) { again = true; return go(true); }
        throw e;
      });
    }
    return go(false).then(function (r) { S.busy = false; return r; }, function (e) { S.busy = false; throw e; });
  }
  function change(m, patch) {
    var next = { role: m.role, active: m.active, access: m.access, until: m.until };
    Object.keys(patch).forEach(function (k) { next[k] = patch[k]; });
    return { m: m, uid: m.uid, next: next, label: person(m).name };
  }
  function yn(v) { return v ? 'yes' : 'no'; }
  /* which of the three answers change, in words. A record that had none (roles off, or a new record) has no "before":
     only its noes are worth saying, since yes is what it had anyway. One that loses them says which noes are lifted. */
  function accessLines(before, after) {
    var out = [];
    CAPS.forEach(function (c) {
      var b = before ? before[c.id] !== false : null, a = after ? after[c.id] !== false : null;
      if (b === null && a === false) out.push(c.label + ': no');
      else if (b === false && a === null) out.push(c.label + ': no → not set');
      else if (b !== null && a !== null && b !== a) out.push(c.label + ': ' + yn(b) + ' → ' + yn(a));
    });
    return out;
  }
  /* one confirmed change to people: the sheet, the fresh sign-in, the write, and the word afterwards */
  function act(o) {
    confirmSheet({ title: o.title, text: o.text, lines: o.lines || [], action: o.action, danger: o.danger,
      run: function () { return guarded(o.run).then(function (r) { toast(typeof o.done === 'function' ? o.done(r) : o.done); draw(); }); } });
  }
  function askRole(m, role) {
    if (role === m.role) return;
    var p = person(m), t = template(), acc = role === 'reviewer' ? null : t ? accessFor(t, role) : m.access;
    var lines = ['Role: ' + roleName(m.role) + ' → ' + roleName(role)];
    if (role === 'reviewer') lines.push('A reviewer opens Intern reviews and nothing else.');
    else if (m.role === 'reviewer') lines.push('This account will open the staff apps, not only Intern reviews.');
    else lines = lines.concat(accessLines(m.access, acc));
    act({ title: 'Change ' + p.name + ' to ' + roleName(role) + '?', text: 'It takes effect at once, on every device.', lines: lines, action: 'Change role',
      run: function () { return savePeople([change(m, { role: role, access: acc })], 'role'); }, done: p.name + ' is now ' + roleName(role) + '.' });
  }
  function askActive(m, on) {
    var p = person(m);
    if (on) act({ title: 'Reactivate ' + p.name + '?', text: 'Pravix answers this account again at once.', action: 'Reactivate',
      run: function () { return savePeople([change(m, { active: true })], 'reactivate'); }, done: p.name + ' is active again.' });
    else act({ title: 'Suspend ' + p.name + '?', text: 'Pravix stops answering this account at once, on every device, until you reactivate it. Nothing they entered is removed.',
      action: 'Suspend', danger: true,
      run: function () { return savePeople([change(m, { active: false })], 'suspend'); }, done: p.name + ' is suspended.' });
  }
  function askUntil(m, d) {
    var p = person(m);
    function after() { delete S.until[m.uid]; }
    if (d) act({ title: 'End access for ' + p.name + ' ' + when(d) + '?', text: 'After that, Pravix stops answering this account until you change or remove the end time.', action: 'Set end time',
      run: function () { return savePeople([change(m, { until: d })], 'until'); }, done: function () { after(); return 'Access for ' + p.name + ' ends ' + when(d) + '.'; } });
    else act({ title: 'Remove the end time for ' + p.name + '?', text: 'The account stays open until you suspend it or set another end time.', action: 'Remove end time',
      run: function () { return savePeople([change(m, { until: null })], 'until'); }, done: function () { after(); return p.name + ' has no end time now.'; } });
  }
  function askReset(m) {
    var p = person(m); if (!p.email) return;
    confirmSheet({ title: 'Send ' + p.name + ' a password reset email?', text: 'It goes to ' + p.email + '. Their current password keeps working until they choose a new one.',
      lines: [], action: 'Send email',
      run: function () { return auth.sendPasswordResetEmail(p.email).then(function () { toast('Reset email sent to ' + p.email + '.'); }); } });
  }
  function askAdd() {
    var uid = S.add.uid.trim(), role = S.add.role, t = template();
    var err = !uid ? 'Paste the account’s User UID.' : !/^[A-Za-z0-9]{20,128}$/.test(uid) ? 'A User UID is 28 letters and digits, with no spaces.'
      : S.mem.some(function (m) { return m.uid === uid; }) ? 'That account is already in the list.' : '';
    S.add.err = err; if (err) { draw(); focusNext = 'ccAddUid'; return; }
    var acc = role === 'reviewer' ? null : accessFor(t, role);
    act({ title: 'Add this account as ' + roleName(role) + '?', text: role === 'reviewer' ? 'It opens Intern reviews and nothing else, at once.' : 'It can sign in and work at once.',
      lines: ['Account ID: ' + uid].concat(accessLines(null, acc)), action: 'Add person',
      run: function () { return savePeople([{ m: null, uid: uid, next: { role: role, active: true, access: acc, until: null }, label: uid }], 'add'); },
      done: function () { S.add = { uid: '', role: 'staff' }; return 'Added. Their name appears once they open Pravix.'; } });
  }

  /* ── People ── */
  function tag(text, dot) { return h('span', { class: 'cc-tag' }, [dot ? h('span', { class: 'cc-dot ' + dot, 'aria-hidden': 'true' }) : null, text]); }
  function rolePick(id, label, value, extra, onpick) {
    var opts = ROLE_PICK.slice(); if (extra && opts.indexOf(extra) < 0) opts.unshift(extra);
    return h('select', { class: 'cc-input cc-select', id: id, 'aria-label': label, disabled: S.pblocked, onchange: function (e) { onpick(e.target.value); } },
      opts.map(function (r) { return h('option', { value: r, selected: r === value, text: roleName(r) }); }));
  }
  function peopleBanner() {
    return h('div', { class: 'cc-banner', role: 'status' }, [
      h('p', {}, [h('b', { text: 'People and roles can’t load yet. ' }),
        'Their database rules aren’t published. In GitHub, open the shoreline repository, then Actions, then “Publish Firestore rules”, and run it. Then reload this page.'])
    ]);
  }
  function personPanel(m, p, k) {
    var typed = S.until[m.uid], val = typed != null ? typed : (m.until ? localStamp(m.until) : '');
    var d = val ? new Date(val) : null, okDate = !!d && !isNaN(d), past = okDate && typed != null && d.getTime() <= Date.now();
    var same = okDate && !!m.until && localStamp(m.until) === localStamp(d);
    return h('div', { class: 'cc-person-panel', id: k + '-panel', role: 'group', 'aria-label': 'Manage ' + p.name }, [
      h('div', { class: 'cc-panel-row' }, [
        h('div', { class: 'cc-row-main' }, [
          h('div', { class: 'cc-row-title', text: m.active ? 'Suspend' : 'Suspended' }),
          h('div', { class: 'cc-row-sub', text: m.active ? 'Pravix stops answering this account at once, on every device. Nothing they entered is removed.' : 'Pravix isn’t answering this account.' })
        ]),
        m.active ? h('button', { type: 'button', class: 'cc-btn', id: k + '-suspend', text: 'Suspend', onclick: function () { askActive(m, false); } })
          : h('button', { type: 'button', class: 'cc-btn is-primary', id: k + '-reactivate', text: 'Reactivate', onclick: function () { askActive(m, true); } })
      ]),
      h('div', { class: 'cc-panel-row' }, [
        h('div', { class: 'cc-row-main' }, [
          h('label', { class: 'cc-row-title', for: k + '-until', text: 'Access ends' }),
          h('div', { class: 'cc-row-sub', text: 'For a relief doctor, a student or a trial. Leave it empty for no end.' }),
          h('input', { class: 'cc-input', id: k + '-until', type: 'datetime-local', value: val, 'aria-describedby': past ? k + '-past' : null,
            onchange: function (e) { S.until[m.uid] = e.target.value; draw(); } }),
          past ? h('div', { class: 'cc-warn-text', id: k + '-past', role: 'alert', text: 'That time has already passed.' }) : null
        ]),
        h('div', { class: 'cc-actions' }, [
          h('button', { type: 'button', class: 'cc-btn is-primary', id: k + '-until-set', text: 'Set end time', disabled: !okDate || past || same || (typed == null && ended(m)), onclick: function () { askUntil(m, d); } }),
          m.until ? h('button', { type: 'button', class: 'cc-btn', id: k + '-until-clear', text: 'Remove end time', onclick: function () { askUntil(m, null); } }) : null
        ])
      ]),
      h('div', { class: 'cc-panel-row' }, [
        h('div', { class: 'cc-row-main' }, [
          h('div', { class: 'cc-row-title', text: 'Password' }),
          h('div', { class: 'cc-row-sub', text: p.email ? 'Sends ' + p.email + ' a link to choose a new one.' : 'Available once this account has opened Pravix: that is how its address is known.' })
        ]),
        h('button', { type: 'button', class: 'cc-btn', id: k + '-reset', text: 'Send reset email', disabled: !p.email, onclick: function () { askReset(m); } })
      ]),
      h('div', { class: 'cc-note cc-id', text: 'Account ID ' + m.uid })
    ]);
  }
  function personRow(m) {
    var p = person(m), st = status(m), k = 'ccP-' + m.uid, fixed = m.role === 'owner' || p.me, open = !fixed && S.open === m.uid;
    var t = template(), would = accessFor(t || RM.template, m.role), warn = m.role !== 'reviewer' && dirAdmits(m) && !!would && !would.admit;
    return h('li', { class: 'cc-person', 'data-uid': m.uid }, [
      h('span', { class: 'cc-avatar', 'aria-hidden': 'true', text: initials(p.name) }),
      h('div', { class: 'cc-row-main' }, [
        h('div', { class: 'cc-row-title' }, [h('span', { text: p.name }), p.me ? tag('You') : null]),
        h('div', { class: 'cc-row-sub', text: p.email || 'No name yet: this account hasn’t opened Pravix since this list began.' }),
        h('div', { class: 'cc-person-tags' }, [tag(st.text, st.dot), m.kura ? tag('Kura owner') : null, m.rm ? tag('Review manager') : null,
          p.seen ? h('span', { class: 'cc-note', text: 'Last opened Pravix ' + when(p.seen) }) : null]),
        warn ? h('div', { class: 'cc-warn-text', text: 'The Directory lists ' + p.name + ' as ' + dirWord(S.dir[m.uid]) + '. '
          + (t ? 'As ' + roleName(m.role) + ', they can’t admit.' : 'As ' + roleName(m.role) + ', they couldn’t admit once roles are on.') }) : null
      ]),
      fixed ? h('span', { class: 'cc-role-fixed', text: roleName(m.role) })
        : rolePick(k + '-role', 'Role for ' + p.name, m.role, m.role, function (r) { askRole(m, r); }),
      fixed ? null : h('button', { type: 'button', class: 'cc-btn', id: k + '-more', 'aria-expanded': String(open), 'aria-controls': open ? k + '-panel' : null,
        'aria-label': (open ? 'Close' : 'Manage') + ' ' + p.name, text: open ? 'Close' : 'Manage', disabled: S.pblocked,
        onclick: function () { S.open = open ? '' : m.uid; focusNext = k + '-more'; draw(); } }),
      open ? personPanel(m, p, k) : null
    ]);
  }
  function addCard() {
    return h('section', { class: 'cc-card cc-pad', 'aria-labelledby': 'ccAddH' }, [
      h('h3', { id: 'ccAddH', text: 'Add a person' }),
      h('p', { class: 'cc-note', text: 'First create their sign-in in the Firebase console (Authentication, then Add user). Then paste its User UID here and choose a role.' }),
      h('div', { class: 'cc-field' }, [h('label', { for: 'ccAddUid', text: 'User UID' }),
        h('input', { class: 'cc-input', id: 'ccAddUid', type: 'text', value: S.add.uid, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', maxlength: '128', 'aria-describedby': 'ccAddErr',
          oninput: function (e) { S.add.uid = e.target.value; if (S.add.err) { S.add.err = ''; $('ccAddErr').textContent = ''; } },
          onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); askAdd(); } } })]),
      h('div', { class: 'cc-field' }, [h('label', { for: 'ccAddRole', text: 'Role' }),
        rolePick('ccAddRole', null, S.add.role, null, function (r) { S.add.role = r; })]),
      h('p', { class: 'cc-err', id: 'ccAddErr', role: 'alert', text: S.add.err || '' }),
      h('div', { class: 'cc-actions' }, [h('button', { type: 'button', class: 'cc-btn is-primary', id: 'ccAddGo', text: 'Add person', disabled: S.pblocked, onclick: askAdd })])
    ]);
  }
  function viewPeople() {
    var list = sorted(), off = list.filter(function (m) { return !m.active || ended(m); }).length;
    return [
      h('header', { class: 'cc-head' }, [h('div', {}, [h('h1', { text: 'People' }),
        h('p', { class: 'cc-sub', text: 'Who can sign in to Pravix at ' + hospName() + ', and as what. A change here takes effect at once.' })])]),
      S.pblocked ? peopleBanner() : null,
      h('div', { class: 'cc-cols' }, [
        h('div', { class: 'cc-main-col' }, [
          h('section', { class: 'cc-card', 'aria-labelledby': 'ccPeopleH' }, [
            h('div', { class: 'cc-card-head' }, [h('h3', { id: 'ccPeopleH', text: people(list.length) }), off ? h('span', { class: 'cc-note', id: 'ccPeopleOff', text: off + ' without access' }) : null]),
            list.length ? h('ul', { class: 'cc-rows cc-people', id: 'ccPeople' }, list.map(personRow))
              : h('p', { class: 'cc-empty', text: S.pblocked ? 'Nothing to show yet.' : 'No staff records yet.' })
          ])
        ]),
        h('aside', { class: 'cc-side-col' }, [
          addCard(),
          h('section', { class: 'cc-card cc-pad', 'aria-labelledby': 'ccLimH' }, [
            h('h3', { id: 'ccLimH', text: 'What this page can’t do yet' }),
            h('ul', { class: 'cc-plain-list' }, [
              h('li', { text: 'Create a sign-in or delete an account. Do those in the Firebase console.' }),
              h('li', { text: 'Sign someone out of a device. Suspending does more: the database stops answering them everywhere.' }),
              h('li', { text: 'These need a server, which comes with the paid Firebase plan.' })
            ])
          ])
        ])
      ])
    ];
  }
  function plogRow(e) {
    var b = isMap(e.before) ? e.before : null, a = isMap(e.after) ? e.after : {}, lines = [];
    if (!b) lines.push('Role: ' + roleName(a.role));
    else if (b.role !== a.role) lines.push('Role: ' + roleName(b.role) + ' → ' + roleName(a.role));
    if (b && (b.until || null) !== (a.until || null)) lines.push('Access ends: ' + (b.until ? when(b.until) : 'no end time') + ' → ' + (a.until ? when(a.until) : 'no end time'));
    if (!(b && (b.role === 'reviewer' || a.role === 'reviewer'))) lines = lines.concat(accessLines(b ? b.access : null, a.access));
    var m = S.mem.filter(function (x) { return x.uid === e.uid; })[0];
    var name = m ? person(m).name : (e.who || 'Account ' + String(e.uid || '').slice(0, 6));
    return h('li', {}, [h('div', { class: 'cc-row-main' }, [
      h('div', { class: 'cc-row-title', text: name + ' · ' + (KINDS[e.kind] || 'Changed') }),
      h('div', { class: 'cc-row-sub', text: cap(when(e.at)) + ' · ' + (e.by || 'unknown') }),
      lines.length ? h('ul', { class: 'cc-plain-list cc-row-changes' }, lines.map(function (t) { return h('li', { class: 'cc-change', text: t }); })) : null
    ])]);
  }
  function peopleStat() {
    var off = S.mem.filter(function (m) { return !m.active || ended(m); }).length, got = S.pgot.mem && !S.pblocked;
    return h('a', { class: 'cc-card cc-stat cc-stat-link', href: '#people', id: 'ccPeopleStat' }, [
      h('div', { class: 'cc-stat-label', text: 'People' }),
      h('div', { class: 'cc-stat-value', text: got ? String(S.mem.length) : '–' }),
      h('div', { class: 'cc-stat-sub', text: S.pblocked ? 'Needs the database rules' : !S.pgot.mem ? 'Loading' : (off ? off + ' without access · ' : '') + (template() ? 'Roles are on' : 'Roles are off') })
    ]);
  }

  /* ── Roles: what each role can open. Turning it on publishes the matrix, then writes each person's three answers
     onto their record, which is what the database reads ── */
  function drift(t) { return S.mem.filter(function (m) { return m.role !== 'owner' && !eqAccess(m.access, accessFor(t, m.role)); }); }
  /* who loses and who gains what, in words. With roles off, who may admit is the Directory's list (by address), so for
     admitting "before" is what that list says; someone it can't be asked about (no address yet) is named apart */
  function impact(changes) {
    var lines = [], warn = [], blind = [];
    CAPS.forEach(function (c) {
      var lose = [], gain = [];
      changes.forEach(function (x) {
        var a = x.next.access ? x.next.access[c.id] : true, b = x.m.access ? x.m.access[c.id] : true;
        if (c.id === 'admit' && !x.m.access) {
          if (!dirKnown(x.m)) { if (!a) blind.push(x.label); return; }
          b = dirAdmits(x.m);
        }
        if (b && !a) { lose.push(x.label); if (c.id === 'admit' && dirAdmits(x.m)) warn.push(x.label); } else if (!b && a) gain.push(x.label);
      });
      if (lose.length) lines.push(LOSE[c.id] + ': ' + names(lose));
      if (gain.length) lines.push(GAIN[c.id] + ': ' + names(gain));
    });
    if (blind.length) lines.push('Not checked against the Directory, because they haven’t opened Pravix since this list began, and won’t be able to admit: ' + names(blind));
    if (!lines.length && changes.length) lines.push('Nobody gains or loses anything today. ' + cap(people(changes.length)) + ' will be marked, so the database enforces these answers from now on.');
    if (warn.length) lines.push('The Directory says ' + names(warn) + (warn.length === 1 ? ' admits' : ' admit') + '. If that’s right, change their role in People first.');
    return lines;
  }
  /* the setting first (when it changes), then the people; a retry after the setting went through doesn't publish it twice */
  function applyRoles(next, changes, expect) {
    var wrote = false;
    return function () {
      var first = next === undefined || wrote ? Promise.resolve()
        : write('publish', [next ? { id: 'access.roles', value: next } : { id: 'access.roles', unset: true }], expect, 0, true).then(function () { wrote = true; try { window.pvxConfig.refresh(); } catch (e) {} });
      return first.then(function () { return changes.length ? savePeople(changes, 'access') : 0; });
    };
  }
  function askRoles(next) {
    var t = template(), differs = !t || !U.same(whole(t), next), changes = [];
    S.mem.forEach(function (m) { if (m.role === 'owner') return; var a = accessFor(next, m.role); if (!eqAccess(m.access, a)) changes.push(change(m, { access: a })); });
    act({ title: !t ? 'Turn roles on?' : differs ? 'Apply these changes?' : 'Fix ' + people(changes.length) + '?',
      text: 'The database enforces this at once. A page that is already open catches up the next time it loads.', lines: impact(changes), action: !t ? 'Turn on' : differs ? 'Apply' : 'Fix',
      run: applyRoles(differs ? next : undefined, changes, S.live.seq),
      done: function () { S.matrix = null; return !t ? 'Roles are on.' : 'Roles are up to date.'; } });
  }
  function askRolesOff() {
    var t = template(), changes = [];
    S.mem.forEach(function (m) { if (m.role !== 'owner' && m.access) changes.push(change(m, { access: null })); });
    act({ title: 'Turn roles off?', text: 'Every staff account goes back to opening what it did before roles were turned on. Who may admit goes back to the Directory’s list.',
      lines: changes.length ? [cap(people(changes.length)) + ' will have their answers cleared.'] : [], action: 'Turn off', danger: true,
      run: applyRoles(t ? null : undefined, changes, S.live.seq), done: function () { S.matrix = null; return 'Roles are off.'; } });
  }
  function viewRoles() {
    var t = template(), base = whole(t), cur = S.matrix ? whole(S.matrix) : base, changed = !U.same(cur, base);
    var out = drift(t), count = {}; S.mem.forEach(function (m) { count[m.role] = (count[m.role] || 0) + 1; });
    function set(role, capId, on) {
      var n = whole(S.matrix || t); n[role][capId] = on; if (capId === 'care' && !on) n[role].admit = false;
      S.matrix = n; draw();
    }
    function fixedRow(id, words) {
      return h('tr', { class: 'cc-matrix-fixed' }, [h('th', { scope: 'row' }, [ROLE_NAMES[id], h('span', { class: 'cc-order-note', text: people(count[id] || 0) })]),
        h('td', { colspan: String(CAPS.length), text: words })]);
    }
    var stateText = S.pblocked ? 'Not available until the database rules are published.'
      : !t ? 'Roles are off. Every staff account opens what it always did, and who may admit follows the Directory.'
      : out.length ? cap(people(out.length)) + (out.length === 1 ? ' doesn’t' : ' don’t') + ' match their role yet.'
      : 'Roles are on. Everyone matches their role.';
    return [
      h('header', { class: 'cc-head' }, [
        h('div', {}, [h('h1', { text: 'Roles' }), h('p', { class: 'cc-sub', text: 'What each role can open. The database enforces it, not only the screen.' })]),
        h('span', { class: 'cc-tag', id: 'ccRolesState' }, [h('span', { class: 'cc-dot ' + (!t ? '' : out.length ? 'is-warn' : 'is-ok'), 'aria-hidden': 'true' }), !t ? 'Off' : out.length ? 'Needs attention' : 'On'])
      ]),
      S.pblocked ? peopleBanner() : null,
      h('div', { class: 'cc-cols' }, [
        h('div', { class: 'cc-main-col' }, [
          h('section', { class: 'cc-card', 'aria-labelledby': 'ccRolesH' }, [
            h('div', { class: 'cc-card-head' }, [h('h3', { id: 'ccRolesH', text: 'What each role can open' }), changed ? h('span', { class: 'cc-warn-text', text: 'Not applied yet' }) : null]),
            h('div', { class: 'cc-matrix-wrap' }, [h('table', { class: 'cc-matrix', id: 'ccMatrix', 'aria-labelledby': 'ccRolesH' }, [
              h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Role' })].concat(CAPS.map(function (c) { return h('th', { scope: 'col', text: c.label }); })))]),
              h('tbody', {}, ROLES.map(function (r) {
                return h('tr', { 'data-role': r.id }, [h('th', { scope: 'row' }, [r.label, h('span', { class: 'cc-order-note', text: people(count[r.id] || 0) })])].concat(CAPS.map(function (c) {
                  var id = 'ccM-' + r.id + '-' + c.id, locked = c.id === 'admit' && !cur[r.id].care;
                  return h('td', {}, [h('label', { class: 'cc-check', for: id }, [
                    h('input', { type: 'checkbox', id: id, checked: cur[r.id][c.id], disabled: locked || S.pblocked, 'aria-label': r.label + ': ' + c.label,
                      onchange: function (e) { set(r.id, c.id, e.target.checked); } }),
                    h('span', { class: 'cc-tick', 'aria-hidden': 'true' })])]);
                })));
              }).concat([fixedRow('owner', 'Everything, always. It can’t be changed here.'), fixedRow('reviewer', 'Intern reviews only.')]))
            ])]),
            h('div', { class: 'cc-matrix-foot' }, [
              h('p', { class: 'cc-note', id: 'ccRolesText', role: 'status', text: stateText }),
              h('div', { class: 'cc-actions' }, [
                !t ? h('button', { type: 'button', class: 'cc-btn is-primary', id: 'ccRolesOn', text: 'Turn on', disabled: S.pblocked || S.blocked, onclick: function () { askRoles(cur); } })
                  : changed ? h('button', { type: 'button', class: 'cc-btn is-primary', id: 'ccRolesApply', text: 'Apply changes', disabled: S.pblocked || S.blocked, onclick: function () { askRoles(cur); } })
                  : out.length ? h('button', { type: 'button', class: 'cc-btn is-primary', id: 'ccRolesFix', text: 'Fix ' + people(out.length), disabled: S.pblocked, onclick: function () { askRoles(cur); } })
                  : null,
                changed ? h('button', { type: 'button', class: 'cc-btn', id: 'ccRolesReset', text: 'Reset', onclick: function () { S.matrix = null; focusNext = 'ccM-' + ROLES[0].id + '-' + CAPS[0].id; draw(); } }) : null,
                t || out.length ? h('button', { type: 'button', class: 'cc-btn', id: 'ccRolesOff', text: 'Turn off', disabled: S.pblocked || S.blocked, onclick: askRolesOff }) : null
              ])
            ])
          ])
        ]),
        h('aside', { class: 'cc-side-col' }, [
          h('section', { class: 'cc-card cc-pad', 'aria-labelledby': 'ccCapsH' }, [
            h('h3', { id: 'ccCapsH', text: 'What the columns mean' }),
            h('ul', { class: 'cc-plain-list' }, CAPS.map(function (c) { return h('li', {}, [h('b', { text: c.label + '. ' }), c.help]); })),
            h('p', { class: 'cc-note', text: 'Directory, Schedule, Yakuri and Intern reviews stay open to every staff account. A closed app shows a card that says so, and the database refuses its data.' })
          ]),
          t ? h('section', { class: 'cc-card cc-pad', 'aria-labelledby': 'ccAsH' }, [
            h('h3', { id: 'ccAsH', text: 'See Pravix as a role' }),
            h('p', { class: 'cc-note', text: 'Opens Flow the way that role sees it. Only your screen changes: you stay signed in as the owner.' }),
            h('div', { class: 'cc-actions', id: 'ccViewAs' }, ROLES.concat([{ id: 'reviewer', label: 'Reviewer' }]).map(function (r) {
              return h('a', { class: 'cc-btn', href: '/?pvx-as=' + r.id, target: '_blank', rel: 'noopener', 'aria-label': 'See Pravix as ' + r.label, text: r.label });
            }))
          ]) : null
        ])
      ])
    ];
  }

  var drawQ = 0, focusNext = '', hold = false;      /* hold: a row is being dragged; the page is redrawn when it is let go */
  function draw() { if (drawQ) return; drawQ = requestAnimationFrame(function () { drawQ = 0; paint(); }); }
  function paint() {
    if (!S.owner || hold) return;
    var n = staged().length, badge = $('ccStagedCount');
    badge.hidden = !n; badge.textContent = n ? String(n) : '';
    if (window.ccNum) window.ccNum.one(badge);
    badge.setAttribute('aria-label', n ? n + ' staged' : '');
    [].forEach.call($('ccTabs').querySelectorAll('a[data-view]'), function (a) {
      if (a.getAttribute('data-view') === S.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    doc.title = (S.view === 'home' ? '' : VIEWS[S.view] + ' · ') + 'Command Center · Pravix';
    if ($('ccHospital').textContent !== hospName()) $('ccHospital').textContent = hospName();
    var v = $('ccView'), act = doc.activeElement, keep = act && act.id && v.contains(act) ? { id: act.id, a: act.selectionStart, b: act.selectionEnd } : null;
    var ready = S.got.live && S.got.draft && S.got.log;
    if (S.view === 'people' || S.view === 'roles') ready = ready && S.pgot.mem && S.pgot.who && S.pgot.log;
    var kids = !ready ? [loading()] : EXT[S.view] ? EXT[S.view].view(KIT) : S.view === 'settings' ? viewSettings() : S.view === 'activity' ? viewActivity()
      : S.view === 'people' ? viewPeople() : S.view === 'roles' ? viewRoles() : viewHome();
    v.replaceChildren.apply(v, kids.filter(Boolean));
    if (window.ccNum) window.ccNum.scan(v);      /* figures that changed roll; large ones count up once (command/numbers.js) */
    if (keep) { var e = $(keep.id); if (e) { try { e.focus(); if (keep.a != null && e.setSelectionRange) e.setSelectionRange(keep.a, keep.b); } catch (x) {} } }
    if (focusNext) { var f = $(focusNext); focusNext = ''; if (f) { try { f.focus(); } catch (x) {} } }
    if (W && W.on) wallFit();      /* cc8: what the TV shows still fits after it changes */
    var cur = $('ccTabs').querySelector('a[aria-current="page"]'), tabs = $('ccTabs');      /* on a phone the row of sections scrolls: keep the open one in view */
    if (cur && tabs.scrollWidth > tabs.clientWidth) { var l = cur.offsetLeft - tabs.offsetLeft; if (l < tabs.scrollLeft || l + cur.offsetWidth > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = Math.max(0, l - 12); }
  }
  /* the tools a section in its own file is given: it draws with them and reads with the page's own database connection */
  var KIT = { h: h, db: db, hospital: HOSPITAL, draw: draw, when: when, say: say, toast: toast, hospName: hospName, view: function () { return S.view; },
              awake: function () { if (!locked) lastAct = Date.now(); },
              wall: function () { return wallKit(); },      /* cc8: {part, initials} on the TV, or nothing */      /* cc6: use inside a section's frame counts against the idle lock */
              person: function (uid) {      /* who an account is, for a section that counts people's work: {name, role}, or nothing */
                var m = S.mem.filter(function (x) { return x.uid === uid; })[0], w = S.who[uid];
                return m || w ? { name: m ? person(m).name : String((w && w.name) || '').trim(), role: m ? m.role : '' } : null; },
              peopleKey: function () { return S.mem.length + ':' + Object.keys(S.who).length; } };
  function route() {
    var want = (location.hash || '').replace('#', '');
    S.view = W && W.on ? WALL[W.i].v : VIEWS[want] ? want : 'home';      /* in Wall mode the hash waits for its end */
    paint();
  }
  addEventListener('hashchange', function () { if (S.owner) { route(); try { $('ccMain').focus({ preventScroll: true }); } catch (e) {} scrollTo(0, 0); } });

  /* ── appearance: the page's own switch; assets/pvx-appearance.js remembers the choice for the person ── */
  function themeLabel() { $('ccTheme').setAttribute('aria-label', root.dataset.theme === 'light' ? 'Switch to dark appearance' : 'Switch to light appearance'); }
  $('ccTheme').addEventListener('click', function () { root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'; themeLabel(); });
  themeLabel();

  window.ccApp = { state: function () { return JSON.parse(JSON.stringify({ view: S.view, owner: S.owner, blocked: S.blocked, live: { seq: S.live.seq, values: S.live.values }, draft: S.draft, log: S.log.length, locked: locked,
                     people: S.mem.length, plog: S.plog.length, pblocked: S.pblocked, rolesOn: !!template(), drift: template() || S.mem.some(function (m) { return m.access; }) ? drift(template()).length : 0 })); },
                   lockNow: lock, idleMs: IDLE_MS,
                   wall: function () { return W.on ? { i: W.i, label: WALL[W.i].label, paused: W.paused, initials: W.initials, sealed: W.sealed, z: W.z } : null; } };
})();
