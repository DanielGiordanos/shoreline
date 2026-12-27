/* PVX-N811 (HIG Searching): one way to match what people type, shared by Search, Inventory and Activity.
   - Accents and case don't matter ("zoe" finds "Zoë").
   - Every word typed has to be there, in any order ("gloves exam" finds "Examination gloves").
   - Codes match without their punctuation or spaces ("k1001" finds K-1001, "0 12345 67890" finds 01234567890).
   - A search that finds nothing can offer the closest names (`suggest`), for a slip such as "guaze" or "suregry".
   Everything runs on this device; nothing is sent anywhere. */
export const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const squash = s => norm(s).replace(/[^a-z0-9]/g, '');
const words = s => norm(s).split(/[^a-z0-9.]+/).filter(Boolean);

/* true when every word of `query` is in one of the fields (or, for a code, in it without punctuation) */
export function holds(query, ...fields) {
  const qs = words(query);
  if (!qs.length) return true;
  const list = fields.flat().filter(f => f !== null && f !== undefined && f !== '');
  const text = norm(list.join(' \u0001 ')), packed = list.map(squash);
  const whole = squash(query);
  if (whole.length >= 3 && packed.some(f => f.includes(whole))) return true;
  return qs.every(w => text.includes(w) || (squash(w) && packed.some(f => f.includes(squash(w)))));
}

/* How well `name` answers `query`: 3 starts with it, 2 a word of it starts with it, 1 it's in the name, 0 it's elsewhere.
   Lists put name matches first, then the rest in their usual order. */
export function rank(query, ...names) {
  const q = norm(query).trim();
  if (!q) return 0;
  let best = 0;
  for (const n of names) {
    const t = norm(n);
    if (!t) continue;
    if (t.startsWith(q)) return 3;
    if (t.split(/[^a-z0-9]+/).some(w => w && w.startsWith(q))) best = Math.max(best, 2);
    else if (t.includes(q) || holds(q, n)) best = Math.max(best, 1);
  }
  return best;
}

/* Damerau (optimal string alignment) distance: a swapped pair of letters counts as one slip */
function osa(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 3) return 9;
  let prev2 = null, prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const row = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      row.push(v);
    }
    prev2 = prev; prev = row;
  }
  return prev[n];
}

/* Up to `n` names close to what was typed: the whole name, or as many of its words as were typed, within one slip for a
   short word and two for a longer one. Numbers and nonsense offer nothing. */
export function suggest(query, names, n = 3) {
  const q = norm(query).trim().replace(/\s+/g, ' ');
  if (q.length < 3 || !/[a-z]/.test(q)) return [];
  const allowed = q.length <= 4 ? 1.25 : q.length <= 8 ? 2.25 : 3.25;
  const qn = q.split(' ').length, found = new Map();
  for (const name of names) {
    if (!name || found.has(name)) continue;
    const t = norm(name).trim().replace(/\s+/g, ' '), ws = t.split(' ');
    const parts = [t];
    for (let i = 0; i + qn <= ws.length; i++) parts.push(ws.slice(i, i + qn).join(' '));
    let best = Infinity;
    for (const p of parts) {
      best = Math.min(best, osa(q, p));
      if (p.length > q.length) best = Math.min(best, osa(q, p.slice(0, q.length)) + 0.25);   // still typing
    }
    if (best <= allowed) found.set(name, best);
  }
  return [...found].sort((a, b) => a[1] - b[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n).map(x => x[0]);
}
