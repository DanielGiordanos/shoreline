# App Check — bot protection for the database

Dec 13 2026. Finding M1 of the Dec 7 security audit: anyone can write check-ins and family messages straight to Firestore with
a script. App Check makes every database request carry a token that proves it came from a Pravix page in a real browser
(reCAPTCHA Enterprise, invisible: nobody is asked to solve anything). **Status: built, off.** Nothing changes until a site key is
filled in.

## What's here
- `assets/pvx-appcheck.js`: the switch (`siteKey`) and the start. Loaded by every page that uses the database right after
  Firebase's app library, with `assets/vendor/firebase-10.12.5/firebase-app-check-compat.js`; it starts App Check with the app,
  before the first request. A page that starts Firebase from `<head>` gets a hidden box for reCAPTCHA for that moment (reCAPTCHA
  needs `document.body`).
- `treatment/src/firebase-lite.mjs` → `treatment/firebase-lite.js`: Treatment Sheets' own Firebase build does the same from the
  same key (rebuilt; the conformance check against the emulator gives the same result as before).
- `sw.js`: Flow keeps the two new files for working offline (`flow-sw-5`).
- Checks: `_ci/sections/app_check.py` (every page starts App Check before its first request with a key, and nothing without one;
  the real Firebase libraries and Treatment's build really start it).

Scheduling's data still comes from the older Firebase project `shoreline-calendar` (its own module, `scheduling/index.html`),
which App Check on `shoreline-flow` doesn't cover.

## Turning it on (Daniel, console)
1. **Google Cloud console → Security → reCAPTCHA** (project shoreline-flow): create a **website** key, score-based (no checkbox),
   domains `shoreline.pravix.app` and `shoreline-flow.web.app`. Never add `localhost` to it.
2. **Billing must be on** for the project (Blaze). Without billing, reCAPTCHA stops answering after 10,000 checks in a month, and
   once App Check is enforced that would stop the whole site. With billing: the first 10,000 a month are free, then $8 a month up
   to 100,000.
3. **Firebase console → App Check → Apps → the web app → reCAPTCHA Enterprise:** paste the site key; set the token time to live to
   **24 hours** (each new token is one reCAPTCHA check, so a long life keeps the count low).
4. Put the site key in `assets/pvx-appcheck.js` (`siteKey: '…'`) and deploy. The site key is public by design.
5. **Monitor for a week:** Firebase console → App Check → Cloud Firestore shows verified and unverified requests. Every page
   should be sending verified ones; unverified ones from real users mean a page was missed.
6. **Enforce:** App Check → Cloud Firestore → Enforce. From then on, a request without a valid token is refused, scripts included.
   To undo: Unenforce (takes effect within minutes).
