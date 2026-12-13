/* Pravix App Check (Dec 13 2026; security audit of Dec 7, finding M1: the public check-in and family-message writes have no
   bot protection). App Check makes every request to the database prove it came from a Pravix page on a real browser
   (reCAPTCHA Enterprise, invisible: nobody is asked to solve anything).

   OFF until siteKey is filled in below. Then:
   1. the pages send App Check tokens and Firebase console → App Check shows how many requests are verified ("monitor");
   2. once nearly all are, Firebase console → App Check → Cloud Firestore → Enforce: requests without a token are refused.
   Steps: security/app-check/README.md.

   Every page that uses the database loads this file right after firebase-app-compat.js (and the App Check library beside it),
   before it starts Firebase: it wraps firebase.initializeApp so App Check starts with the app, before the first request.
   Treatment Sheets' own Firebase build (treatment/firebase-lite.js) reads the same key from window.PVX_APPCHECK. */
(function () {
  var CFG = window.PVX_APPCHECK = window.PVX_APPCHECK || {
    siteKey: ''    /* the reCAPTCHA Enterprise site key for shoreline.pravix.app; '' = App Check off */
  };
  if (window.__pvxAppCheckKey !== undefined) CFG.siteKey = window.__pvxAppCheckKey;   /* tests */
  var fb = window.firebase;
  function activate(app) {
    if (!CFG.siteKey || !app || app.__pvxAppCheck || !fb.appCheck || !fb.appCheck.ReCaptchaEnterpriseProvider) return;
    app.__pvxAppCheck = true;
    /* reCAPTCHA puts its hidden box in document.body, which doesn't exist yet when a page starts Firebase from <head>.
       For that one moment, document.body is a hidden box of our own at the end of <html>; the page's real body is untouched. */
    var shim = null;
    if (!document.body) {
      shim = document.createElement('div'); shim.id = 'pvxAppCheckBox'; shim.hidden = true; shim.setAttribute('aria-hidden', 'true');
      document.documentElement.appendChild(shim);
      try { Object.defineProperty(document, 'body', { configurable: true, get: function () { return shim; } }); } catch (e) { shim = null; }
    }
    try {
      var ac = typeof app.appCheck === 'function' ? app.appCheck() : fb.appCheck(app);
      ac.activate(new fb.appCheck.ReCaptchaEnterpriseProvider(CFG.siteKey), true);
    } catch (e) { console.warn('[app-check] not started', e && e.message || e); }
    if (shim) { try { delete document.body; } catch (e) {} }
  }
  if (!fb || typeof fb.initializeApp !== 'function' || fb.__pvxAppCheckWrapped) return;   /* Treatment: firebase-lite does it itself */
  fb.__pvxAppCheckWrapped = true;
  var init = fb.initializeApp;
  fb.initializeApp = function () { var app = init.apply(this, arguments); activate(app); return app; };
  try { (fb.apps || []).forEach(activate); } catch (e) {}   /* an app started before this file (shouldn't happen) */
})();
