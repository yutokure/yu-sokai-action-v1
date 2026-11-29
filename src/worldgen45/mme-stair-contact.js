// MEX-11.8 stair contact: one Host stair contact as a single exception-safe
// transition. Order (CONTRACT-DELTA D-12): (1) run/transaction state, (2) plan
// the Floor transition with no side effect, (3) verify Stairs and Objective,
// (4) open the one transaction, (5) record/charge the contact, (6) start. Any throw after a side effect rolls that
// side effect back, aborts the transaction and returns a rejection; the Floor,
// Map, Checkpoint and receipts are never advanced by a failed contact.
import { planStairTransition } from './mme-floor-lifecycle.js';

export const STAIR_CONTACT_SCHEMA = 'mme-stair-contact-v1';

const rejection = (error, fallbackCode, traceRestored = null, chargeRestored = null, transactionClosed = null) => ({
  ok: false, code: error?.code || fallbackCode, message: String(error?.message || error).slice(0, 300), traceRestored,
  ...(chargeRestored === null ? {} : { chargeRestored }),
  ...(transactionClosed === null ? {} : { transactionClosed })
});
// Undo one recorded advance. A false result means the trace could not be
// restored; the rejection says so instead of hiding it.
const undo = objective => objective.rollbackAdvance() !== false;

function settleFailure({ error, fallbackCode, objective, advanceAttempted, chargeToken, transactions, tx }) {
  let chargeRestored = null;
  if (chargeToken !== null) {
    chargeRestored = false;
    try {
      if (typeof objective?.rollbackCharge === 'function') chargeRestored = objective.rollbackCharge(chargeToken) !== false;
    } catch { /* keep the failure visible and continue restoring independent state */ }
  }

  let traceRestored = null;
  if (advanceAttempted) {
    traceRestored = false;
    try { traceRestored = undo(objective); } catch { /* transaction settlement must still run */ }
  }

  let transactionClosed = true;
  if (tx) {
    transactionClosed = false;
    try { transactions.abort(tx, error?.code || fallbackCode); } catch { /* report settlement state below */ }
    transactionClosed = tx.state !== 'OPEN' && transactions.active !== tx;
  }
  return rejection(error, fallbackCode, traceRestored, chargeRestored, transactionClosed);
}

// `objective` is null for a World without an objective. Otherwise it supplies
// verify() (throws on invalid Stairs or Objective state), recordAdvance(),
// rollbackAdvance() (undoes recordAdvance) and charge() (throws on the bound).
export function runStairContact({ lifecycle = null, floor, mapToken = null, transactions = null, cleared = false, oneFloorVisit = false, objective = null, start }) {
  if (cleared) return { ok: false, code: 'IGNORED', reason: 'run-already-cleared' };
  if (lifecycle && transactions?.active) return { ok: false, code: 'IGNORED', reason: 'transition-in-flight' };

  let plan = null;
  if (lifecycle) {
    try {
      plan = planStairTransition(lifecycle, floor);
      if (oneFloorVisit) plan = { ...plan, kind: 'VISIT_COMPLETE', toFloor: null };
    }
    catch (error) { return rejection(error, 'E_TERMINAL_FLOOR4'); }
  }

  if (objective) {
    try { objective.verify(); }
    catch (error) { return rejection(error, 'E_STAIRS_CONTACT'); }
  }

  // Open the transaction before recording or charging anything. This makes
  // open() failures side-effect-free; the catch also settles a coordinator
  // that opened its transaction before throwing.
  let tx = null;
  if (lifecycle) {
    const activeBefore = transactions?.active ?? null;
    try {
      tx = transactions.open({ kind: plan.kind, fromFloor: plan.fromFloor, toFloor: plan.toFloor, mapToken });
    } catch (error) {
      const partial = transactions?.active;
      if (partial && partial !== activeBefore && partial.state === 'OPEN'
        && partial.kind === plan.kind && partial.fromFloor === plan.fromFloor
        && partial.toFloor === plan.toFloor && partial.mapToken === mapToken) tx = partial;
      return settleFailure({ error, fallbackCode: 'E_STAIRS_CONTACT', objective, advanceAttempted: false, chargeToken: null, transactions, tx });
    }
    if (!tx) return { ok: false, code: 'IGNORED', reason: 'transition-in-flight' };
  }

  let advanceAttempted = false;
  let chargeToken = null;
  try {
    if (objective) {
      advanceAttempted = true;
      objective.recordAdvance();
      chargeToken = objective.charge?.() ?? null;
    }
    start(tx);
  } catch (error) {
    return settleFailure({ error, fallbackCode: 'E_STAIRS_CONTACT', objective, advanceAttempted, chargeToken, transactions, tx });
  }
  return { ok: true, tx, plan, schemaVersion: STAIR_CONTACT_SCHEMA };
}
