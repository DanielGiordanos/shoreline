/* Pravix Command Center · the hospital now, the arithmetic (cc13, Dec 10 2026).
   Daniel: "The rest of Pulse (the hospital live). Who's in the waiting room and for how long, time from arrival to a doctor,
   patients in hospital by ward, and the OR board."
   Records in, figures out; nothing here reads the database or draws (command/floor.js does both).

   Where each figure comes from, in each app's own words:
   - Flow's visits: the open ones (is_active) are the patients in the building; status 'Waiting' is the waiting room, sorted the
     way Flow sorts it (priority, then who came first). "Arrival to a doctor" is Flow's own exam wait: arrival to the moment the
     patient was moved to Exam (exam_wait_min, set once by Flow). Flow calls more than 120 minutes "above target"; that is the
     only line drawn here, and it is Flow's.
   - Treatment Sheets' open sheets: an inpatient is a sheet off the outpatient board (board 'OP'); its ward is the sheet's location
     (ICU, Wards, Isolation), else "Treatment Area", as Treatment Sheets' own TV view names it.
   - Pravix OR's cases, which live on those same sheets (sheets/{id}.surgery): today's, by room, with the times OR wrote down for
     each step (events: {status, t} in minutes after midnight). */
(function (root) {
  'use strict';
  var MIN = 60000, TARGET = 120;      /* Flow's: WAIT_ALERT_MIN */
  var STAGES = ['Waiting', 'Exam', 'Diagnostics', 'Ultrasound', 'Procedure'];      /* Flow's columns */
  var WARDS = ['ICU', 'Wards', 'Isolation'];      /* Treatment Sheets' locations, in its order */
  var ROOMS = { or1: 'OR 1', or2: 'OR 2' };
  var SURGEONS = { galano: 'Dr. Galano', nolte: 'Dr. Nolte', giannetto: 'Dr. Giannetto' };
  /* Pravix OR's steps, and the stage each belongs to */
  var OR_STEPS = { scheduled: ['Scheduled', 'scheduled'], arrived: ['Arrived', 'preop'], preop: ['Pre-op', 'preop'], preop_complete: ['Pre-op complete', 'preop'],
    holding: ['Holding', 'preop'], ready: ['Ready', 'ready'], in_room: ['In room', 'inor'], anesthesia_started: ['Anesthesia started', 'inor'],
    procedure_started: ['Procedure started', 'procedure'], closing: ['Closing', 'closing'], procedure_finished: ['Procedure finished', 'closing'],
    out_of_room: ['Out of room', 'recovery'], recovery: ['Recovery', 'recovery'], recovery_complete: ['Recovery complete', 'complete'],
    out_of_recovery: ['Out of recovery', 'complete'], complete: ['Complete', 'complete'], cancelled: ['Cancelled', 'cancelled'] };

  function isMap(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function words(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function time(x) { if (x == null || x === '') return null; var d = x instanceof Date ? x : typeof x === 'object' && x.toDate ? x.toDate() : new Date(x); return isNaN(d) ? null : d.getTime(); }
  function sameDay(a, b) { var x = new Date(a), y = new Date(b); return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate(); }
  function iso(d) { d = new Date(d); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function median(a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); }
  function prio(v) { var p = +(v.priority || v.prio); return p >= 1 && p <= 5 ? p : 3; }
  function patientOf(v) {      /* Flow keeps one name for the patient and its family's last name */
    var full = words(v.patient_name), parts = full.split(' ');
    return { first: parts[0] || '', last: parts.slice(1).join(' '), full: full };
  }

  /* ── the building: Flow's open visits ── */
  function building(visits, now) {
    var open = (visits || []).filter(function (v) { return v && v.is_active === true; }), o = { total: open.length, stages: {}, waiting: [], longest: null, over: 0 };
    STAGES.forEach(function (s) { o.stages[s] = 0; });
    open.forEach(function (v) {
      var s = STAGES.indexOf(v.status) > -1 ? v.status : 'Waiting'; o.stages[s]++;
      if (s !== 'Waiting') return;
      var at = time(v.arrival_time) || now, mins = Math.max(0, Math.floor((now - at) / MIN));
      o.waiting.push({ id: v._id || v.id, name: patientOf(v), species: words(v.species), reason: words(v.reason_for_visit), prio: prio(v), at: at, mins: mins,
        room: words(v.room_id) || 'Lobby', doctor: !!v.doctor_id, over: mins > TARGET });
    });
    o.waiting.sort(function (a, b) { return a.prio - b.prio || a.at - b.at || (a.name.full < b.name.full ? -1 : 1); });
    o.waiting.forEach(function (w) { if (w.over) o.over++; if (!o.longest || w.mins > o.longest.mins) o.longest = w; });
    return o;
  }

  /* ── arrival to a doctor today: Flow's exam wait for everyone who came in today and has been seen ── */
  function toDoctor(visits, now) {
    var seen = {}, rows = [];
    (visits || []).forEach(function (v) {
      if (!v) return; var id = v._id || v.id; if (id != null && seen[id]) return; if (id != null) seen[id] = 1;
      var at = time(v.arrival_time); if (!at || !sameDay(at, now)) return;
      var w = v.exam_wait_min;
      if (typeof w === 'number' && w >= 0 && w < 24 * 60) rows.push({ at: at, mins: Math.round(w), prio: prio(v) });
    });
    rows.sort(function (a, b) { return a.at - b.at; });
    var all = rows.map(function (r) { return r.mins; }), urgent = rows.filter(function (r) { return r.prio <= 2; }).map(function (r) { return r.mins; }), rest = rows.filter(function (r) { return r.prio > 2; }).map(function (r) { return r.mins; });
    return { n: rows.length, median: median(all), longest: all.length ? Math.max.apply(null, all) : null, over: all.filter(function (m) { return m > TARGET; }).length,
      urgent: { n: urgent.length, median: median(urgent) }, rest: { n: rest.length, median: median(rest) }, rows: rows };
  }

  /* ── in hospital: Treatment Sheets' open sheets off the outpatient board, by ward ── */
  function wards(sheets) {
    var o = { total: 0, outpatients: 0, wards: [] }, by = {};
    (sheets || []).forEach(function (s) {
      if (!s || s.status !== 'active') return;
      if (s.board === 'OP') { o.outpatients++; return; }
      var p = isMap(s.patient) ? s.patient : {}, w = words(p.location) || 'Treatment Area';
      var surg = isMap(s.surgery) && s.surgery.date === iso(Date.now()) && OR_STEPS[s.surgery.status] && ['inor', 'procedure', 'closing'].indexOf(OR_STEPS[s.surgery.status][1]) > -1;
      (by[w] = by[w] || []).push({ id: s._id, name: { first: words(p.name), last: words(p.last), full: words([p.name, p.last].join(' ')) }, species: words(p.species),
        doctor: words(p.doctor), since: time(s.admitted_at || s.created_at), surgery: !!surg });
      o.total++;
    });
    var names = WARDS.concat(Object.keys(by).filter(function (w) { return WARDS.indexOf(w) < 0; }).sort());      /* Treatment Sheets' wards always, even an empty one, then any other place */
    o.wards = names.map(function (w) {
      var list = (by[w] || []).sort(function (a, b) { return (a.name.full < b.name.full ? -1 : 1); });
      return { name: w, n: list.length, patients: list };
    });
    return o;
  }

  /* ── the OR board: today's cases from the open sheets, by room ── */
  function surgeon(id) { id = words(id); return SURGEONS[id] || (id ? 'Dr. ' + id.charAt(0).toUpperCase() + id.slice(1) : 'No surgeon yet'); }
  function at(day, t) { if (typeof t !== 'number' || !isFinite(t)) return null; var d = new Date(day + 'T00:00:00'); d.setMinutes(Math.round(t)); return d.getTime(); }
  function orBoard(sheets, now) {
    var day = iso(now), rooms = {}, cases = [];
    (sheets || []).forEach(function (s) {
      if (!s || s.status !== 'active' || !isMap(s.surgery)) return;
      var c = s.surgery; if (c.date !== day || !OR_STEPS[c.status]) return;
      var ev = Array.isArray(c.events) ? c.events : [], tOf = function (st) { var e = ev.filter(function (x) { return x && x.status === st; })[0]; return e ? at(day, e.t) : null; };
      var step = OR_STEPS[c.status], p = isMap(s.patient) ? s.patient : {};
      var x = { id: c.id || s._id, sheet: s._id, room: ROOMS[c.roomId] || words(c.roomId) || 'No room yet', roomId: c.roomId || '', status: c.status, label: step[0], stage: step[1],
        name: { first: words(p.name), last: words(p.last), full: words([p.name, p.last].join(' ')) }, proc: words(c.laterality ? c.procedure + ' — ' + c.laterality : c.procedure) || 'Procedure not named',
        surgeon: surgeon(c.surgeonId), sched: at(day, c.sched), dur: typeof c.dur === 'number' && c.dur > 0 ? c.dur : 60, in: tOf('in_room'), out: tOf('out_of_room'), cut: tOf('procedure_started') };
      x.end = x.sched != null ? x.sched + x.dur * MIN : null;
      x.late = x.in != null && x.sched != null ? Math.round((x.in - x.sched) / MIN) : null;
      cases.push(x);
    });
    cases.sort(function (a, b) { return (a.sched || 0) - (b.sched || 0); });
    cases.forEach(function (c) { (rooms[c.room] = rooms[c.room] || []).push(c); });
    Object.keys(ROOMS).forEach(function (k) { if (!rooms[ROOMS[k]]) rooms[ROOMS[k]] = []; });      /* both rooms, even an empty one */
    var live = cases.filter(function (c) { return c.stage !== 'cancelled'; }), times = [];
    live.forEach(function (c) { [c.sched, c.end, c.in, c.out].forEach(function (t) { if (t != null) times.push(t); }); });
    var d0 = new Date(day + 'T07:00:00').getTime(), d1 = new Date(day + 'T19:00:00').getTime();
    var from = Math.min.apply(null, [d0, now].concat(times)), to = Math.max.apply(null, [d1, now + 30 * MIN].concat(times));
    from = Math.floor(from / (60 * MIN)) * 60 * MIN; to = Math.ceil(to / (60 * MIN)) * 60 * MIN;
    return { day: day, from: from, to: to, cases: cases, rooms: Object.keys(rooms).sort().map(function (r) { return { name: r, cases: rooms[r] }; }),
      total: live.length, done: live.filter(function (c) { return c.stage === 'complete' || c.stage === 'recovery'; }).length,
      inRoom: live.filter(function (c) { return ['inor', 'procedure', 'closing'].indexOf(c.stage) > -1; }).length, cancelled: cases.length - live.length };
  }

  /* ── cc14 · who is on: the published doctor schedule at this moment (Daniel, Dec 10: "Who's on now. Doctors on shift from the
     published schedule, the next shift change, and any open shift tonight"). shifts: the schedule's own rows (date, start, end,
     hours, type, name, open, relief); have: whether this month was published. Doctors only: no one else is on a schedule in Pravix. ── */
  var START = { day: '7:00 AM', swing: '12:00 PM', night: '7:00 PM' }, DAY = 24 * 60 * MIN;
  function clockOf(s) {
    var m = /^(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]\.?$/.exec(words(s)); if (!m) return null;
    var h = +m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0), mi = +(m[2] || 0); return h < 24 && mi < 60 ? [h, mi] : null;
  }
  function shiftSpan(s) {
    if (!isMap(s)) return null; var open = !!s.open || !words(s.name), d = String(s.date || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
    var y = +d.slice(0, 4), mo = +d.slice(5, 7) - 1, da = +d.slice(8, 10), a = clockOf(s.start) || clockOf(START[s.type]); if (!a) return null;
    var from = new Date(y, mo, da, a[0], a[1]).getTime(), b = clockOf(s.end), to;
    if (b) { to = new Date(y, mo, da, b[0], b[1]).getTime(); if (to <= from) to = new Date(y, mo, da + 1, b[0], b[1]).getTime(); }
    else if (+s.hours > 0) to = from + +s.hours * 60 * MIN; else return null;
    var n = words(s.name);
    return { from: from, to: to, open: open, key: n.toLowerCase(), name: open ? '' : /^dr\.?\s/i.test(n) ? n : 'Dr. ' + n, relief: !!s.relief, label: words(s.label), type: words(s.type) };
  }
  function staffing(shifts, now, published) {
    var S = (shifts || []).map(shiftSpan).filter(Boolean), named = S.filter(function (x) { return !x.open; }), by = {};
    function onAt(t) { var o = {}; named.forEach(function (x) { if (t >= x.from && t < x.to && (!o[x.key] || x.to > o[x.key].to)) o[x.key] = x; }); return o; }
    var cur = onAt(now);
    Object.keys(cur).forEach(function (k) {      /* one doctor on back-to-back shifts is on until the last of them ends */
      var x = cur[k], until = x.to, more = true;
      while (more) { more = false; named.forEach(function (y) { if (y.key === k && y.from <= until && y.to > until) { until = y.to; more = true; } }); }
      by[k] = { name: x.name, from: x.from, until: until, relief: x.relief, label: x.label, type: x.type };
    });
    var on = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return a.until - b.until || (a.name < b.name ? -1 : 1); });
    /* the next change: the first moment in the next day when someone starts or leaves */
    var times = {}; named.forEach(function (x) { [x.from, x.to].forEach(function (t) { if (t > now && t <= now + DAY) times[t] = 1; }); });
    var next = null;
    Object.keys(times).map(Number).sort(function (a, b) { return a - b; }).some(function (t) {
      var before = onAt(t - 1), after = onAt(t);
      var starts = Object.keys(after).filter(function (k) { return !before[k]; }).map(function (k) { return after[k].name; }).sort();
      var leaves = Object.keys(before).filter(function (k) { return !after[k]; }).map(function (k) { return before[k].name; }).sort();
      if (!starts.length && !leaves.length) return false;
      next = { at: t, starts: starts, leaves: leaves, then: Object.keys(after).length }; return true;
    });
    var opens = S.filter(function (x) { return x.open && x.to > now && x.from <= now + DAY; }).sort(function (a, b) { return a.from - b.from; })
      .map(function (x) { return { from: x.from, to: x.to, now: x.from <= now, label: x.label, type: x.type }; });
    return { published: !!published, on: on, next: next, open: opens, openNow: opens.filter(function (x) { return x.now; }).length };
  }

  /* ── cc14 · now against usual (Daniel: "Each tile compared with a normal day at this hour and weekday, from the last 8 weeks").
     For each of the last eight weeks, the same weekday at the same time on the clock: who was in the building then (arrived, and
     not yet closed in Flow), who was still waiting (arrived, not yet moved to Exam), and the exam waits of everyone who had arrived
     by then that day. A week counts only if Flow already had visits by then. Inpatients have no usual here: that needs every closed
     treatment sheet of eight weeks, and isn't read. ── */
  var WEEKS = 8;
  function usual(visits, now) {
    var V = [], first = Infinity, seenIds = {};
    (visits || []).forEach(function (v) {
      if (!v) return; var id = v._id || v.id; if (id != null) { if (seenIds[id]) return; seenIds[id] = 1; }
      var a = time(v.arrival_time); if (!a) return; if (a < first) first = a;
      var w = typeof v.exam_wait_min === 'number' && v.exam_wait_min >= 0 && v.exam_wait_min < 24 * 60 ? v.exam_wait_min : null;
      V.push({ a: a, seen: time(v.exam_started_at) || (w != null ? a + w * MIN : null), out: time(v.discharged_at), wait: w });
    });
    var d = new Date(now), weeks = 0, b = 0, wt = 0, pool = [];
    for (var k = 1; k <= WEEKS; k++) {
      var t = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7 * k, d.getHours(), d.getMinutes()).getTime();      /* on the wall clock, so a change of clocks doesn't move it */
      var day0 = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7 * k).getTime();
      if (first > t) continue;
      weeks++;
      V.forEach(function (x) {
        if (x.a > t) return;
        if (x.out != null && x.out > t) b++;
        if (x.seen != null ? x.seen > t : x.out != null && x.out > t) wt++;
        if (x.a >= day0 && x.wait != null && (x.seen == null || x.seen <= t)) pool.push(Math.round(x.wait));
      });
    }
    return { weeks: weeks, weekday: d.getDay(), building: weeks ? b / weeks : null, waiting: weeks ? wt / weeks : null, toDoctor: median(pool), seen: pool.length };
  }

  /* ── cc14 · his alerts for the hospital, and what the page already marks. A rule against the figures: a list of what meets it ── */
  var HOSPITAL_KINDS = ['wait', 'room', 'orlate', 'docs'];
  function hm(m) { m = Math.round(m); var h = Math.floor(m / 60); return h ? h + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'; }
  function tm(t) { return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  function notStarted(c) { return ['scheduled', 'preop', 'ready'].indexOf(c.stage) > -1 && c.sched != null; }
  /* f: { b: building, o: orBoard, s: staffing }. Each hit: { id, who (a patient's name, or ''), since, detail, go: [kind, id] } */
  function meets(x, f, now) {
    var out = [];
    if (x.kind === 'wait') f.b.waiting.forEach(function (w) {
      if (w.prio <= x.prio && now - w.at >= x.mins * MIN) out.push({ id: 'v:' + w.id, who: w.name.full, since: w.at + x.mins * MIN, go: ['visit', w.id],
        detail: 'P' + w.prio + ', waiting since ' + tm(w.at) + ' · ' + w.room + ' · ' + (w.doctor ? 'doctor assigned' : 'no doctor yet') });
    });
    else if (x.kind === 'room') { if (f.b.waiting.length > x.count) out.push({ id: 'room', who: '', since: null, go: ['card', 'ccFloorWaiting'], detail: f.b.waiting.length + ' waiting now' + (f.b.longest ? ', the longest since ' + tm(f.b.longest.at) : '') }); }
    else if (x.kind === 'orlate') f.o.cases.forEach(function (c) {
      if (notStarted(c) && now - c.sched >= x.mins * MIN) out.push({ id: 'c:' + c.id, who: c.name.full, since: c.sched + x.mins * MIN, go: ['case', c.id],
        detail: c.proc + ' · booked ' + tm(c.sched) + ' in ' + c.room + ' · ' + c.surgeon + ' · ' + c.label.toLowerCase() });
    });
    else if (x.kind === 'docs') { if (f.s && f.s.published && f.s.on.length < x.count) out.push({ id: 'docs', who: '', since: null, go: ['card', 'ccFloorWho'],
      detail: f.s.on.length ? f.s.on.length + (f.s.on.length === 1 ? ' doctor is on: ' : ' doctors are on: ') + f.s.on.map(function (d) { return d.name; }).join(', ') : 'No doctor is on the schedule right now' }); }
    return out;
  }
  /* what the page already marks, with no rule of his: Flow's own two-hour line, a case past its booking, an open shift running now */
  function marked(f, now) {
    var out = [];
    f.b.waiting.forEach(function (w) { if (w.over) out.push({ key: 'm:wait:' + w.id, kind: 'wait', subject: 'v:' + w.id, who: w.name.full, text: 'Over Flow’s 2 h target', since: w.at + TARGET * MIN, go: ['visit', w.id],
      detail: 'Waiting since ' + tm(w.at) + ' · P' + w.prio + ' · ' + w.room + ' · ' + (w.doctor ? 'doctor assigned' : 'no doctor yet') }); });
    f.o.cases.forEach(function (c) { if (notStarted(c) && now > c.sched + 5 * MIN) out.push({ key: 'm:or:' + c.id, kind: 'orlate', subject: 'c:' + c.id, who: c.name.full, text: 'Past its booked time in ' + c.room, since: c.sched, go: ['case', c.id],
      detail: c.proc + ' · booked ' + tm(c.sched) + ' · ' + c.surgeon + ' · ' + c.label.toLowerCase() }); });
    if (f.s && f.s.published) {
      f.s.open.forEach(function (o) { if (o.now) out.push({ key: 'm:open:' + o.from, kind: 'docs', subject: 'docs', who: '', text: 'An open shift is running with no doctor on it', since: o.from, go: ['card', 'ccFloorWho'], detail: tm(o.from) + ' to ' + tm(o.to) + ({ day: ' · day shift', swing: ' · swing shift', night: ' · overnight' }[o.type] || '') }); });
      if (!f.s.on.length) out.push({ key: 'm:nodoc', kind: 'docs', subject: 'docs', who: '', text: 'No doctor is on the schedule right now', since: null, go: ['card', 'ccFloorWho'], detail: f.s.next && f.s.next.starts.length ? f.s.next.starts.join(' and ') + (f.s.next.starts.length > 1 ? ' start' : ' starts') + ' at ' + tm(f.s.next.at) : 'From the published doctor schedule' });
    }
    return out;
  }

  root.ccFloorCore = { TARGET: TARGET, STAGES: STAGES, WARDS: WARDS, OR_STEPS: OR_STEPS, building: building, toDoctor: toDoctor, wards: wards, orBoard: orBoard, median: median, iso: iso,
    WEEKS: WEEKS, HOSPITAL_KINDS: HOSPITAL_KINDS, shiftSpan: shiftSpan, staffing: staffing, usual: usual, meets: meets, marked: marked, hm: hm };
})(typeof window !== 'undefined' ? window : globalThis);
