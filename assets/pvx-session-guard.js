/* Pravix session guard - shared hospital computers (security audit of Dec 7 2026, finding H3).
   Used by Rounds, Ultrasound and Intern reviews; Flow carries the same guard in its own build
   (_source/flow/privacy.session-guard.js). Every page on shoreline.pravix.app shares one offline copy of the database
   (IndexedDB "firestore/[DEFAULT]/shoreline-flow"), so these pages share its marks too:
     pvx:fs:purge   (localStorage) a sign-out could not remove the copy (another tab had it open): remove it at the next start
     pvx:active:at  (localStorage) the last click, touch or key in any Pravix tab, so activity anywhere keeps every tab signed in
     pvx:auth:note  (sessionStorage) why the session ended, shown on the sign-in card after the reload

   1. pvxFsOpen(db, open): call instead of opening the offline copy. Removes a copy left over from a sign-out first.
   2. pvxSessionGuard(o): when the session ends (Logout here or in another tab, expiry), the page closes the database,
      removes the offline copy and reloads to its sign-in card. Unsaved work is never thrown away: if the page says the last
      save failed, the computer is offline, or writes are still waiting after a few seconds, the copy stays.
      After o.idleMin minutes (15) without activity the page asks "Still working?" for one minute, then signs out.
      o = { auth, db, signOut(), ask({title,msg,ok,cancel}) -> {done: Promise<bool keep>, close(keep)},
            note(text) shown on the sign-in card, unsyncedEvent (optional, an event whose detail.state is 'error'/'saved'),
            exempt (optional, true = never signed out for sitting still), idleMin (optional) } */
(function () {
  var PURGE = 'pvx:fs:purge', ACTIVE = 'pvx:active:at', NOTE = 'pvx:auth:note';
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }

  window.pvxFsOpen = function (db, open) {
    if (ls(PURGE) === '1' && db && db.clearPersistence) {
      var go = function () { try { open(); } catch (e) {} };
      try { db.clearPersistence().then(function () { ls(PURGE, null); }, function () {}).then(go, go); } catch (e) { go(); }
    } else { try { open(); } catch (e) {} }
  };

  window.pvxSessionGuard = function (o) {
    if (!o || !o.auth || !o.db || window.__pvxSessionGuard) return;
    window.__pvxSessionGuard = true;
    var auth = o.auth, db = o.db;
    var idleMin = (function () { var v = Number(window.PVX_IDLE_MIN || o.idleMin); return v > 0 ? v : 15; })();
    var warnMs = Math.min(60000, idleMin * 30000), mins = idleMin + ' minute' + (idleMin === 1 ? '' : 's');
    var had = false, unsynced = false, leaving = false, pendingNote = '';

    try { var kept = sessionStorage.getItem(NOTE); if (kept) { sessionStorage.removeItem(NOTE); if (o.note) o.note(kept); } } catch (e) {}
    if (o.unsyncedEvent) window.addEventListener(o.unsyncedEvent, function (e) { var s = e && e.detail && e.detail.state; if (s === 'error') unsynced = true; else if (s === 'saved' || s === 'idle') unsynced = false; });

    function settled(ms) {   /* true when no write is still waiting for the server */
      if (!db.waitForPendingWrites) return Promise.resolve(true);
      return Promise.race([db.waitForPendingWrites().then(function () { return true; }, function () { return false; }),
        new Promise(function (r) { setTimeout(function () { r(false); }, ms); })]);
    }
    function clearCopy() {
      if (leaving || !db.terminate || !db.clearPersistence) return;
      if (unsynced || navigator.onLine === false) { console.info('[session] the offline copy stays: changes are still waiting to be sent'); return; }
      leaving = true;
      settled(3000).then(function (ok) {
        if (!ok) { leaving = false; console.info('[session] the offline copy stays: changes are still waiting to be sent'); return; }
        ls(PURGE, '1');
        try { if (pendingNote) sessionStorage.setItem(NOTE, pendingNote); } catch (e) {}
        var gone = false, go = function () { if (gone) return; gone = true; try { location.reload(); } catch (e) {} }, t = setTimeout(go, 4000);
        Promise.resolve().then(function () { return db.terminate(); }).then(function () { return db.clearPersistence(); })
          .then(function () { ls(PURGE, null); }, function (e) { console.warn('[session] the offline copy will be removed the next time Pravix opens', e && e.code || ''); })
          .then(function () { clearTimeout(t); go(); });
      });
    }

    var last = Date.now(), wrote = 0, asking = false;
    function seen(force) { last = Date.now(); if (force === true || last - wrote > 5000) { wrote = last; ls(ACTIVE, String(last)); } }
    function lastAny() { return Math.max(last, Number(ls(ACTIVE)) || 0); }

    auth.onAuthStateChanged(function (u) { if (u) { had = true; seen(true); } else if (had) { had = false; clearCopy(); } });
    if (o.exempt) return;

    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) { window.addEventListener(t, seen, { capture: true, passive: true }); });
    function idleOut() {
      pendingNote = 'Signed out after ' + mins + ' without activity.';
      try { if (o.note) o.note(pendingNote); } catch (e) {}
      settled(4000).then(function () { try { o.signOut(); } catch (e) { try { auth.signOut(); } catch (_) {} } });   /* waiting writes go first */
    }
    function ask() {
      asking = true;
      var shown = Date.now(), a = null;
      try { a = o.ask({ title: 'Still working?', msg: 'To protect patient information, Pravix signs out after ' + mins + ' without activity.', ok: 'Keep working', cancel: 'Sign out' }); } catch (e) {}
      if (!a || !a.done) { asking = false; idleOut(); return; }
      var t = setTimeout(function () { try { a.close(lastAny() > shown); } catch (e) {} }, warnMs);
      a.done.then(function (keep) { clearTimeout(t); asking = false; if (keep) seen(true); else if (auth.currentUser) idleOut(); });
    }
    setInterval(function () {
      if (!auth.currentUser || asking || leaving) return;
      var idle = Date.now() - lastAny(), limit = idleMin * 60000;
      if (idle >= limit) { idleOut(); return; }   /* for example the computer slept */
      if (idle >= limit - warnMs && o.ask) ask();
    }, Math.min(5000, Math.max(250, warnMs / 4)));
  };
})();
