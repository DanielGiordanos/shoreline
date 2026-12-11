/* What Kura tells the owner's Command Center (Pulse) about stock running low (Dec 11 2026, cc19).
   Kura's numbers come from its own engine, which only Kura runs; so Kura saves this small summary to
   kura/{SPACE}/meta/pulse whenever what is low changes, and Pulse reads that one document.
   Stock only: item, place, quantities. Nothing about patients or who did what. */

const MAX = 40;
const num = v => (v === null || v === undefined || v === '' || !isFinite(Number(v))) ? null : Number(v);

/* rows: Kura's low-stock list (app.js lowStockList): {item, location, unit, available, minimum, reorder_point, target, out, critical} */
export function pulseSummary(rows) {
  const low = (Array.isArray(rows) ? rows : []).filter(r => r && r.item).map(r => ({
    item: String(r.item).slice(0, 120), location: String(r.location || '').slice(0, 80), unit: String(r.unit || '').slice(0, 30),
    available: num(r.available) ?? 0, reorder_point: num(r.reorder_point), minimum: num(r.minimum), out: !!r.out, critical: !!r.critical
  }));
  low.sort((a, b) => (b.out - a.out) || (b.critical - a.critical) || a.item.localeCompare(b.item));
  return { v: 1, low: low.slice(0, MAX), count: low.length, out: low.filter(r => r.out).length, critical: low.filter(r => r.critical).length };
}

/* the same summary twice is not saved twice */
export function pulseSig(summary) { return JSON.stringify(summary); }
