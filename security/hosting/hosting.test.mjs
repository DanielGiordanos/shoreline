// Firebase Hosting for shoreline.pravix.app (Dec 12 2026; security audit of Dec 7, findings H2 and M3).
// Serves _site/ (security/hosting/build_site.py) in the Hosting emulator and checks what the live host would send:
//   npx firebase-tools emulators:exec --only hosting --project demo-pravix-hosting "node security/hosting/hosting.test.mjs"
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.HOSTING_URL || 'http://127.0.0.1:5000';
const SITE = path.resolve('_site');
let n = 0;
const check = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error('FAIL ' + name + '\n  ' + (e.message || e)); process.exitCode = 1; } };
const get = (p) => fetch(BASE + p, { redirect: 'manual' });

// every page the site has, as a visitor opens it (folders with a slash, like GitHub Pages)
const pages = [];
(function walk(dir, rel) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel + '/' + e.name;
    if (e.isDirectory()) walk(path.join(dir, e.name), r);
    else if (e.name === 'index.html') pages.push(rel + '/');
    else if (e.name.endsWith('.html')) pages.push(r);
  }
})(SITE, '');
assert.ok(pages.length > 40, 'expected the whole site in _site/, found ' + pages.length + ' pages');

const SECURITY = {
  'x-content-type-options': /^nosniff$/,
  'referrer-policy': /^strict-origin-when-cross-origin$/,
  'x-frame-options': /^SAMEORIGIN$/,
  'content-security-policy': /frame-ancestors 'self'.*upgrade-insecure-requests/,
  'content-security-policy-report-only': /object-src 'none'/,
  'permissions-policy': /geolocation=\(\)/,
  'strict-transport-security': /max-age=\d+/,
};

await check('every page (' + pages.length + ') opens, with every security header and no caching of the page itself', async () => {
  const bad = [];
  for (const p of pages) {
    const r = await get(p);
    if (r.status !== 200) { bad.push(p + ' ' + r.status); continue; }
    for (const [h, re] of Object.entries(SECURITY)) if (!re.test(r.headers.get(h) || '')) bad.push(p + ' ' + h + '=' + r.headers.get(h));
    if (!/no-cache/.test(r.headers.get('cache-control') || '')) bad.push(p + ' cache-control=' + r.headers.get('cache-control'));
    if (!/text\/html/.test(r.headers.get('content-type') || '')) bad.push(p + ' content-type=' + r.headers.get('content-type'));
  }
  assert.ok(bad.length === 0, bad.length + ' problems: ' + bad.slice(0, 12).join(' | '));
});
await check('a folder without its slash goes to the folder, as on GitHub Pages (/directory → /directory/)', async () => {
  for (const p of ['/directory', '/treatment', '/sgvp/assessment', '/checkin']) {
    const r = await get(p);
    assert.ok([301, 302, 308].includes(r.status), p + ' ' + r.status);
    assert.equal(new URL(r.headers.get('location'), BASE).pathname, p + '/');
  }
});
await check('a file keeps its name: no slash is added to /track.html, /flow-client-checkin.html or a script', async () => {
  for (const p of ['/track.html', '/flow-client-checkin.html', '/assets/flow/app.js', '/manifest.webmanifest']) assert.equal((await get(p)).status, 200, p);
});
await check('scripts and styles: the right type, cached 10 minutes like today (their ?v= stamps change with every build)', async () => {
  const r = await get('/assets/flow/app.js');
  assert.match(r.headers.get('content-type'), /javascript/); assert.match(r.headers.get('cache-control'), /max-age=600/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
});
await check('service workers and the app manifest are never cached, so an update reaches every screen', async () => {
  for (const p of ['/sw.js', '/manifest.webmanifest']) assert.match((await get(p)).headers.get('cache-control') || '', /no-cache/, p);
  const ds = fs.existsSync(path.join(SITE, 'treatment', 'downtime-sw.js'));
  if (ds) assert.match((await get('/treatment/downtime-sw.js')).headers.get('cache-control') || '', /no-cache/);
});
await check('WebAssembly is served as application/wasm (Kura’s Python engine and Forms’ text reader need it)', async () => {
  const w = ['/kura/pyodide/pyodide.asm.wasm'].filter(p => fs.existsSync(path.join(SITE, p)));
  for (const p of w) assert.equal((await get(p)).headers.get('content-type'), 'application/wasm', p);
});
await check('nothing that isn’t the site is served: sources, tests, rules, Firebase settings, the Pages domain file', async () => {
  for (const p of ['/_source/flow/order.json', '/_ci/core.py', '/security/edge/README.md', '/security/hosting/build_site.py',
                   '/firestore.rules', '/firebase.json', '/CNAME', '/.github/workflows/tests.yml', '/.gitignore'])
    assert.equal((await get(p)).status, 404, p);
});
await check('an unknown address is a 404, not the home page', async () => {
  assert.equal((await get('/no-such-page/')).status, 404);
});

if (!process.exitCode) console.log('PASS Firebase Hosting: ' + n + ' checks, ' + pages.length + ' pages');
