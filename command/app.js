/* Pravix Command Center (cc1, Dec 8 2026 — the foundation; cc2 — hospital, top bar and announcement).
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

   Everything on screen is built with createElement and textContent. No setting, name or log entry is ever parsed as
   HTML. */
(function () {
  'use strict';
  if (window.top !== window.self) return;   /* never inside a frame (command/boot.js has already blanked the page): nothing starts, nothing can be clicked */
  var HOSPITAL = { id: 'shoreline', name: 'VCA Shoreline' };
  var FRESH_MS = 14 * 60 * 1000;      /* the rules allow 15 minutes; ask a minute early */
  var IDLE_MS = Math.min(15, Number(window.CC_IDLE_MIN) > 0 ? Number(window.CC_IDLE_MIN) : 15) * 60 * 1000;   /* without a touch, click or key, the page locks (a test can only shorten it) */
  var VIEWS = { home: 'Home', settings: 'Settings', activity: 'Activity' };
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

  var S = { user: null, owner: false, view: 'home', blocked: false, busy: false,
            live: { seq: 0, values: {}, at: null, by: '' }, draft: [], log: [],
            got: { live: false, draft: false, log: false }, edits: {} };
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
    if (m.type === 'banner' && isMap(v)) return '“' + String(v.text || '') + '” · ' + (TONES[v.tone] || 'Info') + (v.until ? ' · until ' + when(v.until) : ' · no end time');
    return typeof v === 'string' ? v : v === true ? 'On' : v === false ? 'Off' : JSON.stringify(v);
  }
  function chip(v, m) {
    m = m || { type: 'text' };
    if (v === undefined) {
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
    $('ccOwnerOnly').hidden = !open; $('ccHospital').hidden = !open; $('ccMe').hidden = !open; $('ccLogout').hidden = !open;
    if (open) return;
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
  function write(kind, items0, expect, undoOf) {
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
          if (kind === 'publish') tx.delete(draftRef);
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
    $('ccConfirmList').replaceChildren.apply($('ccConfirmList'), o.changes.map(changeLine));
    var go = $('ccConfirmGo'); go.textContent = o.action; go.disabled = false; $('ccConfirmCancel').disabled = false;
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
  $('ccConfirm').addEventListener('close', function () { confirmRun = null; });

  var passDone = null, passMode = '';
  function askPassword(mode) {
    var d = $('ccPass'); passMode = mode;
    $('ccPassTitle').textContent = mode === 'lock' ? 'Command Center is locked' : 'Enter your password to continue';
    $('ccPassText').textContent = mode === 'lock' ? 'Nobody used this page for 15 minutes. Enter the password for ' + (S.user.email || 'your account') + ' to carry on.'
      : 'A change that reaches every app needs a sign-in from the last 15 minutes. Enter the password for ' + (S.user.email || 'your account') + '.';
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
    if (locked || !S.owner) return;
    closeSheets(); locked = true; root.classList.add('cc-locked');
    askPassword('lock').then(function () { unlock(); say('Unlocked.'); }, function () {});
  }
  setInterval(function () { if (S.owner && !locked && Date.now() - lastAct > IDLE_MS) lock(); }, Math.min(15000, IDLE_MS / 2));
  doc.addEventListener('visibilitychange', function () { if (doc.visibilityState === 'visible' && S.owner && !locked && Date.now() - lastAct > IDLE_MS) lock(); });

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
            ])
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

  /* the top bar: every app link in order, with Move up / Move down and a "Keep in More" tick */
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
    var list = h('ol', { class: 'cc-order', 'aria-labelledby': labelId(m) }, cur.order.map(function (id, i) {
      var a = m.apps.filter(function (x) { return x.id === id; })[0], name = a.label, tick = k + '-more-' + id;
      return h('li', { 'data-app': id }, [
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
    REG.forEach(function (m) { if (!by[m.area]) { by[m.area] = []; areas.push(m.area); } by[m.area].push(m); });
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
        h('p', { class: 'cc-sub', text: 'Every published change, newest first. Entries can’t be edited or deleted.' })])]),
      S.blocked ? blockedBanner() : null,
      h('section', { class: 'cc-card', 'aria-label': 'Change log' }, [
        S.log.length ? h('ul', { class: 'cc-rows', id: 'ccLog' }, S.log.map(function (e) { return entryRow(e, true); }))
          : h('p', { class: 'cc-empty', text: 'No changes yet.' })
      ])
    ];
  }

  var drawQ = 0, focusNext = '';
  function draw() { if (drawQ) return; drawQ = requestAnimationFrame(function () { drawQ = 0; paint(); }); }
  function paint() {
    if (!S.owner) return;
    var n = staged().length, badge = $('ccStagedCount');
    badge.hidden = !n; badge.textContent = n ? String(n) : '';
    badge.setAttribute('aria-label', n ? n + ' staged' : '');
    [].forEach.call($('ccTabs').querySelectorAll('a[data-view]'), function (a) {
      if (a.getAttribute('data-view') === S.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    doc.title = (S.view === 'home' ? '' : VIEWS[S.view] + ' · ') + 'Command Center · Pravix';
    if ($('ccHospital').textContent !== hospName()) $('ccHospital').textContent = hospName();
    var v = $('ccView'), act = doc.activeElement, keep = act && act.id && v.contains(act) ? { id: act.id, a: act.selectionStart, b: act.selectionEnd } : null;
    var ready = S.got.live && S.got.draft && S.got.log;
    var kids = !ready ? [loading()] : S.view === 'settings' ? viewSettings() : S.view === 'activity' ? viewActivity() : viewHome();
    v.replaceChildren.apply(v, kids.filter(Boolean));
    if (keep) { var e = $(keep.id); if (e) { try { e.focus(); if (keep.a != null && e.setSelectionRange) e.setSelectionRange(keep.a, keep.b); } catch (x) {} } }
    if (focusNext) { var f = $(focusNext); focusNext = ''; if (f) { try { f.focus(); } catch (x) {} } }
  }
  function route() {
    var want = (location.hash || '').replace('#', '');
    S.view = VIEWS[want] ? want : 'home';
    paint();
  }
  addEventListener('hashchange', function () { if (S.owner) { route(); try { $('ccMain').focus({ preventScroll: true }); } catch (e) {} scrollTo(0, 0); } });

  /* ── appearance: the page's own switch; assets/pvx-appearance.js remembers the choice for the person ── */
  function themeLabel() { $('ccTheme').setAttribute('aria-label', root.dataset.theme === 'light' ? 'Switch to dark appearance' : 'Switch to light appearance'); }
  $('ccTheme').addEventListener('click', function () { root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'; themeLabel(); });
  themeLabel();

  window.ccApp = { state: function () { return JSON.parse(JSON.stringify({ view: S.view, owner: S.owner, blocked: S.blocked, live: { seq: S.live.seq, values: S.live.values }, draft: S.draft, log: S.log.length, locked: locked })); },
                   lockNow: lock, idleMs: IDLE_MS };
})();
