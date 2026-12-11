/* Pravix Command Center · Money, the arithmetic (cc11, Dec 9 2026).
   Daniel: "Charges left off the invoice […] Show the dollars not entered each week, by service and by doctor, and the codes
   most often forgotten." "Discounts and waivers […] Show the total, who waives most, and for which codes, so you can see whether
   discounting is policy or habit." "Month-end forecast. Project this month's charges and relief spending to the last day from
   the pace so far, against the budget and last month."
   Records in, figures out; nothing here touches the page or the database (command/money.js does both).

   Where each figure comes from: closed treatment sheets and the charge check Treatment Sheets saves when one closes
   (charge_check: total, entered, open lines, waived lines, care levels billed lower), the line-by-line record of each waiver on
   the sheet (charges_waived: who pressed it, and why), and the published doctor schedule priced with its own rates (the same
   arithmetic as Insights, command/insights-core.js). Management figures, not accounting figures. */
(function (root) {
  'use strict';
  var I = root.ccInsightsCore;
  var DAY = 86400000, MIN_DAYS = 3;      /* a forecast needs three finished days of the month */
  /* why a line wasn't charged, as Treatment Sheets offers it. One is a discount; the other three are corrections */
  var DISCOUNT = 'Doctor waived';
  var CORRECTIONS = ['Included in another charge', 'Entered under another code', 'Charted in error'];
  /* the services, as Treatment Sheets names them (flSvc in treatment/store.js) */
  var SVC = ['Emergency & Critical Care', 'Internal Medicine', 'Neurology', 'Oncology', 'Surgery'];

  function num(x) { var n = typeof x === 'number' ? x : parseFloat(x); return isFinite(n) ? n : 0; }
  function cents(n) { return Math.round(n * 100) / 100; }
  function words(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function keyOf(s) { return words(s).toLowerCase().replace(/^dr\.?\s+/, ''); }
  function isMap(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function list(x) { return Array.isArray(x) ? x.filter(isMap) : []; }
  function service(p) {
    var t = words(p && (p.service || p.department));
    return !t || /^(er|ecc|ed)$|emerg|critical/i.test(t) ? SVC[0] : /^im$|internal/i.test(t) ? SVC[1] : /^neuro/i.test(t) ? SVC[2] : /^onc/i.test(t) ? SVC[3] : /^sx$|^surg/i.test(t) ? SVC[4] : t;
  }
  function doctor(p) { var d = words(p && p.doctor); return d && d !== '—' ? d : ''; }
  function add(map, key, name, fields) {
    if (!key) return null;
    var r = map[key] || (map[key] = { name: name || key, n: 0 });
    Object.keys(fields).forEach(function (f) { r[f] = (r[f] || 0) + fields[f]; });
    return r;
  }
  function round(map, fields) { Object.keys(map).forEach(function (k) { fields.forEach(function (f) { if (map[k][f] != null) map[k][f] = cents(map[k][f]); }); }); return map; }
  /* doctors named the way Insights names them: Dr. and the last name, the whole name where two share one */
  function doctors(map) {
    var named = {}; Object.keys(map).forEach(function (k) { if (k !== '~') named[k] = map[k]; });
    if (I && I.doctorNames) I.doctorNames(named);
    if (map['~']) map['~'].name = 'Not recorded';
    return map;
  }

  /* ── the weeks: Monday to Sunday, the last one this week so far ── */
  var WINDOWS = [['4w', '4 weeks', 4], ['12w', '12 weeks', 12], ['26w', '26 weeks', 26]];
  function monday(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7); }
  function weeks(id, now) {
    var w = WINDOWS.filter(function (x) { return x[0] === id; })[0] || WINDOWS[1];
    now = now || new Date();
    var last = monday(now), from = new Date(last.getFullYear(), last.getMonth(), last.getDate() - 7 * (w[2] - 1)), out = [];
    for (var i = 0; i < w[2]; i++) out.push({ from: new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7 * i), to: new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7 * (i + 1)) });
    var end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    return { id: w[0], label: 'The last ' + w[1], n: w[2], start: from, end: end, weeks: out };
  }
  function weekIndex(win, d) { for (var i = 0; i < win.weeks.length; i++) if (d >= win.weeks[i].from && d < win.weeks[i].to) return i; return -1; }
  /* the closed sheets of a window that have a charge check, each with the week it closed in */
  function checked(sheets, win) {
    var out = [];
    (sheets || []).forEach(function (s) {
      if (!s || s.status !== 'closed') return;
      var at = I.toDate(s.closed_at); if (!at || at < win.start || at >= win.end) return;
      var c = s.charge_check; if (!isMap(c)) return;
      out.push({ s: s, c: c, at: at, w: weekIndex(win, at), p: isMap(s.patient) ? s.patient : {} });
    });
    return out;
  }
  function blankWeeks(win) { return win.weeks.map(function (w) { return { from: w.from.getTime(), amt: 0, lines: 0, sheets: 0 }; }); }

  /* ── 1 · charges left off the invoice: the lines still open at each charge check ── */
  function leaks(sheets, win) {
    var o = { checked: 0, charged: 0, sheets: 0, lines: 0, total: 0, review: 0, weeks: blankWeeks(win), services: {}, doctors: {}, codes: {} };
    checked(sheets, win).forEach(function (x) {
      o.checked++; o.charged += num(x.c.total);
      var open = list(x.c.open), amt = 0, svc = service(x.p), dr = doctor(x.p), dk = keyOf(dr) || '~';
      add(o.doctors, dk, dr, { sheets: 1 });
      if (!open.length) return;
      o.sheets++; if (x.s.charge_review === true) o.review++;
      var wk = o.weeks[x.w]; if (wk) wk.sheets++;
      open.forEach(function (l) {
        var a = num(l.amt), code = words(l.code), name = words(l.name), ck = (code || name).toLowerCase();
        amt += a; o.lines++; if (wk) { wk.amt += a; wk.lines++; }
        var r = add(o.codes, ck, code || name, { n: 1, amt: a }); if (r) { r.code = r.code || code; r.label = r.label || name; }
      });
      o.total += amt;
      add(o.services, svc.toLowerCase(), svc, { n: 1, amt: amt });
      add(o.doctors, dk, dr, { n: 1, amt: amt });
    });
    Object.keys(o.doctors).forEach(function (k) { if (!o.doctors[k].n) delete o.doctors[k]; else o.doctors[k].n = o.doctors[k].n || 0; });
    o.total = cents(o.total); o.charged = cents(o.charged);
    o.weeks.forEach(function (w) { w.amt = cents(w.amt); });
    round(o.services, ['amt']); round(o.codes, ['amt']); round(doctors(o.doctors), ['amt']);
    return o;
  }

  /* ── 2 · discounts and waivers: lines a doctor waived, care levels billed lower, and the lines not charged as corrections ── */
  function giveaways(sheets, win) {
    var o = { checked: 0, sheets: 0, discount: 0, waived: 0, lowered: 0, corrections: 0, weeks: blankWeeks(win), reasons: {}, who: {}, doctors: {}, codes: {} };
    CORRECTIONS.forEach(function (r) { o.reasons[r.toLowerCase()] = { name: r, n: 0, amt: 0, kind: 'correction' }; });
    o.reasons.waived = { name: DISCOUNT, n: 0, amt: 0, kind: 'discount' };
    o.reasons.lowered = { name: 'Care level billed lower', n: 0, amt: 0, kind: 'discount' };
    checked(sheets, win).forEach(function (x) {
      o.checked++;
      var dr = doctor(x.p), dk = keyOf(dr) || '~', wk = o.weeks[x.w], gave = 0, rec = isMap(x.s.charges_waived) ? x.s.charges_waived : {};
      add(o.doctors, dk, dr, { sheets: 1 });
      list(x.c.waived).forEach(function (l) {
        var a = num(l.amt), why = words(l.why), code = words(l.code), name = words(l.name), mark = isMap(rec[l.key]) ? rec[l.key] : {};
        if (why === DISCOUNT) {
          gave += a; o.waived += a; o.reasons.waived.n++; o.reasons.waived.amt += a;
          var who = words(mark.by) || words(x.c.by) || '';
          add(o.who, keyOf(who) || '~', who || 'Not recorded', { n: 1, amt: a });
          var r = add(o.codes, (code || name).toLowerCase(), code || name, { n: 1, amt: a }); if (r) { r.code = r.code || code; r.label = r.label || name; }
        } else {
          var k = why.toLowerCase(), c = o.reasons[k] || (o.reasons[k] = { name: why || 'No reason given', n: 0, amt: 0, kind: 'correction' });
          c.n++; c.amt += a; o.corrections += a;
        }
      });
      /* care levels billed lower than charted: each day's difference, to the people who set the level (shared when several did) */
      var low = list(x.c.lowered), lowAmt = low.length ? low.reduce(function (t, l) { return t + num(l.diff); }, 0) : num(x.s.level_lowered_amt);
      if (lowAmt > 0) {
        gave += lowAmt; o.lowered += lowAmt; o.reasons.lowered.n++; o.reasons.lowered.amt += lowAmt;
        (low.length ? low : [{ diff: lowAmt, by: [] }]).forEach(function (l) {
          var by = (Array.isArray(l.by) ? l.by : []).map(words).filter(Boolean), d = num(l.diff);
          if (!by.length) by = [dr || ''];
          by.forEach(function (b) { add(o.who, keyOf(b) || '~', b || 'Not recorded', { amt: d / by.length, levels: 1 }); });
        });
      }
      if (gave > 0) {
        o.sheets++; o.discount += gave;
        if (wk) { wk.amt += gave; wk.sheets++; }
        add(o.doctors, dk, dr, { n: 1, amt: gave });
      }
    });
    Object.keys(o.doctors).forEach(function (k) { var d = o.doctors[k]; d.n = d.n || 0; d.amt = d.amt || 0; d.share = d.sheets ? d.n / d.sheets : 0; });
    Object.keys(o.who).forEach(function (k) { o.who[k].n = o.who[k].n || 0; o.who[k].levels = o.who[k].levels || 0; });
    ['discount', 'waived', 'lowered', 'corrections'].forEach(function (k) { o[k] = cents(o[k]); });
    o.share = o.checked ? o.sheets / o.checked : 0;
    o.weeks.forEach(function (w) { w.amt = cents(w.amt); });
    round(o.reasons, ['amt']); round(o.who, ['amt']); round(o.codes, ['amt']); round(doctors(o.doctors), ['amt']);
    return o;
  }
  /* the reasons in a fixed order: the discounts first, then the corrections */
  function reasons(g) {
    var order = ['waived', 'lowered'].concat(CORRECTIONS.map(function (r) { return r.toLowerCase(); }));
    Object.keys(g.reasons).forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
    return order.map(function (k) { return Object.assign({ key: k }, g.reasons[k]); });
  }

  /* ── 3 · the month-end forecast ── */
  function monthOf(d, back) { var m = new Date(d.getFullYear(), d.getMonth() - (back || 0), 1); return { y: m.getFullYear(), m: m.getMonth() + 1, key: m.getFullYear() + '-' + ('0' + (m.getMonth() + 1)).slice(-2), days: new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), start: m, end: new Date(m.getFullYear(), m.getMonth() + 1, 1) }; }
  /* each day's charges in a month, from the sheets that closed on it, and their running total */
  function byDay(sheets, mo, upTo) {
    var d = []; for (var i = 0; i < mo.days; i++) d.push(0);
    var n = 0;
    (sheets || []).forEach(function (s) {
      if (!s || s.status !== 'closed' || !isMap(s.charge_check)) return;
      var at = I.toDate(s.closed_at); if (!at || at < mo.start || at >= mo.end || (upTo && at >= upTo)) return;
      d[at.getDate() - 1] += num(s.charge_check.total); n++;
    });
    var cum = [], t = 0; d.forEach(function (v) { t += v; cum.push(cents(t)); });
    return { day: d.map(cents), cum: cum, total: cents(t), sheets: n };
  }
  /* the period object the schedule's arithmetic (Insights) takes */
  function per(from, to) {      /* every day from `from` up to, not including, `to` */
    var days = []; for (var d = new Date(from); d < to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.push(I.dayISO(d));
    return { start: from, end: to, days: days };
  }
  /* the monthly charges target: this month's, or the latest one set before it */
  function target(targets, key) {
    if (!isMap(targets)) return null;
    var best = null; Object.keys(targets).forEach(function (k) { if (/^\d{4}-\d{2}$/.test(k) && k <= key && num(targets[k]) > 0 && (!best || k > best)) best = k; });
    return best ? { amt: num(targets[best]), from: best, own: best === key } : null;
  }
  function forecast(sheets, shifts, fins, now, targets, published) {
    now = now || new Date();
    var mo = monthOf(now), lm = monthOf(now, 1), td = now.getDate(), done = td - 1;
    var cur = byDay(sheets, mo, now), last = byDay(sheets, lm);
    var o = { month: mo.key, days: mo.days, today: td, done: done, ready: done >= MIN_DAYS, from: MIN_DAYS + 1 };
    /* charges: the pace of the finished days carries the rest of the month; today counts as it stands */
    var finished = done > 0 ? cur.cum[done - 1] : 0, pace = done > 0 ? finished / done : 0, sofar = cur.cum[td - 1];
    var same = last.cum[Math.min(done, lm.days) - 1] || 0;
    o.charges = { sofar: cents(sofar), finished: cents(finished), pace: cents(pace), sheets: cur.sheets, cum: cur.cum.slice(0, td),
      projected: o.ready ? cents(sofar + pace * (mo.days - td)) : null,
      last: { month: lm.key, days: lm.days, total: last.total, same: cents(same), cum: last.cum, sheets: last.sheets } };
    var t = target(targets, mo.key); o.charges.target = t;
    /* relief: what the published schedule has priced, worked so far and still to come; against its own budget */
    var todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    var spent = I.relief(shifts, fins, per(mo.start, todayEnd)), rest = I.relief(shifts, fins, per(todayEnd, mo.end)), whole = I.relief(shifts, fins, per(mo.start, mo.end));
    var prev = I.relief(shifts, fins, per(lm.start, lm.end));
    o.relief = { spent: spent.total, scheduled: rest.total, total: whole.total, shifts: whole.shifts, rest: rest.shifts, budget: whole.budget,
      unpriced: whole.unpriced, published: !published || published.indexOf(mo.key) > -1,
      last: { month: lm.key, total: prev.total, published: !published || published.indexOf(lm.key) > -1 } };
    return o;
  }
  /* "December", "November 2025": a month's name, with its year when it isn't this year */
  function monthName(key, now) {
    var d = new Date(+key.slice(0, 4), +key.slice(5, 7) - 1, 1), y = (now || new Date()).getFullYear();
    return d.toLocaleDateString('en-US', d.getFullYear() === y ? { month: 'long' } : { month: 'long', year: 'numeric' });
  }
  /* the window to read: the weeks shown and the whole of last month, for the forecast */
  function reach(win, now) { var lm = monthOf(now || new Date(), 1).start; return { from: lm < win.start ? lm : win.start, to: win.end }; }

  /* ── 4 · comparing months (Dec 9, Daniel: "compare December '27 to December '26 and '25 […] tell me what is losing money or what
     is making money. It could say something such as 'Surgery −$3,500' compared to X date") ──
     A month's figures from its closed sheets and its published schedule. When one of the months is this month, every month is
     cut to the same days (the 1st to today's date), so a month so far is never set against a whole one. */
  function monthLabel(key, short) {
    var d = new Date(+key.slice(0, 4), +key.slice(5, 7) - 1, 1);
    return short ? d.toLocaleDateString('en-US', { month: 'short' }) + ' ’' + String(d.getFullYear()).slice(2) : d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }
  function monthKeyOf(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function cutOf(keys, now) { now = now || new Date(); return keys.indexOf(monthKeyOf(now)) > -1 ? now.getDate() : null; }
  function monthFigs(sheets, shifts, fins, key, cut, now, published) {
    now = now || new Date();
    var y = +key.slice(0, 4), m = +key.slice(5, 7) - 1, days = new Date(y, m + 1, 0).getDate(), start = new Date(y, m, 1), cur = key === monthKeyOf(now);
    var last = cut ? Math.min(cut, days) : days, end = cur ? now : new Date(y, m, last + 1), dayEnd = new Date(y, m, last + 1);
    var win = { start: start, end: end, weeks: [] };
    var o = { key: key, label: monthLabel(key), short: monthLabel(key, true), from: 1, to: last, whole: last === days && !cur, cur: cur, sheets: 0, charges: 0, services: {}, leak: 0, given: 0, relief: null };
    checked(sheets, win).forEach(function (x) {
      var t = num(x.c.total), svc = service(x.p);
      o.sheets++; o.charges += t; add(o.services, svc.toLowerCase(), svc, { n: 1, amt: t });
    });
    o.leak = leaks(sheets, win).total; o.given = giveaways(sheets, win).discount;
    if (!published || published.indexOf(key) > -1) o.relief = I.relief(shifts, fins, per(start, dayEnd)).total;
    o.charges = cents(o.charges); o.perSheet = o.sheets ? cents(o.charges / o.sheets) : 0; round(o.services, ['amt']);
    return o;
  }
  /* what moved between a month and the one it is set against: each service's charges, and three costs (relief, given away, left off
     the invoice), each signed by what it did to the money: a cost that went up is a loss. Largest first; under $50 is left out */
  var FLOOR = 50;
  function movers(a, b) {
    if (!b || !b.sheets || !a) return [];
    var out = [], keys = {};
    Object.keys(a.services).concat(Object.keys(b.services)).forEach(function (k) { keys[k] = 1; });
    Object.keys(keys).forEach(function (k) {
      var x = a.services[k] ? a.services[k].amt : 0, y = b.services[k] ? b.services[k].amt : 0;
      out.push({ kind: 'service', name: (a.services[k] || b.services[k]).name, now: x, then: y, delta: cents(x - y), impact: cents(x - y) });
    });
    [['relief', 'Relief doctors'], ['given', 'Given away'], ['leak', 'Left off the invoice']].forEach(function (c) {
      if (a[c[0]] == null || b[c[0]] == null) return;
      var d = cents(a[c[0]] - b[c[0]]); out.push({ kind: 'cost', key: c[0], name: c[1], now: a[c[0]], then: b[c[0]], delta: d, impact: -d });
    });
    return out.filter(function (r) { return Math.abs(r.impact) >= FLOOR; }).sort(function (p, q) { return Math.abs(q.impact) - Math.abs(p.impact) || (p.name < q.name ? -1 : 1); });
  }
  function pctChange(a, b) { return b > 0 ? Math.round((a - b) / b * 100) : null; }

  /* ── cc21 · what a doctor's shifts bring in against what they cost, and relief month by month (Dec 11, Daniel: "Add 5 and 6").
     Pravix doesn't keep the hour a charge was made: charges are a sheet's total when it closes, with the doctor on the case. So
     a shift's worth is counted by doctor, not by clock: the charges on the sheets a doctor was on, set against the hours the
     published schedule gave them, and for a relief doctor against what those shifts cost. Staff doctors' pay isn't in Pravix.
     Doctors are matched by last name (the schedule says "Provost", the sheet "Dr. Provost"). ── */
  function lastKey(name) { return words(name).toLowerCase().replace(/^dr\.?\s+/, '').replace(/-/g, ' ').split(' ').pop() || ''; }
  function drName(name) { var l = words(name).replace(/^dr\.?\s+/i, '').split(' ').pop(); return l ? 'Dr. ' + l.charAt(0).toUpperCase() + l.slice(1) : ''; }
  function shiftWorth(sheets, shifts, fins, from, to, now) {
    now = now || new Date();
    var end = to < now ? to : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), P = per(from, end), by = {}, none = { charges: 0, sheets: 0 };
    function row(name) { var k = lastKey(name); return k ? (by[k] || (by[k] = { key: k, name: drName(name), shifts: 0, hours: 0, reliefShifts: 0, cost: 0, charges: 0, sheets: 0 })) : null; }
    (shifts || []).forEach(function (s) {
      if (!s || s.open || !words(s.name) || P.days.indexOf(s.date) < 0) return;
      var r = row(s.name); r.shifts++; r.hours += num(s.hours); if (s.relief) r.reliefShifts++;
    });
    var rel = I.relief(shifts, fins, P);
    Object.keys(rel.doctors).forEach(function (k) { var d = rel.doctors[k], r = row(d.name); if (r) r.cost += num(d.cost); });
    (sheets || []).forEach(function (s) {
      if (!s || s.status !== 'closed' || !isMap(s.charge_check)) return;
      var at = I.toDate(s.closed_at); if (!at || at < from || at >= end) return;
      var t = num(s.charge_check.total), r = row(doctor(s.patient));
      if (r) { r.charges += t; r.sheets++; } else { none.charges += t; none.sheets++; }
    });
    var rows = Object.keys(by).map(function (k) {
      var r = by[k]; r.relief = r.reliefShifts > 0; r.hours = cents(r.hours); r.cost = cents(r.cost); r.charges = cents(r.charges);
      r.perHour = r.hours > 0 ? cents(r.charges / r.hours) : null; r.perDollar = r.cost > 0 ? cents(r.charges / r.cost) : null; return r;
    }).sort(function (a, b) { return b.charges - a.charges || b.hours - a.hours || (a.name < b.name ? -1 : 1); });
    function sum(list, f) { return cents(list.reduce(function (n, r) { return n + r[f]; }, 0)); }
    var R = rows.filter(function (r) { return r.relief; }), S = rows.filter(function (r) { return !r.relief && r.hours > 0; });
    function group(list) { var h = sum(list, 'hours'), c = sum(list, 'charges'), cost = sum(list, 'cost'); return { n: list.length, shifts: list.reduce(function (n, r) { return n + r.shifts; }, 0), hours: h, charges: c, cost: cost, perHour: h > 0 ? cents(c / h) : null, perDollar: cost > 0 ? cents(c / cost) : null }; }
    return { rows: rows, relief: group(R), staff: group(S), none: { charges: cents(none.charges), sheets: none.sheets }, unpriced: rel.unpriced, days: P.days.length };
  }
  /* relief month by month: every month from `from` to two months past this one. A month's cost is what its published schedule
     prices (worked so far, and still booked); its charges are those on the cases of that month's relief doctors, for the months
     whose closed sheets were read (sheetsFrom on). */
  function reliefMonths(sheets, shifts, fins, published, from, sheetsFrom, now) {
    now = now || new Date();
    var out = [], todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), curKey = monthKeyOf(now);
    for (var d = new Date(from.getFullYear(), from.getMonth(), 1), stop = new Date(now.getFullYear(), now.getMonth() + 3, 1); d < stop; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      var mo = monthOf(d), pub = !published || published.indexOf(mo.key) > -1, o = { key: mo.key, label: monthLabel(mo.key), short: monthLabel(mo.key, true), when: mo.key < curKey ? 'past' : mo.key === curKey ? 'now' : 'ahead', published: pub,
        cost: null, spent: null, booked: null, shifts: 0, hours: 0, budget: null, charges: null, perDollar: null, unpriced: 0 };
      if (pub) {
        var whole = I.relief(shifts, fins, per(mo.start, mo.end)), worked = o.when === 'ahead' ? null : I.relief(shifts, fins, per(mo.start, o.when === 'now' ? todayEnd : mo.end));
        o.cost = whole.total; o.shifts = whole.shifts; o.hours = whole.hours; o.budget = whole.budget; o.unpriced = whole.unpriced;
        o.spent = worked ? worked.total : 0; o.booked = cents(whole.total - o.spent);
        if (o.when !== 'ahead' && sheetsFrom && mo.start >= sheetsFrom) {
          var keys = {}; Object.keys((worked || whole).doctors).forEach(function (k) { keys[lastKey((worked || whole).doctors[k].name)] = 1; });
          var c = 0; (sheets || []).forEach(function (s) {
            if (!s || s.status !== 'closed' || !isMap(s.charge_check)) return; var at = I.toDate(s.closed_at); if (!at || at < mo.start || at >= mo.end || at >= todayEnd) return;
            if (keys[lastKey(doctor(s.patient))]) c += num(s.charge_check.total);
          });
          o.charges = cents(c); o.perDollar = o.spent > 0 ? cents(c / o.spent) : null;
        }
      }
      out.push(o);
    }
    var ahead = out.filter(function (m) { return m.published && m.when !== 'past'; });
    return { months: out, booked: cents(ahead.reduce(function (n, m) { return n + m.booked; }, 0)), bookedShifts: null,
      max: out.reduce(function (n, m) { return Math.max(n, m.cost || 0); }, 0) };      /* the bars are on the scale of the costliest month; a budget far above it is in the table */
  }

  root.ccMoneyCore = { DISCOUNT: DISCOUNT, CORRECTIONS: CORRECTIONS, WINDOWS: WINDOWS, MIN_DAYS: MIN_DAYS,
    weeks: weeks, leaks: leaks, giveaways: giveaways, reasons: reasons, forecast: forecast, target: target, monthOf: monthOf, monthName: monthName, reach: reach, service: service, doctor: doctor,
    monthLabel: monthLabel, monthKeyOf: monthKeyOf, cutOf: cutOf, monthFigs: monthFigs, movers: movers, pctChange: pctChange, FLOOR: FLOOR, shiftWorth: shiftWorth, reliefMonths: reliefMonths };
})(typeof window !== 'undefined' ? window : globalThis);
