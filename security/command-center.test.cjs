'use strict';
/*
 * cc1 (Dec 8 2026): Command Center foundation. pvx_config/{hospital} is the hospital's live settings, with one
 * change-log entry per version and the owner's staged draft. Emulator only (demo-pravix-security); synthetic users.
 *
 * What these prove:
 *   - staff of the hospital read the live settings; nobody else does, and nobody lists them;
 *   - only the owner publishes, only with a recent sign-in, one version at a time, and never without its log entry;
 *   - a log entry cannot be written without its version, forged, changed or deleted;
 *   - the draft is the owner's alone.
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp } = require('firebase/firestore');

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
  const liveDoc = (seq, uid, email, extra) => Object.assign({
    tenant_id: 'shoreline', seq, log_id: pad(seq), values: { system: { test_note: 'v' + seq } },
    published_at: serverTimestamp(), published_by: email || OWNER, published_by_uid: uid || 'owner-a',
  }, extra || {});
  const logDoc = (seq, uid, email, extra) => Object.assign({
    seq, at: serverTimestamp(), by: email || OWNER, by_uid: uid || 'owner-a', kind: 'publish',
    summary: 'Test note', changes: [{ id: 'system.test_note', after: 'v' + seq }],
  }, extra || {});
  /* one publish, as the command center writes it: the live document and its log entry in one batch */
  const publish = (db, seq, opt) => {
    const o = opt || {}, b = writeBatch(db);
    if (!o.noLive) b.set(live(db), liveDoc(seq, o.uid, o.email, o.live));
    if (!o.noLog) b.set(log(db, o.logId || pad(seq)), logDoc(o.logSeq || seq, o.uid, o.email, o.log));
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
      b.set(live(owner), liveDoc(4)); b.set(log(owner, pad(4)), logDoc(4)); b.delete(draft(owner));
      await assertSucceeds(b.commit());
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
