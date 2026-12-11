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
  var MIN = 60000, HR = 3600000, TARGET = 120;      /* Flow's: WAIT_ALERT_MIN */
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

  /* ── cc16 (Dec 11 2026) · more of Pravix on Pulse. Daniel: "Do 2 to 7": charges today, code status, where patients are stuck,
     load per doctor, today's ins and outs, rewinding the day. All from records Pulse already listens to. ── */
  var AFTER = STAGES.filter(function (s) { return s !== 'Waiting'; });
  function timeline(v) { return (Array.isArray(v.timeline) ? v.timeline : []).map(function (e) { return e && { label: words(e.label), at: time(e.at) }; }).filter(function (e) { return e && e.at; }).sort(function (a, b) { return a.at - b.at; }); }
  function started(e) { var m = /^(.+) started$/.exec(e.label); return m && STAGES.indexOf(m[1]) > -1 ? m[1] : null; }      /* Flow writes "<Stage> started" at every move */
  /* since when the visit has been in the stage it is in now */
  function stageSince(v) {
    var st = STAGES.indexOf(v.status) > -1 ? v.status : 'Waiting', tl = timeline(v), at = null;
    tl.forEach(function (e) { if (started(e) === st) at = e.at; });
    return at || (st === 'Exam' && time(v.exam_started_at)) || time(v.arrival_time);
  }
  function lastKey(name) { var n = words(name).replace(/^dr\.?\s+/i, '').replace(/-/g, ' '); return n.split(' ').pop().toLowerCase(); }      /* Flow, the sheets and the schedule each write a doctor their own way: the last name is what they share */
  function drName(name) { var l = words(name).replace(/^dr\.?\s+/i, '').replace(/-/g, ' ').split(' ').pop(); return l ? 'Dr. ' + l.charAt(0).toUpperCase() + l.slice(1) : ''; }
  function visitDoctor(v) {
    var ct = isMap(v.care_team) && Array.isArray(v.care_team.assignments) ? v.care_team.assignments.filter(function (a) { return a && a.role === 'primary' && a.status !== 'pending' && a.status !== 'ended' && words(a.staff_name); }) : [];
    var n = ct.length ? ct[ct.length - 1].staff_name : words(v.doctor_id); return n && n !== 'unassigned' ? n : '';
  }

  /* where patients are stuck: everyone past the waiting room, by how long they have been in their stage */
  function stuck(visits, now) {
    var rows = [], by = {};
    (visits || []).forEach(function (v) {
      if (!v || v.is_active !== true || AFTER.indexOf(v.status) < 0) return;
      var since = stageSince(v) || now, w = isMap(v.waiting_on) && words(v.waiting_on.text) ? { text: words(v.waiting_on.text), at: time(v.waiting_on.at) } : null;
      rows.push({ id: v._id || v.id, name: patientOf(v), stage: v.status, since: since, mins: Math.max(0, Math.floor((now - since) / MIN)), room: words(v.room_id), prio: prio(v), waitingOn: w });
    });
    rows.sort(function (a, b) { return a.since - b.since; });
    rows.forEach(function (r) { (by[r.stage] = by[r.stage] || []).push(r.mins); });
    return { n: rows.length, rows: rows, stages: AFTER.map(function (s) { var m = by[s] || []; return { stage: s, n: m.length, median: median(m), longest: m.length ? Math.max.apply(null, m) : null }; }) };
  }

  /* load per doctor: Flow's open visits by their primary doctor, and the inpatient sheets by the doctor on the sheet */
  function load(visits, sheets, staff) {
    var by = {}, none = { visits: 0, inpatients: 0 };
    function row(name) { var k = lastKey(name); return k ? (by[k] || (by[k] = { key: k, name: drName(name), visits: 0, inpatients: 0, on: null, until: null })) : null; }
    (visits || []).forEach(function (v) { if (!v || v.is_active !== true) return; var r = row(visitDoctor(v)); if (r) r.visits++; else none.visits++; });
    (sheets || []).forEach(function (s) { if (!s || s.status !== 'active' || s.board === 'OP') return; var p = isMap(s.patient) ? s.patient : {}, d = words(p.doctor), r = d && d !== '—' ? row(d) : null; if (r) r.inpatients++; else none.inpatients++; });
    if (staff && staff.published) {
      Object.keys(by).forEach(function (k) { by[k].on = false; });
      staff.on.forEach(function (d) { var r = row(d.name); r.on = true; r.until = d.until; });      /* a doctor on with no one yet is still shown */
    }
    var rows = Object.keys(by).map(function (k) { var r = by[k]; r.total = r.visits + r.inpatients; return r; }).sort(function (a, b) { return b.total - a.total || (a.name < b.name ? -1 : 1); });
    return { rows: rows, none: none, max: rows.reduce(function (a, r) { return Math.max(a, r.total); }, 0), known: !!(staff && staff.published) };
  }

  /* code status: Flow's one field (CPR / DNR) for the patients in the building, and the sheet's code for the inpatients */
  function codes(visits, sheets) {
    var b = { CPR: 0, DNR: 0, none: 0, missing: [] }, hsp = { CPR: 0, ALS: 0, BLS: 0, DNR: 0, none: 0, missing: [] };
    (visits || []).forEach(function (v) {
      if (!v || v.is_active !== true) return;
      if (v.resus_pref === 'CPR' || v.resus_pref === 'DNR') b[v.resus_pref]++; else { b.none++; b.missing.push({ id: v._id || v.id, name: patientOf(v), where: STAGES.indexOf(v.status) > -1 ? v.status : 'Waiting' }); }
    });
    (sheets || []).forEach(function (s) {
      if (!s || s.status !== 'active' || s.board === 'OP') return; var p = isMap(s.patient) ? s.patient : {}, c = words(p.code).toUpperCase();
      if (hsp[c] != null && c !== 'NONE') hsp[c]++; else { hsp.none++; hsp.missing.push({ id: s._id, name: { first: words(p.name), last: words(p.last), full: words([p.name, p.last].join(' ')) }, where: words(p.location) || 'Treatment Area' }); }
    });
    return { building: b, hospital: hsp, total: b.CPR + b.DNR + b.none, inpatients: hsp.CPR + hsp.ALS + hsp.BLS + hsp.DNR + hsp.none };
  }

  /* today's ins and outs: who came in, who was admitted, who went home, hour by hour */
  function dayFlow(visits, now) {
    var seen = {}, d0 = new Date(now); d0.setHours(0, 0, 0, 0); d0 = d0.getTime();
    var hrs = [], H = new Date(now).getHours(); for (var i = 0; i <= H; i++) hrs.push({ h: i, in: 0, admitted: 0, home: 0 });
    var o = { arrived: 0, admitted: 0, home: 0, other: 0, here: 0, hours: hrs };
    (visits || []).forEach(function (v) {
      if (!v) return; var id = v._id || v.id; if (id != null) { if (seen[id]) return; seen[id] = 1; }
      var a = time(v.arrival_time), z = time(v.discharged_at);
      if (v.is_active === true) o.here++;
      if (a && a >= d0 && a <= now) { o.arrived++; hrs[new Date(a).getHours()].in++; }
      if (v.is_active !== true && z && z >= d0 && z <= now) {
        var k = v.status === 'Admitted' || v.status === 'Hospitalized' ? 'admitted' : v.status === 'Discharged' ? 'home' : 'other';
        o[k]++; if (k !== 'other') hrs[new Date(z).getHours()][k]++;
      }
    });
    o.busiest = hrs.reduce(function (b, x) { return !b || x.in > b.in ? x : b; }, null);
    return o;
  }

  /* ── rewinding the day: the visits as they stood at a moment. Flow writes when a patient arrived, each move ("<Stage> started"),
     each change of room ("Moved from A to B"), when the exam began and when the visit closed; the rest (priority, who the doctor
     is) is shown as it is now. ── */
  function asOf(visits, t) {
    var out = [], seen = {};
    (visits || []).forEach(function (v) {
      if (!v) return; var id = v._id || v.id; if (id != null) { if (seen[id]) return; seen[id] = 1; }
      var a = time(v.arrival_time); if (!a || a > t) return;
      var z = time(v.discharged_at), closed = v.is_active !== true, gone = closed && (z ? z <= t : true);      /* closed with no time written: not shown as here */
      var tl = timeline(v), st = 'Waiting', room = null, later = null;
      tl.forEach(function (e) {
        var s = started(e), m = /^Moved from (.+) to (.+)$/.exec(e.label);
        if (e.at <= t) { if (s) st = s; if (m) room = m[2]; } else if (m && later == null) later = m[1];
      });
      var ex = time(v.exam_started_at) || (typeof v.exam_wait_min === 'number' ? a + v.exam_wait_min * MIN : null); if (st === 'Waiting' && ex && ex <= t) st = 'Exam';      /* Flow's own wait gives the moment where the time itself wasn't kept */
      var x = Object.assign({}, v, { is_active: !gone, status: gone ? v.status : st, room_id: room != null ? room : later != null ? later : v.room_id, timeline: tl.filter(function (e) { return e.at <= t; }).map(function (e) { return { label: e.label, at: new Date(e.at).toISOString() }; }) });
      if (!(ex && ex <= t)) { x.exam_wait_min = null; x.exam_started_at = null; }
      if (isMap(v.waiting_on) && time(v.waiting_on.at) > t) x.waiting_on = null;
      if (!gone) x.discharged_at = null;
      out.push(x);
    });
    return out;
  }
  /* the OR's cases as they stood: each case at the last step it had reached by then */
  function sheetsAsOf(sheets, t) {
    var day = iso(t);
    return (sheets || []).map(function (s) {
      if (!s || !isMap(s.surgery) || s.surgery.date !== day || s.surgery.status === 'cancelled') return s;
      var c = s.surgery, ev = (Array.isArray(c.events) ? c.events : []).filter(function (e) { return e && at(day, e.t) != null && at(day, e.t) <= t; }).sort(function (a, b) { return a.t - b.t; });
      return Object.assign({}, s, { surgery: Object.assign({}, c, { events: ev, status: ev.length ? ev[ev.length - 1].status : 'scheduled' }) });
    });
  }

  /* ── cc17 · overdue treatments, counted as the Treatment Sheets board counts them (its blocksFor): today's slots of each order
     on an active sheet, minus what its digest or its marks say was charted. A slot is overdue 18 minutes past its time. Orders
     discontinued, continuous, drafts, PRN and the like have no slots; a slot moved is taken at its new time; a slot inside the
     patient's surgery is held, as on the sheet, and one before today's admission doesn't count. ── */
  var FREQ = { q1h: 1, q2h: 2, q4h: 4, q6h: 6, q8h: 8, q12h: 12, q24h: 24, SID: 24, BID: 12, TID: 8, QID: 6 }, NO_SLOTS = ['PRN', 'Continuous', 'Until discontinued', 'Custom'], GRACE = 18;
  var OR_IN = ['in_room', 'anesthesia_started', 'procedure_started', 'closing', 'procedure_finished', 'out_of_room', 'recovery'], OR_DONE = ['recovery_complete', 'out_of_recovery', 'complete'];
  function dkOf(t) { return iso(t).replace(/-/g, ''); }
  function slots(o, id, dk, marks) {
    if (!isMap(o) || o.draft || NO_SLOTS.indexOf(o.freq) > -1 || typeof o.start !== 'number' || !isFinite(o.start)) return [];
    var s0 = time(o.start_at || o.ordered_at), sd = s0 ? dkOf(s0) : null;
    if (sd && dk < sd) return [];
    if (o.freq === 'Once') {
      var d = o.once_done;
      if (isMap(d) && d.dk) return dk === sd || dk === d.dk ? [o.start] : [];
      var charted = Object.keys(marks).some(function (k) { return marks[k] && marks[k].status && k.indexOf('_' + id + '_') === 8; });
      return !sd || dk === sd || !charted ? [o.start] : [];
    }
    var step = FREQ[o.freq] || 24, out = [], h = sd && dk === sd ? o.start : ((o.start % step) + step) % step;
    for (; h < 24; h += step) out.push(h);
    return out;
  }
  function surgeryHold(s, dk, nowMin) {      /* the sheet's sgWin: from 15 minutes before the patient is in the room until recovery is over */
    var c = s.surgery; if (!isMap(c) || String(c.date || '').replace(/-/g, '') !== dk || c.status === 'cancelled') return null;
    var ev = function (k) { var e = (Array.isArray(c.events) ? c.events : []).filter(function (x) { return x && x.status === k; })[0]; return e && typeof e.t === 'number' ? e.t : null; };
    var a = ev('in_room'); if (a == null) return null;
    var b = null; OR_DONE.forEach(function (k) { var t = ev(k); if (t != null && (b == null || t < b)) b = t; });
    if (b == null && OR_IN.indexOf(c.status) < 0) b = ev('out_of_room');
    return function (t) { return t < a - 15 ? t : b == null ? (t <= nowMin + GRACE ? null : t) : t <= b ? b : t; };
  }
  function overdue(sheets, now) {
    var dk = dkOf(now), mid = new Date(now); mid.setHours(0, 0, 0, 0); mid = mid.getTime();
    var nowMin = (now - mid) / MIN, o = { total: 0, late2: 0, sheets: 0, checked: 0, wards: [], rows: [] }, by = {};
    (sheets || []).forEach(function (s) {
      if (!s || s.status !== 'active' || !isMap(s.orders)) return;
      o.checked++;
      var marks = {}, dg = s.digest;
      if (isMap(dg) && dg.dk === dk && isMap(dg.done)) Object.keys(dg.done).forEach(function (k) { marks[dk + '_' + k] = { status: 'done' }; });
      if (isMap(s.marks)) Object.keys(s.marks).forEach(function (k) { if (s.marks[k]) marks[k] = s.marks[k]; });
      var adm = time(s.admitted_at || s.created_at), from = adm && dkOf(adm) === dk ? Math.floor((adm - mid) / HR) * 60 : -1, hold = surgeryHold(s, dk, nowMin), items = [];
      Object.keys(s.orders).forEach(function (id) {
        var ord = s.orders[id]; if (!isMap(ord) || ord.dc || ord.cont) return;
        slots(ord, id, dk, marks).forEach(function (hr) {
          var key = dk + '_' + id + '_' + 60 * hr, m = marks[key]; if (m && m.status) return;
          var t = isMap(ord.moves) && ord.moves[dk + '_' + 60 * hr] != null ? +ord.moves[dk + '_' + 60 * hr] : 60 * hr;
          if (!isFinite(t) || Math.floor(t / 60) * 60 < from) return;
          if (hold) { t = hold(t); if (t == null) return; }
          if (t < nowMin - GRACE) items.push({ name: words(ord.name) || 'Treatment', at: mid + t * MIN, late: nowMin - t });
        });
      });
      if (!items.length) return;
      items.sort(function (a, b) { return a.at - b.at; });
      var p = isMap(s.patient) ? s.patient : {}, w = s.board === 'OP' ? 'Outpatients' : words(p.location) || 'Treatment Area', l2 = items.filter(function (i) { return i.late > 120; }).length;
      o.rows.push({ id: s._id, name: { full: words([p.name, p.last].join(' ')) }, ward: w, doctor: words(p.doctor), n: items.length, late2: l2, oldest: items[0].at, items: items });
      o.total += items.length; o.late2 += l2; o.sheets++;
      var g = by[w] = by[w] || { name: w, n: 0, patients: 0, oldest: items[0].at };
      g.n += items.length; g.patients++; g.oldest = Math.min(g.oldest, items[0].at);
    });
    o.rows.sort(function (a, b) { return a.oldest - b.oldest || b.n - a.n; });
    o.wards = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.n - a.n || (a.name < b.name ? -1 : 1); });
    return o;
  }

  /* ── cc18 · the ultrasound queue, as Pravix Ultrasound keeps it on Flow's visit (visit.ultrasound): a case is open until it
     is completed or the patient leaves (on Rounds, while the admission is open; admitted and not on Rounds, 48 hours). Waiting
     is ready, next or accepted, in the queue's own order; scanning is in progress; a request still being filled in while the
     patient sits in Flow's Ultrasound column needs information. Past 45 minutes a wait is marked, as Ultrasound marks it. ── */
  var US_WAIT = 45;
  function usEff(u) { return u.requestStatus || (u.status === 'requested' ? 'ready' : 'incomplete'); }
  function usOpen(v, now) {
    if (v.is_active === true) return true;
    if (v.status !== 'Admitted' && v.status !== 'Hospitalized') return false;
    if (isMap(v.rounds)) return !v.rounds.outcome;
    var t = time(v.discharged_at || v.completed_at); return !!t && now - t < 48 * HR;
  }
  function ultrasound(visits, now) {
    var seen = {}, wait = [], scan = [], info = [], done = [], crit = [];
    (visits || []).forEach(function (v) {
      if (!v || !isMap(v.ultrasound)) return;
      var id = v._id || v.id; if (seen[id]) return; seen[id] = 1;
      var u = v.ultrasound, e = usEff(u), req = time(u.requestedAt) || time(u.createdAt), row = { id: id, name: patientOf(v), prio: prio(v), at: req };
      var fin = time(u.completedAt);
      if (fin && iso(fin) === iso(now)) { done.push(row); row.fin = fin; row.waited = req && time(u.startedAt) ? Math.max(0, Math.round((time(u.startedAt) - req) / MIN)) : null; }
      if (u.criticalFinding && !u.critSeenAt && fin && now - fin < 24 * HR) { row.by = words(u.performingDoctor); crit.push(row); }
      if (e === 'completed' || !usOpen(v, now)) return;
      if (['ready', 'next', 'accepted'].indexOf(e) > -1 && req) {
        row.pos = typeof u.queuePosition === 'number' ? u.queuePosition : null; row.mins = Math.max(0, Math.floor((now - req) / MIN));
        row.accepted = e === 'accepted' ? drName(u.acceptedBy) || 'a doctor' : ''; row.over = row.mins >= US_WAIT; wait.push(row);
      } else if (e === 'in_progress') { row.start = time(u.startedAt) || req || now; row.by = drName(u.performingDoctor); scan.push(row); }
      else if (e === 'incomplete' && v.status === 'Ultrasound') info.push(row);
    });
    wait.sort(function (a, b) { var na = a.pos != null, nb = b.pos != null; return na && nb ? a.pos - b.pos : na ? -1 : nb ? 1 : a.at - b.at; });
    var w = done.map(function (r) { return r.waited; }).filter(function (m) { return m != null; });
    return { wait: wait, scan: scan, info: info, done: done.length, median: median(w), crit: crit, over: wait.filter(function (r) { return r.over; }).length, longest: wait.reduce(function (a, r) { return Math.max(a, r.mins); }, 0) };
  }

  /* ── cc18 · Rounds, as Pravix Rounds keeps it on the visit (visit.rounds): the census is every open admission of clinical
     kind (boarding, shelter and other holds are counted apart); a patient is rounded on when Rounds holds a review for this
     shift. The rounds day starts at 5 AM; morning is 5 AM to 1 PM, evening 1 PM to 9 PM, overnight 9 PM to 5 AM. ── */
  var ACUITY = ['critical', 'attention', 'stable', 'discharge'];
  function roundsShift(now) { var h = new Date(now).getHours(); return h >= 5 && h < 13 ? 'morning' : h >= 13 && h < 21 ? 'evening' : 'overnight'; }
  function roundsKey(now) { return iso(now - 5 * HR) + ':' + roundsShift(now); }
  function shiftStart(now) { var d = new Date(now), h = d.getHours(); d.setMinutes(0, 0, 0); d.setHours(h >= 5 && h < 13 ? 5 : h >= 13 && h < 21 ? 13 : 21); if (h < 5) d.setDate(d.getDate() - 1); return d.getTime(); }
  function rounds(visits, now) {
    var key = roundsKey(now), rows = [], holds = 0;
    (visits || []).forEach(function (v) {
      if (!v || !isMap(v.rounds) || v.rounds.outcome || (v.status !== 'Admitted' && v.status !== 'Hospitalized')) return;
      var r = v.rounds; if ((r.admitType || 'clinical') !== 'clinical') { holds++; return; }
      var rev = isMap(r.review) ? r.review : {}, mine = isMap(rev[key]) ? rev[key] : null, last = null;
      Object.keys(rev).forEach(function (k) { var x = rev[k], t = isMap(x) ? time(x.at) : null; if (t && (!last || t > last.at)) last = { at: t, by: words(x.by) }; });
      var care = Array.isArray(r.care) ? r.care.filter(function (c) { return c && words(c.name); }) : [];
      rows.push({ id: v._id || v.id, name: patientOf(v), loc: words(r.location) || words(v.room_id) || 'Not set', acuity: ACUITY.indexOf(r.acuity) > -1 ? r.acuity : 'stable',
        newAdmit: !!r.newAdmit, doctor: drName(visitDoctor(v) || (care.length ? care[care.length - 1].name : '')), done: mine ? { at: time(mine.at), by: words(mine.by) } : null, last: last });
    });
    var todo = rows.filter(function (r) { return !r.done; }).sort(function (a, b) { return ACUITY.indexOf(a.acuity) - ACUITY.indexOf(b.acuity) || (b.newAdmit - a.newAdmit) || ((a.last ? a.last.at : 0) - (b.last ? b.last.at : 0)); });
    return { shift: roundsShift(now), since: shiftStart(now), total: rows.length, done: rows.length - todo.length, todo: todo, holds: holds,
      critical: todo.filter(function (r) { return r.acuity === 'critical'; }).length };
  }

  /* ── cc18 · client check-in: what clients sent from the check-in tablet or their phone (client_intakes) that the front desk
     hasn't taken onto Flow's board or dismissed yet; flagged for urgent review, or a possible toxin, first, then the oldest. ── */
  function checkins(docs, now) {
    var rows = [], today = 0;
    (docs || []).forEach(function (d) {
      var r = d && isMap(d.record) ? d.record : d; if (!isMap(r)) return;
      var at = time(r.submittedAt || d.submittedAt); if (at && iso(at) === iso(now)) today++;
      if (r.status === 'completed' || r.status === 'dismissed') return;
      var p = isMap(r.patient) ? r.patient : {}, c = isMap(r.client) ? r.client : {}, flag = !!(isMap(r.urgentReview) && r.urgentReview.flagged), tox = !!r.toxinWorkflow;
      rows.push({ id: r.id || d._id, pet: words(p.name) || 'Unnamed', species: words(p.speciesDisplay || p.species), owner: words(c.last), at: at || now,
        mins: at ? Math.max(0, Math.floor((now - at) / MIN)) : 0, flag: flag || tox, why: tox ? 'Possible toxin' : flag ? 'Flagged for urgent review' : '' });
    });
    rows.sort(function (a, b) { return (b.flag - a.flag) || a.at - b.at; });
    return { rows: rows, today: today, flagged: rows.filter(function (r) { return r.flag; }).length };
  }

  /* ── cc19 · stock running low: the summary Kura saves for Pulse (kura/{hospital}/meta/pulse, kura/src/web/pulse-summary.js).
     Kura works its stock out with its own engine; Pulse shows what Kura last saved, and how long ago. ── */
  function stock(doc, now) {
    if (!isMap(doc) || !Array.isArray(doc.low)) return { known: false };
    var at = time(doc.at), rows = doc.low.filter(isMap).map(function (r) {
      return { item: words(r.item), loc: words(r.location), unit: words(r.unit), available: typeof r.available === 'number' ? r.available : 0,
        reorder: typeof r.reorder_point === 'number' ? r.reorder_point : typeof r.minimum === 'number' ? r.minimum : null, out: !!r.out, critical: !!r.critical };
    }).filter(function (r) { return r.item; });
    return { known: true, at: at, stale: !!at && now - at > 24 * HR, rows: rows, count: typeof doc.count === 'number' ? doc.count : rows.length,
      out: typeof doc.out === 'number' ? doc.out : rows.filter(function (r) { return r.out; }).length };
  }

  /* ── cc19 · interns on today, as the SGVP page works it out: the block today falls in, each intern's service in it (the
     program's grid as an admin last saved it, else the one on the page), a phase (orientation, shadow rotations, not assigned
     yet), approved time off, a VCA holiday they picked off, an away placement; and today's ER shift from the intern schedule
     (sched_months: "7AM–6PM · BK"). program: command/program.js. ── */
  function dk(d) { return iso(d); }
  function within(day, a, b) { return day >= a && day < b; }
  function erShifts(days, now) {
    var d = isMap(days) ? days[String(new Date(now).getDate())] : null, out = {};
    (isMap(d) && Array.isArray(d.lines) ? d.lines : []).forEach(function (l) {
      var m = String(l).split('·'); if (m.length < 2) return;
      var hours = words(m[0]).replace(/(\d)(AM|PM)/gi, '$1 $2').replace(/\s*[–-]\s*/, ' – ');
      words(m.slice(1).join('·')).split(/\s*(?:&|,|\/|and)\s*/).forEach(function (k) { k = words(k).toUpperCase(); if (/^[A-Z]{2,3}$/.test(k)) out[k] = hours; });
    });
    return out;
  }
  function interns(P, grid, timeoff, holOff, days, now) {
    if (!isMap(P) || !Array.isArray(P.periods)) return { known: false };
    var day = dk(now), G = isMap(grid) ? grid : P.grid || {}, svcName = {}, order = {};
    (P.services || []).forEach(function (s, i) { svcName[s.id] = s.name; order[s.id] = i; });
    var period = P.periods.filter(function (p) { return within(day, p.start, p.end); })[0] || null;
    var hol = (P.holidays || []).filter(function (h) { return h.date === day; })[0] || null, off = isMap(holOff) && Array.isArray(holOff[day]) ? holOff[day] : [];
    var er = erShifts(days, now), rows = [], liu = [];
    (P.groups || []).forEach(function (g) {
      (g.interns || []).forEach(function (k) {
        if (day < g.start || day > g.end) return;
        var r = { k: k, name: (P.names || {})[k] || k, group: g.name, what: '', where: '', off: '', svc: null, er: er[k] || '' };
        var ph = (g.phases || []).filter(function (x) { return day >= x.start && day <= x.end; })[0];
        if (ph) r.what = ph.label;
        else if (period && g.blocks.indexOf(period.start) > -1) {
          Object.keys(G).forEach(function (s) { var on = String((G[s] || {})[period.start] || '').split('|').map(words); if (on.indexOf(k) > -1) r.svc = s; });
          r.what = r.svc ? svcName[r.svc] || r.svc : 'No rotation set';
          var pl = r.svc ? (P.placements || []).filter(function (x) { return x.svc === r.svc && x.start === period.start && x.init === k; })[0] : null;
          if (pl) r.where = pl.title + (pl.site ? ' at ' + pl.site : '');
        } else r.what = 'Between blocks';
        var t = (Array.isArray(timeoff) ? timeoff : []).filter(function (e) { return isMap(e) && e.status === 'approved' && e.k === k && e.start <= day && day <= (e.end || e.start); })[0];
        if (t) r.off = { vacation: 'Vacation', ce: 'CE', interview: 'Interview' }[t.type] || 'Time off';
        else if (hol && off.indexOf(k) > -1) r.off = hol.name;
        rows.push(r);
      });
    });
    if (period) Object.keys(G).forEach(function (s) { String((G[s] || {})[period.start] || '').split('|').map(words).forEach(function (k) { if (k === 'LIU') liu.push(svcName[s] || s); }); });
    rows.sort(function (a, b) { return (!!a.off - !!b.off) || ((a.svc in order ? order[a.svc] : 99) - (b.svc in order ? order[b.svc] : 99)) || (a.name < b.name ? -1 : 1); });
    return { known: true, period: period, holiday: hol ? hol.name : '', rows: rows, on: rows.filter(function (r) { return !r.off; }).length, liu: liu };
  }

  /* ── cc20 · money in the building: each patient's estimate, charges so far and deposit, as Treatment Sheets keeps them on the
     sheet (sheet.estimate: low, high, current, deposit) and Rounds keeps them on the visit (rounds.auth), which the two apps
     keep the same; the sheet's is used, Rounds' when there is no sheet. Charges are measured against the LOW end (the hospital's
     rule: stay near the low end; the owner is responsible up to the high end). Close is 80% of the low end, as Rounds marks it.
     Authorized hours are Rounds': the hours approved, counted from admission; running out within 12 hours, as Rounds says. ── */
  var AUTH_SOON = 12;
  function numOr(v) { return v == null || v === '' || !isFinite(+v) ? null : +v; }
  function estOfSheet(s) { var e = s.estimate; if (!isMap(e) || !(+e.high > 0)) return null; return { low: +e.low > 0 ? +e.low : Math.round(+e.high * 0.8), high: +e.high, cur: numOr(e.current) || 0, dep: numOr(e.deposit), at: time(e.updated_at) }; }
  function estOfVisit(v) { var a = isMap(v.rounds) ? v.rounds.auth : null; if (!isMap(a) || !(+a.estimate > 0)) return null; return { low: +a.estimateLow > 0 ? +a.estimateLow : Math.round(+a.estimate * 0.8), high: +a.estimate, cur: numOr(a.bill) || 0, dep: numOr(a.deposited), at: null }; }
  function inHouse(sheets, census, now) {
    var by = {}, used = {}, rows = [];
    (census || []).forEach(function (v) { if (v) by[String(v._id || v.id)] = v; });
    function row(id, name, ward, doctor, e, v, ip) {
      var r = { id: id, name: name, ward: ward, doctor: doctor, est: e, tone: '', exposure: 0, owner: null, auth: null, ip: ip };
      if (e) { r.tone = e.cur > e.high ? 'high' : e.cur >= e.low ? 'low' : e.cur >= e.low * 0.8 ? 'near' : ''; r.exposure = Math.max(0, e.cur - (e.dep || 0)); r.pct = e.low > 0 ? e.cur / e.low : 0; }
      var rd = v && isMap(v.rounds) && !v.rounds.outcome ? v.rounds : null;
      if (rd) {
        var adm = time(rd.admittedAt), c = isMap(rd.comms) ? rd.comms : {}, last = time(c.lastAt), every = typeof c.intervalH === 'number' ? c.intervalH : 12, ref = last || adm;
        if (ref) r.owner = { last: last, overdue: now - ref > every * HR };
        var a = isMap(rd.auth) ? rd.auth : null, total = a && Array.isArray(a.hours) ? a.hours.reduce(function (n, x) { return n + (+(x && x.h) || 0); }, 0) : 0;
        if (total && adm) { var left = total - (now - adm) / HR; r.auth = { total: total, left: left, ends: adm + total * HR, status: left < 0 ? 'over' : left <= AUTH_SOON ? 'soon' : 'ok' }; }
      }
      rows.push(r);
    }
    (sheets || []).forEach(function (s) {
      if (!s || s.status !== 'active') return;
      var p = isMap(s.patient) ? s.patient : {}, vid = String(s.visit_id || String(s._id || '').replace(/^v_/, '')), v = by[vid] || null; if (v) used[vid] = 1;
      row(s._id, words([p.name, p.last].join(' ')), s.board === 'OP' ? 'Outpatients' : words(p.location) || 'Treatment Area', drName(p.doctor && p.doctor !== '—' ? p.doctor : ''), estOfSheet(s) || (v ? estOfVisit(v) : null), v, s.board !== 'OP');
    });
    (census || []).forEach(function (v) {
      var id = String(v._id || v.id); if (used[id] || !isMap(v.rounds) || v.rounds.outcome || (v.status !== 'Admitted' && v.status !== 'Hospitalized')) return;
      row(id, patientOf(v).full, words(v.rounds.location) || 'Not set', drName(visitDoctor(v)), estOfVisit(v), v, true);
    });
    var est = rows.filter(function (r) { return r.est; }), rank = { high: 0, low: 1, near: 2 };
    return {
      n: rows.length, withEst: est.length, noEst: rows.filter(function (r) { return !r.est && r.ip; }).length, noDep: est.filter(function (r) { return r.est.dep == null; }).length,
      charges: est.reduce(function (n, r) { return n + r.est.cur; }, 0), deposits: est.reduce(function (n, r) { return n + (r.est.dep || 0); }, 0), exposure: est.reduce(function (n, r) { return n + r.exposure; }, 0),
      over: est.filter(function (r) { return r.tone; }).sort(function (a, b) { return rank[a.tone] - rank[b.tone] || b.pct - a.pct; }),
      risk: est.filter(function (r) { return r.exposure > 0; }).sort(function (a, b) { return b.exposure - a.exposure; }),
      auth: rows.filter(function (r) { return r.auth && r.auth.status !== 'ok'; }).sort(function (a, b) { return a.auth.left - b.auth.left; }),
      authN: rows.filter(function (r) { return r.auth; }).length
    };
  }

  root.ccFloorCore = { TARGET: TARGET, STAGES: STAGES, WARDS: WARDS, OR_STEPS: OR_STEPS, building: building, toDoctor: toDoctor, wards: wards, orBoard: orBoard, median: median, iso: iso,
    WEEKS: WEEKS, HOSPITAL_KINDS: HOSPITAL_KINDS, shiftSpan: shiftSpan, staffing: staffing, usual: usual, meets: meets, marked: marked, hm: hm,
    stageSince: stageSince, stuck: stuck, load: load, codes: codes, dayFlow: dayFlow, asOf: asOf, sheetsAsOf: sheetsAsOf, lastKey: lastKey, overdue: overdue, ultrasound: ultrasound, rounds: rounds, roundsKey: roundsKey, checkins: checkins, stock: stock, interns: interns, erShifts: erShifts, inHouse: inHouse };
})(typeof window !== 'undefined' ? window : globalThis);
