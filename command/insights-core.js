/* Pravix Command Center · Insights, the arithmetic (cc4, Dec 8 2026).
   Records in, figures out. Nothing here touches the page or the database (command/insights.js does both), so every
   figure can be checked on its own.

   Where each figure comes from
   - Through the door      visits (Flow): arrival_time, arrival_type, status, care_team.
   - Charges               closed treatment sheets: charge_check, which Treatment Sheets saves at the charge check when
                           a sheet is closed. Its "total" is the lines of that sheet priced by their codes; a line
                           whose code has no price adds nothing. A sheet that is still open has no charge_check yet.
   - Relief doctors        the published doctor schedule (dsched_pub/{yyyy-mm}.shifts) priced with the schedule's own
                           rate table, overrides and approved bonuses (dsched_private/{year}.finance). The arithmetic
                           here is the schedule's (rateFor, bonusFor and shiftCost in scheduling/doctors/index.html);
                           the cc4 checks run both on the same year and compare.
   - OR                    sheets with a "surgery" on a day of the period.
   - Doctors               the primary clinician on each visit's care team.
   - Technicians           treatments marked done on treatment sheets (each mark carries who recorded it), and the
                           patients each technician was on the care team for in Flow.
   - When they arrive      the same visits by weekday and hour of arrival, as an average for one such day.
   These are management figures from Pravix's own records, not accounting figures. */
