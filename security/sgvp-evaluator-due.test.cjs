'use strict';
/*
 * dr1 (Dec 9 2026): a review manager can give one evaluator their own due date on the assignment (YYYY-MM-DD),
 * or remove it. Nothing else about an assignment opens up. Emulator only (demo-pravix-security); synthetic records.
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, updateDoc, deleteField } = require('firebase/firestore');

async function main() {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'Only run with FIRESTORE_EMULATOR_HOST set by Firebase Emulator Suite');
  const rules = fs.readFileSync(path.resolve(__dirname, '../firestore.rules'), 'utf8');
  const env = await initializeTestEnvironment({ projectId: 'demo-pravix-security', firestore: { rules } });
  let passed = 0;
  const check = async (name, fn) => { await fn(); passed++; process.stdout.write('PASS ' + name + '\n'); };
  const RV = 'synthetic-reviewer@vca.com', MGR = 'synthetic-manager@vca.com', DOC = 'synthetic-doctor@vca.com';
  const round = 'r1', intern = 'i1', aid = round + '__' + intern + '__' + RV;
  try {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      const { setDoc } = require('firebase/firestore');
      await setDoc(doc(db, 'staff_members', 'rev-a'), { active: true, tenant_id: 'shoreline', role: 'reviewer' });
      await setDoc(doc(db, 'staff_members', 'mgr-a'), { active: true, tenant_id: 'shoreline', role: 'management', kura_owner: false, review_manager: true });
      await setDoc(doc(db, 'staff_members', 'doc-a'), { active: true, tenant_id: 'shoreline', role: 'doctor' });
      await setDoc(doc(db, 'sgvp_review_rounds', round), { name: 'Mid-year', kind: 'mid', period: 'July', year: 2027, interns: [intern], status: 'open', due: '2026-11-20' });
      await setDoc(doc(db, 'sgvp_review_assign', aid), { round, intern, email: RV, evaluator_name: RV, record_id: 'SGVP-2627-0001-ASM-03' });
    });
    const mgr = env.authenticatedContext('mgr-a', { email: MGR, email_verified: true }).firestore();
    const rv = env.authenticatedContext('rev-a', { email: RV, email_verified: true }).firestore();
    const dc = env.authenticatedContext('doc-a', { email: DOC, email_verified: true }).firestore();
    const A = db => doc(db, 'sgvp_review_assign', aid);
    await check('a review manager sets one evaluator’s due date', () => assertSucceeds(updateDoc(A(mgr), { due: '2026-12-14' })));
    await check('a review manager changes it', () => assertSucceeds(updateDoc(A(mgr), { due: '2026-12-15' })));
    await check('a date that isn’t YYYY-MM-DD is refused', () => assertFails(updateDoc(A(mgr), { due: 'Monday' })));
    await check('a number is refused', () => assertFails(updateDoc(A(mgr), { due: 20261214 })));
    await check('the due date can’t ride along with another field', () => assertFails(updateDoc(A(mgr), { due: '2026-12-14', email: 'x@vca.com' })));
    await check('the printed name can still be changed alone', () => assertSucceeds(updateDoc(A(mgr), { evaluator_name: 'Synthetic Reviewer, DVM' })));
    await check('a review manager removes it (back to the round’s date)', () => assertSucceeds(updateDoc(A(mgr), { due: deleteField() })));
    await check('the evaluator can’t set their own due date', () => assertFails(updateDoc(A(rv), { due: '2027-01-30' })));
    await check('another doctor can’t set it', () => assertFails(updateDoc(A(dc), { due: '2027-01-30' })));
    process.stdout.write(`${passed} passed\n`);
  } finally { await env.cleanup(); }
}
main().catch(e => { console.error(e); process.exit(1); });
