# Moving shoreline.pravix.app to Firebase Hosting

Dec 12 2026. Closes findings H2 (plain HTTP still served) and M3 (no security headers) of the Dec 7 security audit, and is
what lets the repository go private without a paid GitHub plan (GitHub Pages on the free plan serves public repositories only).
**Status: prepared, not live.** Nothing here changes shoreline.pravix.app until the domain is pointed at Firebase (step 4).

## What's here
| File | What it does |
|---|---|
| `firebase.json` → `hosting` | serves `_site/`; security headers on every response; pages, service workers and the app manifest never cached; scripts and styles 10 minutes (as on GitHub Pages); images, fonts and WebAssembly a day |
| `security/hosting/build_site.py` | builds `_site/`: every tracked file GitHub Pages serves today, without `_source/`, `_ci/`, `security/`, the rules, `firebase.json` or `CNAME` |
| `security/hosting/hosting.test.mjs` | serves `_site/` in the Hosting emulator and checks every page (status, headers, caching), folder redirects (`/directory` → `/directory/`), file types, and that nothing private is served. Runs in the Security Rules Tests workflow and before every publish |
| `.github/workflows/hosting.yml` | **Publish site to Firebase Hosting**, manual: `preview` (a test address for 7 days) or `live` |

Headers are the policy `security/edge/worker.mjs` proposed: HSTS (short at first), `nosniff`, `SAMEORIGIN` framing,
`strict-origin-when-cross-origin`, a Permissions-Policy, an enforced CSP for framing and `upgrade-insecure-requests`, and a
broader CSP in Report-Only. Firebase Hosting redirects HTTP to HTTPS by itself.

## Cutover (Daniel: steps 1, 4, 6, 7 are console clicks)
1. **Google Cloud console → IAM** (project shoreline-flow): give the service account behind `FIREBASE_SERVICE_ACCOUNT` the role **Firebase Hosting Admin** as well.
2. **Actions → Publish site to Firebase Hosting → Run, channel `preview`.** The run prints a test address. Sign in there and check Flow, Treatment, Directory, Check-in and the tracker. Add that address to Firebase **Authentication → Settings → Authorized domains** if sign-in refuses it.
3. **Run again with `live`.** The site is then at `https://shoreline-flow.web.app` as well; shoreline.pravix.app still comes from GitHub Pages.
4. **Firebase console → Hosting → Add custom domain → `shoreline.pravix.app`.** Firebase shows the DNS records. Enter them in **Cloudflare** (not GoDaddy), as **DNS only (grey cloud)**: a proxied record stops Firebase issuing the certificate. Replace the current GitHub Pages record for `shoreline`.
5. When Firebase shows the domain as connected: `curl -sI http://shoreline.pravix.app/` gives a redirect to HTTPS, and `curl -sI https://shoreline.pravix.app/` shows the headers.
6. **GitHub → repository Settings → Pages:** turn GitHub Pages off. Then **Settings → General → Change visibility → Private.**
7. After a week without problems: raise `Strict-Transport-Security` in `firebase.json` to `max-age=31536000` and publish.

From the cutover on, a merge into `main` is not live until **Publish site to Firebase Hosting** (`live`) runs. Once that has
worked for a while, the workflow can run on every push to `main` instead.

## Cost
On the free Spark plan Firebase Hosting allows 10 GB stored and 360 MB transferred a day; on Blaze, transfer past that is
$0.15/GB. The site is about 90 MB, most of it Kura's Python engine, Grid's engine and Forms' text reader, which only their
users download (and then from the browser's cache).
