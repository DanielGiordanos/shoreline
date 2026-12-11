'use strict';
/*
 * cc1 and cc2 (Dec 8 2026): Command Center foundation, then hospital and navigation (the public copy and logos). pvx_config/{hospital} is the hospital's live settings, with one
 * change-log entry per version and the owner's staged draft. Emulator only (demo-pravix-security); synthetic users.
 *
 * What these prove:
 *   - staff of the hospital read the live settings; nobody else does, and nobody lists them;
 *   - only the owner publishes, only with a recent sign-in, one version at a time, and never without its log entry;
 *   - a log entry cannot be written without its version, forged, changed or deleted;
 *   - the draft is the owner's alone;
 *   - (cc2) the public copy moves with every version, holds the hospital and navigation groups of the live settings
 *     and nothing else, is read by anyone and written only by the owner; a logo is stored once, under the SHA-256
 *     of its content, by the owner only.
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, query, where } = require('firebase/firestore');

const OWNER = 'synthetic-owner@pravix.app';
const now = () => Math.floor(Date.now() / 1000);

async function main() {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'Only run with FIRESTORE_EMULATOR_HOST set by Firebase Emulator Suite');
  const rules = fs.readFileSync(path.resolve(__dirname, '../firestore.rules'), 'utf8');
  const env = await initializeTestEnvironment({ projectId: 'demo-pravix-security', firestore: { rules } });
  let passed = 0;
  const check = async (name, fn) => { await fn(); passed++; process.stdout.write('PASS ' + name + '\n'); };
  const pad = (n) => String(n).padStart(6, '0');
  const live = (db) => doc(db, 'pvx_config', 'shoreline');
  const log = (db, id) => doc(db, 'pvx_config', 'shoreline', 'log', id);
  const draft = (db, id) => doc(db, 'pvx_config', 'shoreline', 'draft', id || 'current');
  const pub = (db) => doc(db, 'pvx_public', 'shoreline');
  const asset = (db, id) => doc(db, 'pvx_public', 'shoreline', 'assets', id);
  const pubDoc = (seq, extra) => Object.assign({ tenant_id: 'shoreline', seq, values: {}, updated_at: serverTimestamp() }, extra || {});
  const sha = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');
  const imgDoc = (b64, uid, extra) => Object.assign({ mime: 'image/png', b64, w: 240, h: 58, bytes: Math.floor(b64.length * 3 / 4),
    created_at: serverTimestamp(), created_by_uid: uid || 'owner-a' }, extra || {});
  const liveDoc = (seq, uid, email, extra) => Object.assign({
    tenant_id: 'shoreline', seq, log_id: pad(seq), values: { system: { test_note: 'v' + seq } },
    published_at: serverTimestamp(), published_by: email || OWNER, published_by_uid: uid || 'owner-a',
  }, extra || {});
  const logDoc = (seq, uid, email, extra) => Object.assign({
    seq, at: serverTimestamp(), by: email || OWNER, by_uid: uid || 'owner-a', kind: 'publish',
    summary: 'Test note', changes: [{ id: 'system.test_note', after: 'v' + seq }],
  }, extra || {});
  /* one publish, as the command center writes it: the live document, its log entry and the public copy in one batch */
  const publish = (db, seq, opt) => {
    const o = opt || {}, b = writeBatch(db);
    if (!o.noLive) b.set(live(db), liveDoc(seq, o.uid, o.email, o.live));
    if (!o.noLog) b.set(log(db, o.logId || pad(seq)), logDoc(o.logSeq || seq, o.uid, o.email, o.log));
    if (!o.noPub) b.set(pub(db), pubDoc(o.pubSeq || seq, o.pub));
    return b.commit();
  };
  try {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'staff_members', 'owner-a'), { active: true, tenant_id: 'shoreline', role: 'owner', kura_owner: true });
      await setDoc(doc(db, 'staff_members', 'owner-off'), { active: false, tenant_id: 'shoreline', role: 'owner' });
      await setDoc(doc(db, 'staff_members', 'owner-other'), { active: true, tenant_id: 'another-hospital', role: 'owner' });
      await setDoc(doc(db, 'staff_members', 'admin-a'), { active: true, tenant_id: 'shoreline', role: 'admin' });
      await setDoc(doc(db, 'staff_members', 'mgmt-a'), { active: true, tenant_id: 'shoreline', role: 'management' });
      await setDoc(doc(db, 'staff_members', 'doc-a'), { active: true, tenant_id: 'shoreline', role: 'doctor' });
      await setDoc(doc(db, 'staff_members', 'rev-a'), { active: true, tenant_id: 'shoreline', role: 'reviewer' });
      await setDoc(doc(db, 'staff_members', 'lobby-uid'), { active: true, tenant_id: 'shoreline', role: 'owner' });
      await setDoc(doc(db, 'sheets', 's1'), { tenant_id: 'shoreline', status: 'active', patient: { name: 'Biscuit' } });
      await setDoc(doc(db, 'sheets', 's-other'), { tenant_id: 'another-hospital', status: 'active', patient: { name: 'Elsewhere' } });
    });
    const as = (uid, email, authAgeSec) => env.authenticatedContext(uid, {
      email, email_verified: true, auth_time: now() - (authAgeSec || 0),
    }).firestore();
    const owner = as('owner-a', OWNER, 60);                      /* signed in a minute ago */
    const ownerStale = as('owner-a', OWNER, 16 * 60);            /* signed in 16 minutes ago */
    const ownerOff = as('owner-off', 'off@pravix.app', 60);
    const ownerOther = as('owner-other', 'other@pravix.app', 60);
    const admin = as('admin-a', 'synthetic-admin@vca.com', 60);
    const mgmt = as('mgmt-a', 'synthetic-manager@vca.com', 60);
    const dr = as('doc-a', 'synthetic-doctor@vca.com', 60);
    const rev = as('rev-a', 'synthetic-reviewer@vca.com', 60);
    const lobby = as('lobby-uid', 'au733@vca.com', 60);
    const unlisted = as('nobody', 'someone@gmail.com', 60);
    const anon = env.unauthenticatedContext().firestore();

    /* ── before anything is published ── */
    await check('staff read the live settings address even before anything is published', () =>
      assertSucceeds(getDoc(live(dr))));
    await check('nobody but the owner starts the settings: admin, management, doctor, reviewer, lobby, unlisted, signed out', async () => {
      for (const [db, uid, em] of [[admin, 'admin-a', 'synthetic-admin@vca.com'], [mgmt, 'mgmt-a', 'synthetic-manager@vca.com'],
        [dr, 'doc-a', 'synthetic-doctor@vca.com'], [rev, 'rev-a', 'synthetic-reviewer@vca.com'], [lobby, 'lobby-uid', 'au733@vca.com'],
        [unlisted, 'nobody', 'someone@gmail.com'], [ownerOff, 'owner-off', 'off@pravix.app'], [ownerOther, 'owner-other', 'other@pravix.app']])
        await assertFails(publish(db, 1, { uid, email: em }));
      await assertFails(publish(anon, 1));
    });
    await check('the first version must be 1', () => assertFails(publish(owner, 2)));
    await check('the owner cannot publish on a sign-in older than 15 minutes', () => assertFails(publish(ownerStale, 1)));
    await check('the live settings cannot be written without their log entry', () => assertFails(publish(owner, 1, { noLog: true })));
    await check('a log entry cannot be written without its version', () => assertFails(publish(owner, 1, { noLive: true })));
    await check('the log entry must carry the same version as the live settings', () =>
      assertFails(publish(owner, 1, { logSeq: 7 })));
    await check('the log entry must be the one the live settings name', () =>
      assertFails(publish(owner, 1, { logId: '000009' })));
    await check('the live settings must say who published them, truthfully', async () => {
      await assertFails(publish(owner, 1, { live: { published_by_uid: 'someone-else' } }));
      await assertFails(publish(owner, 1, { live: { published_by: 'someone@else.com' } }));
      await assertFails(publish(owner, 1, { live: { published_at: new Date('2020-01-01') } }));
    });
    await check('the log entry must say who and when, truthfully', async () => {
      await assertFails(publish(owner, 1, { log: { by_uid: 'someone-else' } }));
      await assertFails(publish(owner, 1, { log: { by: 'someone@else.com' } }));
      await assertFails(publish(owner, 1, { log: { at: new Date('2020-01-01') } }));
    });
    await check('no extra fields on the live settings or the log entry', async () => {
      await assertFails(publish(owner, 1, { live: { role: 'owner' } }));
      await assertFails(publish(owner, 1, { log: { note: 'x' } }));
    });
    await check('the settings belong to the hospital in their address', () =>
      assertFails(publish(owner, 1, { live: { tenant_id: 'another-hospital' } })));
    await check('a log entry needs a kind the command center knows, and at least one change', async () => {
      await assertFails(publish(owner, 1, { log: { kind: 'delete-everything' } }));
      await assertFails(publish(owner, 1, { log: { changes: [] } }));
    });

    /* ── the owner publishes ── */
    await check('the owner publishes version 1 with its log entry', () => assertSucceeds(publish(owner, 1)));
    await check('the owner publishes version 2, and an undo as version 3', async () => {
      await assertSucceeds(publish(owner, 2));
      await assertSucceeds(publish(owner, 3, { log: { kind: 'undo', undo_of: 2 } }));
    });
    await check('a version cannot be skipped, repeated or rolled back', async () => {
      await assertFails(publish(owner, 5));
      await assertFails(publish(owner, 3));
      await assertFails(publish(owner, 1));
    });
    await check('the owner cannot change the live settings without a new log entry', () =>
      assertFails(updateDoc(live(owner), { values: { system: { test_note: 'quiet change' } } })));
    await check('the owner cannot publish version 4 on a stale sign-in', () => assertFails(publish(ownerStale, 4)));

    /* ── reading ── */
    await check('every staff role of the hospital reads the live settings', async () => {
      for (const db of [owner, ownerStale, admin, mgmt, dr]) await assertSucceeds(getDoc(live(db)));
    });
    await check('nobody else reads them: reviewer, lobby, disabled, another hospital, unlisted, signed out', async () => {
      for (const db of [rev, lobby, ownerOff, ownerOther, unlisted, anon]) await assertFails(getDoc(live(db)));
    });
    await check('nobody lists the settings of every hospital, the owner included', async () => {
      for (const db of [owner, admin, dr, anon]) await assertFails(getDocs(collection(db, 'pvx_config')));
    });
    await check('another hospital\'s settings stay closed to this hospital\'s staff and owner', async () => {
      await assertFails(getDoc(doc(dr, 'pvx_config', 'another-hospital')));
      await assertFails(getDoc(doc(owner, 'pvx_config', 'another-hospital')));
    });
    await check('the owner reads the change log, on any sign-in age', async () => {
      await assertSucceeds(getDocs(collection(owner, 'pvx_config', 'shoreline', 'log')));
      await assertSucceeds(getDoc(log(ownerStale, pad(1))));
    });
    await check('nobody else reads the change log', async () => {
      for (const db of [admin, mgmt, dr, rev, lobby, unlisted, anon]) {
        await assertFails(getDoc(log(db, pad(1))));
        await assertFails(getDocs(collection(db, 'pvx_config', 'shoreline', 'log')));
      }
    });

    /* ── the history cannot be rewritten ── */
    await check('a log entry is never changed or deleted, by the owner either', async () => {
      await assertFails(updateDoc(log(owner, pad(1)), { summary: 'rewritten' }));
      await assertFails(setDoc(log(owner, pad(1)), logDoc(1)));
      await assertFails(deleteDoc(log(owner, pad(2))));
    });
    await check('an extra log entry cannot be slipped in beside a real version', () =>
      assertFails(setDoc(log(owner, '000003b'), logDoc(3))));
    await check('the live settings are never deleted, by the owner either', () => assertFails(deleteDoc(live(owner))));

    /* ── the draft ── */
    await check('the owner stages, changes and discards a draft, with no recent sign-in needed', async () => {
      const d = { items: [{ id: 'system.test_note', value: 'staged' }], updated_at: serverTimestamp(), updated_by_uid: 'owner-a' };
      await assertSucceeds(setDoc(draft(ownerStale), d));
      await assertSucceeds(setDoc(draft(ownerStale), Object.assign({}, d, { items: [] })));
      await assertSucceeds(getDoc(draft(owner)));
      await assertSucceeds(deleteDoc(draft(owner)));
    });
    await check('a draft has one address and a fixed shape', async () => {
      const d = { items: [], updated_at: serverTimestamp(), updated_by_uid: 'owner-a' };
      await assertFails(setDoc(draft(owner, 'another'), d));
      await assertFails(setDoc(draft(owner), Object.assign({}, d, { updated_by_uid: 'someone-else' })));
      await assertFails(setDoc(draft(owner), Object.assign({}, d, { values: {} })));
      await assertFails(setDoc(draft(owner), Object.assign({}, d, { items: 'not a list' })));
    });
    await check('nobody else reads or writes the draft', async () => {
      await env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(draft(ctx.firestore()), { items: [{ id: 'system.test_note', value: 'staged' }], updated_by_uid: 'owner-a' });
      });
      for (const [db, uid] of [[admin, 'admin-a'], [mgmt, 'mgmt-a'], [dr, 'doc-a'], [rev, 'rev-a'], [lobby, 'lobby-uid'], [unlisted, 'nobody'], [ownerOther, 'owner-other']]) {
        await assertFails(getDoc(draft(db)));
        await assertFails(setDoc(draft(db), { items: [], updated_at: serverTimestamp(), updated_by_uid: uid }));
        await assertFails(deleteDoc(draft(db)));
      }
      await assertFails(getDoc(draft(anon)));
    });
    await check('a publish that clears the draft in the same batch goes through', async () => {
      const b = writeBatch(owner);
      b.set(live(owner), liveDoc(4)); b.set(log(owner, pad(4)), logDoc(4)); b.set(pub(owner), pubDoc(4)); b.delete(draft(owner));
      await assertSucceeds(b.commit());
    });

    /* ── cc2: the public copy ── */
    const HOSP = { name: 'Synthetic Animal Hospital', full_name: 'Synthetic Animal Hospital & Emergency Center', logo_dark: { asset: 'a'.repeat(64), w: 240, h: 58 } };
    const NAV = { bar: { order: ['navFlow', 'navRounds', 'navDirectory'], more: ['navDirectory'] } };
    const V5 = { hospital: HOSP, nav: NAV, announce: { banner: { text: 'Staff only: Flow restarts at 6 PM', tone: 'warning' } }, system: { test_note: 'v5' } };
    await check('the live settings cannot be published without the public copy', () => assertFails(publish(owner, 5, { noPub: true })));
    await check('the public copy must be at the same version as the live settings', async () => {
      await assertFails(publish(owner, 5, { pubSeq: 4 }));
      await assertFails(publish(owner, 5, { pubSeq: 6 }));
      await assertFails(setDoc(pub(owner), pubDoc(9)));
    });
    await check('the public copy must hold the hospital and navigation groups exactly as the live settings have them', async () => {
      await assertFails(publish(owner, 5, { live: { values: V5 } }));                                                   /* both groups missing */
      await assertFails(publish(owner, 5, { live: { values: V5 }, pub: { values: { hospital: HOSP } } }));               /* navigation missing */
      await assertFails(publish(owner, 5, { live: { values: V5 }, pub: { values: { hospital: Object.assign({}, HOSP, { name: 'Another name' }), nav: NAV } } }));
      await assertFails(publish(owner, 5, { live: { values: V5 }, pub: { values: { hospital: HOSP, nav: { bar: { order: ['navFlow'], more: [] } } } } }));
      await assertFails(publish(owner, 5, { pub: { values: { hospital: HOSP } } }));                                     /* a group the live settings don't have */
    });
    await check('a staff-only setting can never be copied to the public copy', async () => {
      await assertFails(publish(owner, 5, { live: { values: V5 }, pub: { values: { hospital: HOSP, nav: NAV, announce: V5.announce } } }));
      await assertFails(publish(owner, 5, { live: { values: V5 }, pub: { values: { hospital: HOSP, nav: NAV, system: V5.system } } }));
    });
    await check('no extra fields, another hospital or an old date on the public copy', async () => {
      await assertFails(publish(owner, 5, { live: { values: V5 }, pub: { values: { hospital: HOSP, nav: NAV }, published_by: OWNER } }));
      await assertFails(publish(owner, 5, { live: { values: V5 }, pub: { values: { hospital: HOSP, nav: NAV }, tenant_id: 'another-hospital' } }));
      await assertFails(publish(owner, 5, { live: { values: V5 }, pub: { values: { hospital: HOSP, nav: NAV }, updated_at: new Date('2020-01-01') } }));
    });
    await check('the owner publishes version 5 with the hospital and navigation groups in the public copy', () =>
      assertSucceeds(publish(owner, 5, { live: { values: V5 }, pub: { values: { hospital: HOSP, nav: NAV } } })));
    await check('anyone reads the public copy, signed in or not', async () => {
      for (const db of [anon, unlisted, rev, lobby, dr, owner]) await assertSucceeds(getDoc(pub(db)));
      const d = (await getDoc(pub(anon))).data();
      assert.deepEqual(Object.keys(d.values).sort(), ['hospital', 'nav']);
      assert.equal(d.values.hospital.name, 'Synthetic Animal Hospital');
    });
    await check('signed-out visitors still cannot read the live settings, the log or the draft', async () => {
      await assertFails(getDoc(live(anon))); await assertFails(getDoc(log(anon, pad(5)))); await assertFails(getDoc(draft(anon)));
    });
    await check('nobody lists the public copies of every hospital', async () => {
      for (const db of [anon, dr, owner]) await assertFails(getDocs(collection(db, 'pvx_public')));
    });
    await check('nobody but the owner, on a recent sign-in, writes the public copy', async () => {
      const same = pubDoc(5, { values: { hospital: HOSP, nav: NAV } });
      for (const db of [admin, mgmt, dr, rev, lobby, unlisted, ownerOff, ownerOther, anon, ownerStale]) await assertFails(setDoc(pub(db), same));
      await assertSucceeds(setDoc(pub(owner), same));          /* the same copy again, at the live version: allowed, and changes nothing */
      await assertFails(setDoc(pub(owner), pubDoc(5, { values: { hospital: Object.assign({}, HOSP, { name: 'Quiet change' }), nav: NAV } })));
    });
    await check('the public copy is never deleted, by the owner either', () => assertFails(deleteDoc(pub(owner))));
    await check('a later version that removes the groups empties the public copy with it', async () => {
      await assertFails(publish(owner, 6, { pub: { values: { hospital: HOSP, nav: NAV } } }));
      await assertSucceeds(publish(owner, 6));
      assert.deepEqual((await getDoc(pub(anon))).data().values, {});
    });

    /* ── cc2: logos ── */
    const B64 = Buffer.from('synthetic image bytes, not a real picture, long enough to store').toString('base64');
    const ID = sha(B64);
    await check('nobody but the owner, on a recent sign-in, stores a logo', async () => {
      for (const [db, uid] of [[admin, 'admin-a'], [mgmt, 'mgmt-a'], [dr, 'doc-a'], [rev, 'rev-a'], [lobby, 'lobby-uid'], [unlisted, 'nobody'],
        [ownerOff, 'owner-off'], [ownerOther, 'owner-other'], [ownerStale, 'owner-a']])
        await assertFails(setDoc(asset(db, ID), imgDoc(B64, uid)));
      await assertFails(setDoc(asset(anon, ID), imgDoc(B64)));
    });
    await check('a logo is stored only under the SHA-256 of its own content', async () => {
      await assertFails(setDoc(asset(owner, sha(B64 + 'x')), imgDoc(B64)));
      await assertFails(setDoc(asset(owner, 'logo-dark'), imgDoc(B64)));
      await assertFails(setDoc(asset(owner, ID.toUpperCase()), imgDoc(B64)));
    });
    await check('a logo has a fixed shape: a PNG, a size, truthful stamps, nothing extra', async () => {
      await assertFails(setDoc(asset(owner, ID), imgDoc(B64, 'owner-a', { mime: 'image/svg+xml' })));
      await assertFails(setDoc(asset(owner, ID), imgDoc(B64, 'owner-a', { mime: 'text/html' })));
      await assertFails(setDoc(asset(owner, ID), imgDoc(B64, 'owner-a', { w: 0 })));
      await assertFails(setDoc(asset(owner, ID), imgDoc(B64, 'owner-a', { h: 5000 })));
      await assertFails(setDoc(asset(owner, ID), imgDoc(B64, 'someone-else')));
      await assertFails(setDoc(asset(owner, ID), imgDoc(B64, 'owner-a', { created_at: new Date('2020-01-01') })));
      await assertFails(setDoc(asset(owner, ID), imgDoc(B64, 'owner-a', { script: 'x' })));
      const big = 'A'.repeat(400001);
      await assertFails(setDoc(asset(owner, sha(big)), imgDoc(big)));
    });
    await check('the owner stores a logo', () => assertSucceeds(setDoc(asset(owner, ID), imgDoc(B64))));
    await check('a stored logo is never changed or deleted, by the owner either', async () => {
      await assertFails(setDoc(asset(owner, ID), imgDoc(B64)));
      await assertFails(updateDoc(asset(owner, ID), { w: 100 }));
      await assertFails(deleteDoc(asset(owner, ID)));
    });
    await check('anyone reads a logo by its address; nobody lists the logos', async () => {
      for (const db of [anon, unlisted, dr, owner]) await assertSucceeds(getDoc(asset(db, ID)));
      for (const db of [anon, dr, owner]) await assertFails(getDocs(collection(db, 'pvx_public', 'shoreline', 'assets')));
    });
    await check('a publish that stores a new logo and points the settings at it goes through in one batch', async () => {
      const b2 = Buffer.from('a second synthetic image, also long enough to be stored here').toString('base64'), id2 = sha(b2);
      const h = { name: 'Synthetic Animal Hospital', logo_dark: { asset: id2, w: 240, h: 58 } };
      const b = writeBatch(owner);
      b.set(live(owner), liveDoc(7, null, null, { values: { hospital: h } })); b.set(log(owner, pad(7)), logDoc(7));
      b.set(pub(owner), pubDoc(7, { values: { hospital: h } })); b.set(asset(owner, id2), imgDoc(b2)); b.delete(draft(owner));
      await assertSucceeds(b.commit());
    });
    /* ── Pulse alerts (Dec 9): the owner's own rules ── */
    const alerts = (db, id) => doc(db, 'pvx_config', 'shoreline', 'owner', id || 'alerts');
    const rule = { id: 'r1', kind: 'vital', key: 'map', op: 'below', value: 60, mins: 5, on: true };
    const alertDoc = (uid, extra) => Object.assign({ rules: [rule], training: false, updated_at: serverTimestamp(), updated_by_uid: uid || 'owner-a' }, extra || {});
    await check('alerts: the owner saves and reads his own, on any sign-in age (a preference, not a publish)', async () => {
      await assertSucceeds(setDoc(alerts(owner), alertDoc()));
      await assertSucceeds(setDoc(alerts(ownerStale), alertDoc(null, { training: true })));
      await assertSucceeds(getDoc(alerts(owner)));
    });
    await check('alerts: nobody else reads or writes them: admin, management, doctor, reviewer, an inactive owner, another hospital\'s owner, unlisted, signed out', async () => {
      for (const db of [admin, mgmt, dr, rev, ownerOff, ownerOther, unlisted, anon]) {
        await assertFails(getDoc(alerts(db)));
        await assertFails(setDoc(alerts(db), alertDoc('owner-a')));
      }
    });
    await check('alerts: one document only, its fields only, at most 20 rules, stamped truthfully; never deleted', async () => {
      await assertFails(setDoc(alerts(owner, 'other'), alertDoc()));
      await assertFails(setDoc(alerts(owner), alertDoc(null, { extra: 1 })));
      await assertFails(setDoc(alerts(owner), alertDoc(null, { rules: 'map < 60' })));
      await assertFails(setDoc(alerts(owner), alertDoc(null, { rules: Array.from({ length: 21 }, (_, i) => Object.assign({}, rule, { id: 'r' + i })) })));
      await assertSucceeds(setDoc(alerts(owner), alertDoc(null, { rules: Array.from({ length: 20 }, (_, i) => Object.assign({}, rule, { id: 'r' + i })) })));
      await assertFails(setDoc(alerts(owner), alertDoc(null, { training: 'yes' })));
      await assertFails(setDoc(alerts(owner), alertDoc('someone-else')));
      await assertFails(setDoc(alerts(owner), alertDoc(null, { updated_at: new Date(0) })));
      await assertFails(deleteDoc(alerts(owner)));
      await assertFails(getDocs(collection(owner, 'pvx_config', 'shoreline', 'owner')));   /* read by its address, never listed */
    });
    /* ── live revenue (cc9, Dec 9): Treatment Sheets keeps today's priced charges of each open sheet; the owner adds them up ── */
    const lv = (db, id) => doc(db, 'charge_live', id || 's1');
    const lvDoc = (uid, extra) => Object.assign({ tenant_id: 'shoreline', sheet_id: 's1', dk: '20261209', status: 'open', today: 412.5, entered: 120, lines: 9, unpriced: 1,
      at: serverTimestamp(), by_uid: uid || 'doc-a' }, extra || {});
    await check('live revenue: care staff keep today\'s figures for a sheet that exists; the owner reads and lists them; closing marks it closed', async () => {
      await assertSucceeds(setDoc(lv(dr), lvDoc()));
      await assertSucceeds(setDoc(lv(admin), lvDoc('admin-a', { today: 430 })));
      await assertSucceeds(getDoc(lv(owner)));
      await assertSucceeds(getDocs(query(collection(owner, 'charge_live'), where('tenant_id', '==', 'shoreline'), where('dk', '==', '20261209'))));
      await assertSucceeds(updateDoc(lv(dr), { status: 'closed', at: serverTimestamp(), by_uid: 'doc-a' }));
    });
    await check('live revenue: a reviewer, someone unlisted, another hospital or nobody signed in neither reads nor writes', async () => {
      for (const [db, uid] of [[rev, 'rev-a'], [unlisted, 'nobody'], [ownerOther, 'owner-other'], [anon, 'x']]) {
        await assertFails(getDoc(lv(db)));
        await assertFails(setDoc(lv(db), lvDoc(uid)));
      }
    });
    await check('live revenue: figures only, for its own sheet, of this hospital, that exists, stamped truthfully; never deleted', async () => {
      await assertFails(setDoc(lv(dr), lvDoc(null, { patient: 'Biscuit' })));
      await assertFails(setDoc(lv(dr, 's2'), lvDoc(null, { sheet_id: 's2' })));           /* no such sheet */
      await assertFails(setDoc(lv(dr, 's1'), lvDoc(null, { sheet_id: 's9' })));
      await assertFails(setDoc(lv(dr, 's-other'), lvDoc(null, { sheet_id: 's-other' })));
      await assertFails(setDoc(lv(dr), lvDoc(null, { tenant_id: 'another-hospital' })));
      await assertFails(setDoc(lv(dr), lvDoc(null, { today: '412' })));
      await assertFails(setDoc(lv(dr), lvDoc(null, { status: 'paid' })));
      await assertFails(setDoc(lv(dr), lvDoc(null, { dk: 'today' })));
      await assertFails(setDoc(lv(dr), lvDoc('owner-a')));
      await assertFails(setDoc(lv(dr), lvDoc(null, { at: new Date(0) })));
      await assertFails(deleteDoc(lv(dr)));
    });
    /* ── Money (cc11, Dec 9): the owner's monthly charges target ── */
    const mon = (db) => doc(db, 'pvx_config', 'shoreline', 'owner', 'money');
    const monDoc = (uid, extra) => Object.assign({ targets: { '2026-11': 260000, '2026-12': 275000 }, updated_at: serverTimestamp(), updated_by_uid: uid || 'owner-a' }, extra || {});
    await check('money: the owner saves and reads his own target, on any sign-in age', async () => {
      await assertSucceeds(setDoc(mon(owner), monDoc()));
      await assertSucceeds(setDoc(mon(ownerStale), monDoc(null, { targets: { '2026-12': 280000 } })));
      await assertSucceeds(getDoc(mon(owner)));
    });
    await check('money: nobody else reads or writes it: admin, management, doctor, reviewer, an inactive owner, another hospital\'s owner, unlisted, signed out', async () => {
      for (const db of [admin, mgmt, dr, rev, ownerOff, ownerOther, unlisted, anon]) {
        await assertFails(getDoc(mon(db)));
        await assertFails(setDoc(mon(db), monDoc('owner-a')));
      }
    });
    await check('money: its fields only, targets a map of at most 36 months, stamped truthfully; never deleted', async () => {
      await assertFails(setDoc(mon(owner), monDoc(null, { extra: 1 })));
      await assertFails(setDoc(mon(owner), monDoc(null, { targets: 275000 })));
      const many = {}; for (let i = 0; i < 37; i++) many['m' + i] = 1;
      await assertFails(setDoc(mon(owner), monDoc(null, { targets: many })));
      delete many.m36; await assertSucceeds(setDoc(mon(owner), monDoc(null, { targets: many })));
      await assertFails(setDoc(mon(owner), monDoc('someone-else')));
      await assertFails(setDoc(mon(owner), monDoc(null, { updated_at: new Date(0) })));
      await assertFails(setDoc(alerts(owner), monDoc()));      /* the alerts document keeps its own shape */
      await assertFails(deleteDoc(mon(owner)));
    });
    /* ── Insights (cc15, Dec 10): his notes on the charts, the scorecards switch, the beds he counts ── */
    const ins = (db) => doc(db, 'pvx_config', 'shoreline', 'owner', 'insights');
    const insDoc = (uid, extra) => Object.assign({ notes: [{ id: 'n1', date: '2026-12-01', text: 'Exam fee raised' }], scorecards: false, beds: 24, updated_at: serverTimestamp(), updated_by_uid: uid || 'owner-a' }, extra || {});
    await check('insights: the owner saves and reads his notes, the scorecards switch and the beds, on any sign-in age', async () => {
      await assertSucceeds(setDoc(ins(owner), insDoc()));
      await assertSucceeds(setDoc(ins(ownerStale), insDoc(null, { scorecards: true, beds: 0, notes: [] })));
      await assertSucceeds(getDoc(ins(owner)));
    });
    await check('insights: nobody else reads or writes it: admin, management, doctor, reviewer, an inactive owner, another hospital\'s owner, unlisted, signed out', async () => {
      for (const db of [admin, mgmt, dr, rev, ownerOff, ownerOther, unlisted, anon]) {
        await assertFails(getDoc(ins(db)));
        await assertFails(setDoc(ins(db), insDoc('owner-a')));
      }
    });
    await check('insights: its fields only, at most 200 notes, a true switch, beds a whole number from 0 to 500, stamped truthfully; never deleted', async () => {
      await assertFails(setDoc(ins(owner), insDoc(null, { extra: 1 })));
      await assertFails(setDoc(ins(owner), insDoc(null, { notes: 'x' })));
      const many = []; for (let i = 0; i < 201; i++) many.push({ id: 'n' + i, date: '2026-12-01', text: 'x' });
      await assertFails(setDoc(ins(owner), insDoc(null, { notes: many })));
      many.pop(); await assertSucceeds(setDoc(ins(owner), insDoc(null, { notes: many })));
      await assertFails(setDoc(ins(owner), insDoc(null, { scorecards: 'yes' })));
      await assertFails(setDoc(ins(owner), insDoc(null, { beds: -1 })));
      await assertFails(setDoc(ins(owner), insDoc(null, { beds: 501 })));
      await assertFails(setDoc(ins(owner), insDoc(null, { beds: 12.5 })));
      await assertFails(setDoc(ins(owner), insDoc('someone-else')));
      await assertFails(setDoc(ins(owner), insDoc(null, { updated_at: new Date(0) })));
      await assertFails(setDoc(mon(owner), insDoc()));      /* the money document keeps its own shape */
      await assertFails(deleteDoc(ins(owner)));
    });
    process.stdout.write('Passed ' + passed + ' Command Center authorization tests.\n');
  } finally {
    await env.cleanup();
  }
}
main().catch(err => {
  console.error('Command Center rules regression failure:', err);
  process.exitCode = 1;
});