(function (root) {
  'use strict';
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function pad(n) { return ('0' + n).slice(-2); }
  function dayISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }      /* the day on this device's clock */
  function dayKey(d) { return dayISO(d).replace(/-/g, ''); }                                                  /* as Treatment Sheets names a day */
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; }
  function toDate(x) { if (!x) return null; if (typeof x.toDate === 'function') return x.toDate(); var d = new Date(x); return isNaN(d) ? null : d; }
  function num(x) { var n = typeof x === 'number' ? x : parseFloat(x); return isFinite(n) ? n : 0; }
  function cents(n) { return Math.round(n * 100) / 100; }
  function isMap(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function words(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function keyOf(s) { return words(s).toLowerCase().replace(/^dr\.?\s+/, ''); }

  /* a period: {id, label, start (first moment), end (the moment after the last), days: every day in it} */
  var PERIODS = [['month', 'This month'], ['last-month', 'Last month'], ['7d', '7 days'], ['30d', '30 days'], ['90d', '90 days']];
  function period(id, now) {
    var t = startOfDay(now || new Date()), s, e, label;
    if (id === 'last-month') { s = new Date(t.getFullYear(), t.getMonth() - 1, 1); e = new Date(t.getFullYear(), t.getMonth(), 1); label = MONTHS[s.getMonth()] + ' ' + s.getFullYear(); }
    else if (id === '7d') { s = addDays(t, -6); e = addDays(t, 1); label = 'The last 7 days'; }
    else if (id === '30d') { s = addDays(t, -29); e = addDays(t, 1); label = 'The last 30 days'; }
    else if (id === '90d') { s = addDays(t, -89); e = addDays(t, 1); label = 'The last 90 days'; }
    else { id = 'month'; s = new Date(t.getFullYear(), t.getMonth(), 1); e = addDays(t, 1); label = MONTHS[s.getMonth()] + ' ' + s.getFullYear() + ', so far'; }
    var days = []; for (var d = s; d < e; d = addDays(d, 1)) days.push(dayISO(d));
    return { id: id, label: label, start: s, end: e, days: days, today: dayISO(t) };
  }
  /* the calendar months a period touches: [{key: 'yyyy-mm', year, month, whole: every day of it is in the period}] */
  function months(per) {
    var out = [], seen = {};
    per.days.forEach(function (d) {
      var k = d.slice(0, 7); if (seen[k]) return; seen[k] = 1;
      var y = +d.slice(0, 4), m = +d.slice(5, 7), last = new Date(y, m, 0).getDate();
      out.push({ key: k, year: y, month: m, whole: per.days.indexOf(k + '-01') > -1 && per.days.indexOf(k + '-' + pad(last)) > -1 });
    });
    return out;
  }
  function inPeriod(per, x) { var d = toDate(x); return !!d && d >= per.start && d < per.end; }

  function tally(map, key, name, by) {
    if (!key) return;
    var r = map[key] || (map[key] = { name: name || key, n: 0 }); r.n += by == null ? 1 : by;
    if (name && (!r.name || r.name === key)) r.name = name;
    return r;
  }
  function ranked(map, field) {
    field = field || 'n';
    return Object.keys(map).map(function (k) { return Object.assign({ key: k }, map[k]); })
      .sort(function (a, b) { return (b[field] - a[field]) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); });
  }

  /* ── through the door ── */
  var ARRIVAL = { walkin: 'Walk-in', transfer: 'Transfer', hospitalized: 'Direct admit' };
  function wasAdmitted(v) {
    if (v.status === 'Admitted' || v.status === 'Hospitalized' || v.arrival_type === 'hospitalized') return true;
    return (Array.isArray(v.timeline) ? v.timeline : []).some(function (e) { return e && /^(admitted|hospitalized)$/i.test(words(e.label)); });
  }
  function team(v) { var ct = v.care_team; return isMap(ct) && Array.isArray(ct.assignments) ? ct.assignments.filter(function (a) { return a && a.status !== 'pending'; }) : []; }
  /* who the visit counts for: the primary clinician it has now, else the last one it had */
  function primary(v) {
    var mine = team(v).filter(function (a) { return a.role === 'primary' && words(a.staff_name); });
    var cur = mine.filter(function (a) { return a.status !== 'ended'; });
    var a = cur[cur.length - 1] || mine[mine.length - 1];
    if (a) return { key: keyOf(a.staff_name), name: words(a.staff_name) };
    var id = words(v.doctor_id).replace(/-/g, ' ');
    return id && id !== 'unassigned' ? { key: keyOf(id), name: id.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }) } : null;
  }
  function doctorNames(map) {
    var last = {};
    Object.keys(map).forEach(function (k) { var n = words(map[k].name).replace(/^dr\.?\s+/i, ''), l = n.split(' ').pop(); (last[l] = last[l] || []).push(k); map[k].full = n; });
    Object.keys(map).forEach(function (k) { var n = map[k].full, l = n.split(' ').pop(); map[k].name = n ? 'Dr. ' + (last[l].length > 1 ? n : l) : 'Not recorded'; });
    return map;
  }
  function visits(rows, per) {
    var o = { total: 0, byDay: {}, types: {}, admitted: 0, waitMin: null, waits: 0, doctors: {}, noDoctor: 0, techs: {} }, waitSum = 0;
    per.days.forEach(function (d) { o.byDay[d] = 0; });
    (rows || []).forEach(function (v) {
      if (!v || !inPeriod(per, v.arrival_time)) return;
      o.total++; o.byDay[dayISO(toDate(v.arrival_time))]++;
      var t = words(v.arrival_type); tally(o.types, t || 'none', t ? (ARRIVAL[t] || t.charAt(0).toUpperCase() + t.slice(1)) : 'Not recorded');
      if (wasAdmitted(v)) o.admitted++;
      if (typeof v.exam_wait_min === 'number' && v.exam_wait_min >= 0 && v.exam_wait_min < 24 * 60) { waitSum += v.exam_wait_min; o.waits++; }
      var p = primary(v); if (p) tally(o.doctors, p.key, p.name); else o.noDoctor++;
      var seen = {};      /* a technician counts once for a patient, however many times they were put on and taken off */
      team(v).forEach(function (a) { if (a.role !== 'technician') return; var k = keyOf(a.staff_name); if (!k || seen[k]) return; seen[k] = 1; tally(o.techs, k, words(a.staff_name)); });
    });
    if (o.waits) o.waitMin = Math.round(waitSum / o.waits);
    doctorNames(o.doctors);
    o.perDay = per.days.length ? Math.round(o.total / per.days.length * 10) / 10 : 0;
    return o;
  }

  /* ── total cases: the arrivals, and every other patient who was on a treatment sheet during the period (already in the
     hospital when it began, or never checked in through Flow) ── */
  function sheetStart(s) { return toDate(s.admitted_at) || toDate(s.created_at); }
  function onSheetIn(s, per) {
    var a = sheetStart(s), z = toDate(s.closed_at);
    if (!a || a >= per.end) return false;
    return s.status === 'closed' ? !!z && z >= per.start : true;
  }
  function cases(rows, sheets, per) {
    var arrived = {}, n = 0, others = 0, seen = {};
    (rows || []).forEach(function (v) { if (v && inPeriod(per, v.arrival_time)) { n++; if (v._id != null) arrived[String(v._id)] = 1; if (v.id != null) arrived[String(v.id)] = 1; } });
    (sheets || []).forEach(function (s) {
      if (!s || seen[s._id] || !onSheetIn(s, per)) return; seen[s._id] = 1;
      if (s.visit_id != null && arrived[String(s.visit_id)]) return;
      others++;
    });
    return { arrived: n, others: others, total: n + others };
  }

  /* ── charges: what Treatment Sheets saved at each closed sheet's charge check ── */
  function charges(sheets, per) {
    var o = { sheets: 0, checked: 0, unpriced: 0, lines: 0, total: 0, entered: 0, open: 0, waived: 0, lowered: 0, review: 0, noCheck: 0 };
    (sheets || []).forEach(function (s) {
      if (!s || s.status !== 'closed' || !inPeriod(per, s.closed_at)) return;
      o.sheets++;
      var c = s.charge_check; if (!isMap(c)) { o.noCheck++; return; }
      var total = num(c.total), lines = num(c.lines);
      o.checked++; o.lines += lines; o.total += total; o.entered += Math.min(total, num(c.entered));
      (Array.isArray(c.open) ? c.open : []).forEach(function (x) { o.open += num(x && x.amt); });
      (Array.isArray(c.waived) ? c.waived : []).forEach(function (x) { o.waived += num(x && x.amt); });
      if (lines > 0 && total === 0) o.unpriced++;
      if (s.charge_review === true) o.review++;
      o.lowered += num(s.level_lowered_amt);
    });
    ['total', 'entered', 'open', 'waived', 'lowered'].forEach(function (k) { o[k] = cents(o[k]); });
    return o;
  }

  /* ── relief doctors: the schedule's own arithmetic ── */
  function rateTable(fin, day) {
    var rates = Array.isArray(fin.rates) && fin.rates.length ? fin.rates : [{ day: 0, effective: '' }], best = rates[0];
    rates.forEach(function (r) { if (r.effective <= day && r.effective >= best.effective) best = r; });
    return best;
  }
  function rateFor(fin, sh) {
    var rt = rateTable(fin, sh.date), key = sh.holiday ? 'holiday' : (sh.type === 'night' ? 'overnight' : sh.type);
    var rate = rt[key] !== undefined ? rt[key] : rt.day;
    (Array.isArray(fin.overrides) ? fin.overrides : []).forEach(function (o) {
      if (o.doctor === sh.name && sh.date >= o.from && (!o.to || sh.date <= o.to)) {
        var t = sh.type === 'night' ? 'overnight' : sh.type, ap = Array.isArray(o.applies) ? o.applies : [];
        if (ap.indexOf('all') > -1 || ap.indexOf(t) > -1 || (sh.holiday && ap.indexOf('holiday') > -1)) rate = o.rate;
      }
    });
    return num(rate);
  }
  function bonusFor(fin, sh) {
    var list = (Array.isArray(fin.bonuses) ? fin.bonuses : []).filter(function (b) {
      return b && !b._skip && (b.sid ? b.sid === sh.id : !sh.part) && b.date === sh.date && b.doctor === sh.name && b.label === sh.label && b.status === 'approved';
    });
    var b = list[0]; if (!b) return 0;
    return b.type === 'flat' ? num(b.amount) : b.type === 'hourly' ? num(b.amount) * num(sh.hours) : rateFor(fin, sh) * num(sh.hours) * num(b.amount) / 100;
  }
  /* shifts: the published shifts of the months the period touches; fins: the schedule's finance record of each year, {2026: {…}} */
  function relief(shifts, fins, per) {
    fins = isMap(fins) ? fins : {};
    var o = { shifts: 0, hours: 0, base: 0, bonus: 0, total: 0, doctors: {}, budget: null, unpriced: 0 };
    (shifts || []).forEach(function (s) {
      if (!s || !s.relief || s.open || per.days.indexOf(s.date) < 0) return;
      var fin = fins[String(s.date).slice(0, 4)];
      o.shifts++; o.hours += num(s.hours);
      if (!isMap(fin)) { o.unpriced++; return; }
      var base = rateFor(fin, s) * num(s.hours), bonus = bonusFor(fin, s);
      o.base += base; o.bonus += bonus;
      var d = tally(o.doctors, keyOf(s.name), words(s.name)); if (d) { d.hours = (d.hours || 0) + num(s.hours); d.cost = (d.cost || 0) + base + bonus; }
    });
    o.total = o.base + o.bonus;
    var ms = months(per), fin1 = ms.length === 1 ? fins[String(ms[0].year)] : null;
    if (isMap(fin1) && num(fin1.budget) > 0) o.budget = num(fin1.budget);       /* the schedule's budget is for a month: shown only when the period is within one */
    ['hours', 'base', 'bonus', 'total'].forEach(function (k) { o[k] = cents(o[k]); });
    Object.keys(o.doctors).forEach(function (k) { o.doctors[k].cost = cents(o.doctors[k].cost); });
    return o;
  }

  /* ── OR: sheets with a surgery on a day of the period ── */
  function surgeon(id) { id = words(id); return id ? 'Dr. ' + id.charAt(0).toUpperCase() + id.slice(1) : ''; }
  function surgeries(sheets, per) {
    var o = { total: 0, done: 0, cancelled: 0, upcoming: 0, surgeons: {}, services: {} }, seen = {};
    (sheets || []).forEach(function (s) {
      var c = s && s.surgery; if (!isMap(c) || per.days.indexOf(c.date) < 0) return;
      var id = String(s._id || '') + '|' + String(c.id || ''); if (seen[id]) return; seen[id] = 1;
      if (c.status === 'cancelled') { o.cancelled++; return; }
      o.total++;
      if (/^(procedure_finished|out_of_room|recovery|recovery_complete|out_of_recovery|complete)$/.test(String(c.status || ''))) o.done++;
      else if (c.date > per.today) o.upcoming++;
      if (c.surgeonId) tally(o.surgeons, String(c.surgeonId), surgeon(c.surgeonId));
      if (c.service) tally(o.services, keyOf(c.service), words(c.service));
    });
    return o;
  }

  /* ── technicians: treatments marked done. dayDocs: [{sheet, dk: 'yyyymmdd', marks: {key: mark}}]; who(uid) → {name, role} or null.
     A treatment marked by a doctor or an intern is counted apart: the list is the technicians' work ── */
  function marks(dayDocs, per, who) {
    var o = { total: 0, people: {}, unknown: 0, doctors: 0 }, first = per.days[0].replace(/-/g, ''), last = per.days[per.days.length - 1].replace(/-/g, '');
    (dayDocs || []).forEach(function (d) {
      if (!d || !isMap(d.marks) || !(d.dk >= first && d.dk <= last)) return;
      Object.keys(d.marks).forEach(function (k) {
        var m = d.marks[k]; if (!isMap(m) || m.status !== 'completed') return;
        o.total++;
        var p = (m.uid && who && who(m.uid)) || {}, name = words(p.name), key = m.uid ? 'u:' + m.uid : m.by ? 'i:' + words(m.by).toUpperCase() : '';
        if (!key) { o.unknown++; return; }
        if (p.role === 'doctor' || p.role === 'intern') { o.doctors++; return; }
        tally(o.people, key, name || (m.by ? words(m.by).toUpperCase() : 'Account ' + String(m.uid).slice(0, 6)));
      });
    });
    return o;
  }
  /* one list of technicians from both measures: treatments done (sheets) and patients on the care team (Flow).
     People are matched by name; someone known on sheets only by initials stays a row of their own. */
  function technicians(done, flowTechs) {
    var by = {};
    ranked(done.people).forEach(function (p) { var k = keyOf(p.name); by[k] = by[k] || { name: p.name, done: 0, patients: 0 }; by[k].done += p.n; });
    ranked(flowTechs).forEach(function (p) { var k = keyOf(p.name); by[k] = by[k] || { name: p.name, done: 0, patients: 0 }; by[k].patients += p.n; });
    return Object.keys(by).map(function (k) { return Object.assign({ key: k }, by[k]); })
      .sort(function (a, b) { return (b.done - a.done) || (b.patients - a.patients) || (a.name < b.name ? -1 : 1); });
  }

  /* ── when they arrive: arrivals by weekday (Monday first) and hour of the day. A period can hold two Tuesdays and one
     Wednesday, so a cell is the average for one such day, not the count: n[d][h] arrivals over days[d] days ── */
  var WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  function rhythm(rows, per) {
    var n = [], avg = [], days = [0, 0, 0, 0, 0, 0, 0], list = [], max = 0, total = 0, d, h;
    for (d = 0; d < 7; d++) { n.push([]); avg.push([]); for (h = 0; h < 24; h++) n[d].push(0); }
    per.days.forEach(function (iso) { days[(new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)).getDay() + 6) % 7]++; });
    (rows || []).forEach(function (v) {
      if (!v || !inPeriod(per, v.arrival_time)) return;
      var t = toDate(v.arrival_time); n[(t.getDay() + 6) % 7][t.getHours()]++; total++;
    });
    for (d = 0; d < 7; d++) for (h = 0; h < 24; h++) {
      var a = days[d] ? n[d][h] / days[d] : 0; avg[d].push(a); if (a > max) max = a;
      if (n[d][h]) list.push({ d: d, h: h, n: n[d][h], avg: a });
    }
    list.sort(function (x, y) { return (y.avg - x.avg) || (y.n - x.n) || (x.d - y.d) || (x.h - y.h); });
    return { n: n, avg: avg, days: days, max: max, total: total, top: list.slice(0, 5) };
  }
  /* 0 for an empty hour, then 1 to 4 by its share of the busiest hour */
  function level(a, max) { return a > 0 && max > 0 ? Math.max(1, Math.ceil(a / max * 4 - 1e-9)) : 0; }
  function hourName(h) { h = ((h % 24) + 24) % 24; return (h % 12 || 12) + (h < 12 ? ' AM' : ' PM'); }

  /* ── a table as CSV text. A name that starts like a formula stays text when a spreadsheet opens the file ── */
  function csv(rows) {
    return rows.map(function (r) {
      return r.map(function (c) {
        var s = c == null ? '' : String(c);
        if (typeof c !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n') + '\r\n';
  }

  function money(n, exact) {
    n = num(n);
    return (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US', exact ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
  }

  root.ccInsightsCore = { PERIODS: PERIODS, period: period, months: months, dayISO: dayISO, dayKey: dayKey, addDays: addDays, toDate: toDate, inPeriod: inPeriod,
    visits: visits, cases: cases, onSheetIn: onSheetIn, charges: charges, relief: relief, rateFor: rateFor, bonusFor: bonusFor, surgeries: surgeries, marks: marks, technicians: technicians,
    ranked: ranked, money: money, primary: primary, wasAdmitted: wasAdmitted, doctorNames: doctorNames,
    WEEK: WEEK, rhythm: rhythm, level: level, hourName: hourName, csv: csv };
})(typeof window !== 'undefined' ? window : globalThis);
