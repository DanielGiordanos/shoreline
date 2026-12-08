'use strict';
/*
 * cc3 (Dec 8 2026): Command Center, people and roles. Emulator only (demo-pravix-security); synthetic users.
 *
 * What these prove:
 *   - the owner, and nobody else, lists the hospital's staff records and reads who each account is;
 *   - the owner changes a record only with a recent sign-in and only in the same write as its people-log entry; never
 *     their own record, never an owner's, never to make an owner, never the Kura or review-manager flags;
 *   - a suspended record, and a record past its end time, open nothing;
 *   - "access" on a record closes patient care or the program to its person, and decides who may admit; a record
 *     without it is as open as every record was before;
 *   - each person writes only their own "who" record, with the address they signed in with.
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, collection, query, where, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp } = require('firebase/firestore');

const OWNER = 'synthetic-owner@pravix.app';
const now = () => Math.floor(Date.now() / 1000);
const ID = (n) => ('PeopleLogEntry' + String(n).padStart(6, '0')).slice(0, 20);      /* 20 letters and digits, like an automatic id */

async function main() {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'Only run with FIRESTORE_EMULATOR_HOST set by Firebase Emulator Suite');
  const rules = fs.readFileSync(path.resolve(__dirname, '../firestore.rules'), 'utf8');
  const env = await initializeTestEnvironment({ projectId: 'demo-pravix-security', firestore: { rules } });
  let passed = 0, n = 0;
  const check = async (name, fn) => { await fn(); passed++; process.stdout.write('PASS ' + name + '\n'); };
  const member = (db, uid) => doc(db, 'staff_members', uid);
  const plog = (db, id) => doc(db, 'pvx_people', 'shoreline', 'log', id);
  const who = (db, uid) => doc(db, 'pvx_people', 'shoreline', 'who', uid);
  const rec = (role, extra) => Object.assign({ active: true, tenant_id: 'shoreline', role, kura_owner: false, review_manager: false }, extra || {});
  /* one change, as the command center writes it: the record and its log entry in one batch */
  const change = (db, uid, data, opt) => {
    const o = opt || {}, id = o.id || ID(++n), b = writeBatch(db);
    if (!o.noRecord) b.set(member(db, uid), Object.assign({}, data, { log_id: o.names || id, changed_at: serverTimestamp(), changed_by_uid: o.stampUid || 'owner-a' }, o.record || {}));
    if (!o.noLog) b.set(plog(db, id), Object.assign({ at: serverTimestamp(), by: o.by || OWNER, by_uid: o.byUid || 'owner-a', uid: o.logUid || uid, kind: o.kind || 'role' }, o.log || {}));
    return b.commit();
  };
  try {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(member(db, 'owner-a'), rec('owner', { kura_owner: true, review_manager: true }));
      await setDoc(member(db, 'owner-b'), rec('owner'));
      await setDoc(member(db, 'admin-a'), rec('admin'));
      await setDoc(member(db, 'doc-a'), rec('doctor'));
      await setDoc(member(db, 'doc-b'), rec('doctor'));
      await setDoc(member(db, 'tech-a'), rec('technician'));
      await setDoc(member(db, 'rev-a'), rec('reviewer'));
      await setDoc(member(db, 'mgr-a'), rec('management', { review_manager: true }));
      await setDoc(member(db, 'old-a'), { active: true, tenant_id: 'shoreline', role: 'staff' });                 /* as typed in the console: no flags */
      await setDoc(member(db, 'other-a'), { active: true, tenant_id: 'another-hospital', role: 'doctor' });
      await setDoc(doc(db, 'visits', 'v1'), { tenant_id: 'shoreline', status: 'Waiting', patient_name: 'Synthetic Milo' });
      await setDoc(doc(db, 'visits', 'v2'), { tenant_id: 'shoreline', status: 'Admitted', patient_name: 'Synthetic Luna' });
      await setDoc(doc(db, 'sheets', 's1'), { tenant_id: 'shoreline' });
      await setDoc(doc(db, 'rounds_queue', 'r1'), { tenant_id: 'shoreline' });
      await setDoc(doc(db, 'curriculum', 'grid'), { x: 1 });
      await setDoc(doc(db, 'sgvp_profiles', 'p1'), { x: 1 });
      await setDoc(doc(db, 'tenants', 'shoreline', 'directory', 'roster'), { x: 1 });
      await setDoc(doc(db, 'yakuri', 'library'), { x: 1 });
      await setDoc(doc(db, 'sgvp_review_rounds', 'r1'), { status: 'open' });
    });
    const as = (uid, email, authAgeSec) => env.authenticatedContext(uid, { email, email_verified: true, auth_time: now() - (authAgeSec || 0) }).firestore();
    const owner = as('owner-a', OWNER, 60), ownerStale = as('owner-a', OWNER, 16 * 60);
    const admin = as('admin-a', 'synthetic-admin@vca.com', 60), dr = as('doc-a', 'synthetic-doctor@vca.com', 60), drB = as('doc-b', 'synthetic-doctor-b@vca.com', 60);
    const tech = as('tech-a', 'synthetic-tech@vca.com', 60), rev = as('rev-a', 'synthetic-reviewer@vca.com', 60), old = as('old-a', 'synthetic-staff@vca.com', 60);
    const unlisted = as('nobody', 'someone@gmail.com', 60), anon = env.unauthenticatedContext().firestore();
    const hospital = (db) => query(collection(db, 'staff_members'), where('tenant_id', '==', 'shoreline'));

    /* ── reading ── */
    await check('the owner lists the hospital\'s staff records and reads any one of them', async () => {
      const got = await assertSucceeds(getDocs(hospital(owner)));
      assert.equal(got.size, 9);
      await assertSucceeds(getDoc(member(owner, 'tech-a')));
      await assertSucceeds(getDocs(hospital(ownerStale)));                 /* reading needs no recent sign-in */
    });
    await check('the owner cannot list every hospital\'s records at once, or read another hospital\'s', async () => {
      await assertFails(getDocs(collection(owner, 'staff_members')));
      await assertFails(getDoc(member(owner, 'other-a')));
    });
    await check('nobody else lists the records or reads someone else\'s: admin, doctor, reviewer, unlisted, signed out', async () => {
      for (const db of [admin, dr, rev, unlisted, anon]) { await assertFails(getDocs(hospital(db))); await assertFails(getDoc(member(db, 'tech-a'))); }
      await assertSucceeds(getDoc(member(dr, 'doc-a')));                   /* their own, as before */
    });

    /* ── changing a record ── */
    await check('the owner changes a role, with its log entry', () => assertSucceeds(change(owner, 'doc-b', rec('technician'))));
    await check('a record cannot be changed without its log entry, nor a log entry written without its change', async () => {
      await assertFails(change(owner, 'doc-b', rec('doctor'), { noLog: true }));
      await assertFails(change(owner, 'doc-b', rec('doctor'), { noRecord: true }));
      await assertFails(updateDoc(member(owner, 'doc-b'), { role: 'doctor' }));
    });
    await check('the record must name its own log entry, and the entry must name that record', async () => {
      await assertFails(change(owner, 'doc-b', rec('doctor'), { names: ID(999999) }));
      await assertFails(change(owner, 'doc-b', rec('doctor'), { logUid: 'tech-a' }));
      await assertFails(change(owner, 'doc-b', rec('doctor'), { id: 'short', names: 'short' }));
    });
    await check('not on a sign-in older than 15 minutes', () => assertFails(change(ownerStale, 'doc-b', rec('doctor'))));
    await check('nobody but the owner changes a record: admin, management, doctor, the person themself, signed out', async () => {
      for (const [db, uid, em] of [[admin, 'admin-a', 'synthetic-admin@vca.com'], [dr, 'doc-a', 'synthetic-doctor@vca.com'], [drB, 'doc-b', 'synthetic-doctor-b@vca.com']])
        await assertFails(change(db, 'doc-b', rec('admin'), { stampUid: uid, byUid: uid, by: em }));
      await assertFails(change(anon, 'doc-b', rec('admin')));
    });
    await check('the owner cannot change their own record, or another owner\'s', async () => {
      await assertFails(change(owner, 'owner-a', rec('admin', { kura_owner: true, review_manager: true })));
      await assertFails(change(owner, 'owner-b', rec('staff')));
      await assertFails(change(owner, 'owner-b', rec('owner', { active: false })));
    });
    await check('nobody can be made an owner, or given a role Pravix doesn\'t have', async () => {
      await assertFails(change(owner, 'doc-b', rec('owner')));
      await assertFails(change(owner, 'doc-b', rec('superuser')));
    });
    await check('the Kura and review-manager flags cannot be given or taken here', async () => {
      await assertFails(change(owner, 'doc-b', rec('doctor', { kura_owner: true })));
      await assertFails(change(owner, 'doc-b', rec('doctor', { review_manager: true })));
      await assertFails(change(owner, 'mgr-a', rec('management', { review_manager: false })));
      await assertSucceeds(change(owner, 'mgr-a', rec('management', { review_manager: true, active: false }), { kind: 'suspend' }));
      await assertSucceeds(change(owner, 'mgr-a', rec('management', { review_manager: true }), { kind: 'reactivate' }));
    });
    await check('a record has a fixed shape: this hospital, truthful stamps, nothing extra', async () => {
      await assertFails(change(owner, 'doc-b', rec('doctor', { tenant_id: 'another-hospital' })));
      await assertFails(change(owner, 'doc-b', rec('doctor', { notes: 'x' })));
      await assertFails(change(owner, 'doc-b', rec('doctor'), { stampUid: 'someone-else' }));
      await assertFails(change(owner, 'doc-b', rec('doctor'), { record: { changed_at: new Date('2020-01-01') } }));
      await assertFails(change(owner, 'doc-b', rec('doctor', { active: 'yes' })));
    });
    await check('access is exactly three yes-or-no answers; an end time is a time', async () => {
      await assertFails(change(owner, 'doc-b', rec('doctor', { access: { care: true, admit: true } })));
      await assertFails(change(owner, 'doc-b', rec('doctor', { access: { care: true, admit: true, program: true, owner: true } })));
      await assertFails(change(owner, 'doc-b', rec('doctor', { access: { care: 'yes', admit: true, program: true } })));
      await assertFails(change(owner, 'doc-b', rec('doctor', { access: 'all' })));
      await assertFails(change(owner, 'doc-b', rec('doctor', { until: 'tomorrow' })));
    });
    await check('a log entry says who and when, truthfully, and what kind of change', async () => {
      await assertFails(change(owner, 'doc-b', rec('doctor'), { byUid: 'someone-else' }));
      await assertFails(change(owner, 'doc-b', rec('doctor'), { by: 'someone@else.com' }));
      await assertFails(change(owner, 'doc-b', rec('doctor'), { log: { at: new Date('2020-01-01') } }));
      await assertFails(change(owner, 'doc-b', rec('doctor'), { kind: 'delete-everyone' }));
      await assertFails(change(owner, 'doc-b', rec('doctor'), { log: { secret: 'x' } }));
    });
    await check('a record typed in the console without the two flags can be changed (they stay off)', () =>
      assertSucceeds(change(owner, 'old-a', rec('staff', { access: { care: true, admit: false, program: true } }), { kind: 'access' })));
    await check('the owner adds a record for an account that has none; never with a flag on, never as owner', async () => {
      await assertFails(change(owner, 'new-a', rec('doctor', { kura_owner: true }), { kind: 'add' }));
      await assertFails(change(owner, 'new-a', rec('owner'), { kind: 'add' }));
      await assertSucceeds(change(owner, 'new-a', rec('doctor'), { kind: 'add' }));
      await assertSucceeds(getDoc(doc(as('new-a', 'synthetic-new@vca.com', 60), 'visits', 'v1')));
    });
    await check('the two documents exactly as the Command Center writes them (command/app.js, savePeople) are accepted, eight people in one write', async () => {
      const b = writeBatch(owner), until = Timestamp.fromMillis(Date.now() + 86400e3);
      for (let i = 0; i < 8; i++) {
        const uid = 'bulk-' + i, ref = doc(collection(owner, 'pvx_people', 'shoreline', 'log'));       /* an automatic id, as the page takes one */
        const access = { care: true, admit: i % 2 === 0, program: false };
        b.set(member(owner, uid), { active: true, tenant_id: 'shoreline', role: 'technician', kura_owner: false, review_manager: false,
          log_id: ref.id, changed_at: serverTimestamp(), changed_by_uid: 'owner-a', access, until });
        b.set(ref, { at: serverTimestamp(), by: OWNER, by_uid: 'owner-a', uid, who: 'Synthetic Person ' + i, kind: 'add',
          after: { role: 'technician', active: true, access, until: until.toDate().toISOString() } });
      }
      await assertSucceeds(b.commit());
      const b2 = writeBatch(owner), ref = doc(collection(owner, 'pvx_people', 'shoreline', 'log'));
      b2.set(member(owner, 'bulk-0'), { active: false, tenant_id: 'shoreline', role: 'staff', kura_owner: false, review_manager: false, log_id: ref.id, changed_at: serverTimestamp(), changed_by_uid: 'owner-a' });
      b2.set(ref, { at: serverTimestamp(), by: OWNER, by_uid: 'owner-a', uid: 'bulk-0', who: 'Synthetic Person 0', kind: 'role',
        before: { role: 'technician', active: true, access: { care: true, admit: true, program: false }, until: until.toDate().toISOString() }, after: { role: 'staff', active: false, access: null, until: null } });
      await assertSucceeds(b2.commit());
    });
    await check('a record is never deleted, and the people log is never changed or deleted, by the owner either', async () => {
      await assertFails(deleteDoc(member(owner, 'doc-b')));
      await assertFails(updateDoc(plog(owner, ID(1)), { kind: 'add' }));
      await assertFails(deleteDoc(plog(owner, ID(1))));
    });
    await check('the owner reads the people log; nobody else does', async () => {
      await assertSucceeds(getDocs(collection(owner, 'pvx_people', 'shoreline', 'log')));
      for (const db of [admin, dr, rev, anon]) { await assertFails(getDocs(collection(db, 'pvx_people', 'shoreline', 'log'))); await assertFails(getDoc(plog(db, ID(1)))); }
    });

    /* ── suspended, and past an end time ── */
    await check('a suspended record opens nothing, at once; reactivated, it opens what it did', async () => {
      await assertSucceeds(getDoc(doc(tech, 'visits', 'v1')));
      await assertSucceeds(change(owner, 'tech-a', rec('technician', { active: false }), { kind: 'suspend' }));
      await assertFails(getDoc(doc(tech, 'visits', 'v1'))); await assertFails(getDoc(doc(tech, 'curriculum', 'grid'))); await assertFails(getDoc(member(tech, 'tech-a')));
      await assertSucceeds(change(owner, 'tech-a', rec('technician'), { kind: 'reactivate' }));
      await assertSucceeds(getDoc(doc(tech, 'visits', 'v1')));
    });
    await check('a record with an end time opens what it did until then, and nothing after', async () => {
      await assertSucceeds(change(owner, 'tech-a', rec('technician', { until: Timestamp.fromMillis(Date.now() + 3600e3) }), { kind: 'until' }));
      await assertSucceeds(getDoc(doc(tech, 'visits', 'v1')));
      await assertSucceeds(change(owner, 'tech-a', rec('technician', { until: Timestamp.fromMillis(Date.now() - 60e3) }), { kind: 'until' }));
      await assertFails(getDoc(doc(tech, 'visits', 'v1'))); await assertFails(getDoc(doc(tech, 'curriculum', 'grid')));
      await assertSucceeds(change(owner, 'tech-a', rec('technician'), { kind: 'until' }));          /* the end time taken off */
      await assertSucceeds(getDoc(doc(tech, 'visits', 'v1')));
    });
    await check('a reviewer past an end time no longer opens Intern reviews', async () => {
      await assertSucceeds(getDoc(doc(rev, 'sgvp_review_rounds', 'r1')));
      await assertSucceeds(change(owner, 'rev-a', rec('reviewer', { until: Timestamp.fromMillis(Date.now() - 60e3) }), { kind: 'until' }));
      await assertFails(getDoc(doc(rev, 'sgvp_review_rounds', 'r1')));
      await assertSucceeds(change(owner, 'rev-a', rec('reviewer'), { kind: 'until' }));
    });

    /* ── access: patient care, the program, admitting ── */
    await check('a record without access is as open as before: patient care, the program, admitting', async () => {
      await assertSucceeds(getDoc(doc(dr, 'visits', 'v1'))); await assertSucceeds(getDoc(doc(dr, 'curriculum', 'grid')));
      await assertSucceeds(updateDoc(doc(dr, 'visits', 'v1'), { status: 'Admitted' }));
      await assertSucceeds(updateDoc(doc(dr, 'visits', 'v1'), { status: 'Waiting' }));
    });
    await check('patient care closed: no visits, sheets or rounds queue; the program, the Directory, Yakuri and their own record still open', async () => {
      await assertSucceeds(change(owner, 'tech-a', rec('technician', { access: { care: false, admit: false, program: true } }), { kind: 'access' }));
      for (const p of [['visits', 'v1'], ['sheets', 's1'], ['rounds_queue', 'r1']]) await assertFails(getDoc(doc(tech, ...p)));
      await assertFails(updateDoc(doc(tech, 'visits', 'v1'), { patient_name: 'Changed' }));
      await assertFails(setDoc(doc(tech, 'visits', 'v9'), { tenant_id: 'shoreline', status: 'Waiting' }));
      for (const p of [['curriculum', 'grid'], ['sgvp_profiles', 'p1'], ['tenants', 'shoreline', 'directory', 'roster'], ['yakuri', 'library'], ['staff_members', 'tech-a']]) await assertSucceeds(getDoc(doc(tech, ...p)));
    });
    await check('the program closed: no curriculum or intern profiles; patient care still open', async () => {
      await assertSucceeds(change(owner, 'tech-a', rec('technician', { access: { care: true, admit: false, program: false } }), { kind: 'access' }));
      await assertFails(getDoc(doc(tech, 'curriculum', 'grid'))); await assertFails(getDoc(doc(tech, 'sgvp_profiles', 'p1')));
      await assertSucceeds(getDoc(doc(tech, 'visits', 'v1'))); await assertSucceeds(getDoc(doc(tech, 'sheets', 's1')));
    });
    await check('a record that may not admit changes a visit but cannot make it Admitted, by an edit or as a new visit', async () => {
      await assertSucceeds(updateDoc(doc(tech, 'visits', 'v1'), { patient_name: 'Synthetic Milo B' }));
      await assertFails(updateDoc(doc(tech, 'visits', 'v1'), { status: 'Admitted' }));
      await assertFails(setDoc(doc(tech, 'visits', 'v8'), { tenant_id: 'shoreline', status: 'Admitted' }));
      await assertSucceeds(setDoc(doc(tech, 'visits', 'v8'), { tenant_id: 'shoreline', status: 'Waiting' }));
    });
    await check('…but it still edits a patient someone else admitted', () =>
      assertSucceeds(updateDoc(doc(tech, 'visits', 'v2'), { patient_name: 'Synthetic Luna B' })));
    await check('a record that may admit, admits; the owner always may', async () => {
      await assertSucceeds(change(owner, 'tech-a', rec('technician', { access: { care: true, admit: true, program: true } }), { kind: 'access' }));
      await assertSucceeds(updateDoc(doc(tech, 'visits', 'v1'), { status: 'Admitted' }));
      await assertSucceeds(updateDoc(doc(owner, 'visits', 'v8'), { status: 'Admitted' }));
    });

    /* ── who each account is ── */
    const me = (uid, email, extra) => Object.assign({ uid, email, name: 'Synthetic Person', seen_at: serverTimestamp() }, extra || {});
    await check('a staff member and a reviewer each write who they are, with the address they signed in with', async () => {
      await assertSucceeds(setDoc(who(dr, 'doc-a'), me('doc-a', 'synthetic-doctor@vca.com')));
      await assertSucceeds(setDoc(who(dr, 'doc-a'), me('doc-a', 'synthetic-doctor@vca.com', { name: 'Dr. Synthetic' })));
      await assertSucceeds(setDoc(who(rev, 'rev-a'), me('rev-a', 'synthetic-reviewer@vca.com')));
    });
    await check('nobody writes it for someone else, with another address, an old date or anything extra', async () => {
      await assertFails(setDoc(who(dr, 'tech-a'), me('tech-a', 'synthetic-doctor@vca.com')));
      await assertFails(setDoc(who(dr, 'doc-a'), me('doc-a', 'someone@else.com')));
      await assertFails(setDoc(who(dr, 'doc-a'), me('doc-a', 'synthetic-doctor@vca.com', { seen_at: new Date('2020-01-01') })));
      await assertFails(setDoc(who(dr, 'doc-a'), me('doc-a', 'synthetic-doctor@vca.com', { role: 'owner' })));
      await assertFails(setDoc(who(dr, 'doc-a'), me('doc-a', 'synthetic-doctor@vca.com', { name: 'x'.repeat(121) })));
      await assertFails(deleteDoc(who(dr, 'doc-a')));
    });
    await check('an account with no staff record, and a signed-out visitor, write nothing', async () => {
      await assertFails(setDoc(who(unlisted, 'nobody'), me('nobody', 'someone@gmail.com')));
      await assertFails(setDoc(who(anon, 'nobody'), me('nobody', '')));
    });
    await check('the owner reads who everyone is; nobody else does, their own included', async () => {
      await assertSucceeds(getDocs(collection(owner, 'pvx_people', 'shoreline', 'who')));
      await assertSucceeds(getDoc(who(owner, 'doc-a')));
      for (const db of [admin, dr, rev, anon]) { await assertFails(getDocs(collection(db, 'pvx_people', 'shoreline', 'who'))); await assertFails(getDoc(who(db, 'doc-a'))); }
    });
    process.stdout.write('Passed ' + passed + ' people and roles authorization tests.\n');
  } finally {
    await env.cleanup();
  }
}
main().catch(err => {
  console.error('People and roles rules regression failure:', err);
  process.exitCode = 1;
});
