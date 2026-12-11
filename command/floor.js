/* Pravix Command Center · Pulse: the hospital now (cc13, Dec 10 2026).
   Daniel: "The rest of Pulse (the hospital live). Who's in the waiting room and for how long, time from arrival to a doctor,
   patients in hospital by ward, and the OR board. Pulse only shows anesthesia today, and this would make it a full picture of
   the hospital right now."
   Pulse draws these at its top; the arithmetic is command/floor-core.js.

   What it reads, from sign-in to sign-out, as each app saves (nothing is written, and no rule changed: the owner may already
   read all of it):
   - visits      tenant_id ==, is_active == true       the patients in the building (Flow's own open board)
   - visits      tenant_id ==, last_at >= today         everyone today, for the time to a doctor; the same question Flow asks,
                                                        which needs the index visits: tenant_id ↑, last_at ↑. Without it, the
                                                        figure counts only the patients still in the building, and says so.
   - sheets      tenant_id ==, status == active         the inpatients by ward, and today's OR cases (the question Pravix OR and
                                                        Treatment Sheets ask)
   Patients are named, as on the rest of Pulse; on the wall with initials only, the same initials.

   cc14 (Dec 10 2026), Daniel: "Add the first four" (the attention list, alerts for the whole hospital, who's on now, now against
   usual). Two more things are read, and still nothing is written:
   - dsched_pub  the months of yesterday, today, tomorrow  the published doctor schedule, listened to from sign-in: who is on
   - visits      the last eight weeks, once a day           through command/now.js (shared with Insights' Tonight), the first
                                                        time Pulse is looked at: what is usual at this time on this weekday */
(function () {
  'use strict';
  var F = window.ccFloorCore, K = null, MIN = 60000, HR = 60 * MIN;
  var st = blank();
  function blank() { return { open: null, today: null, sheets: null, census: null, intakes: null, kura: null, cgrid: null, ctoff: null, choff: null, smonth: null, smonthKey: '', smonthOff: null, offs: [], fail: {}, note: '', day: '', changed: null, at: null,
    sched: {}, schedKeys: '', schedOffs: [], hist: null, histDay: '', histBusy: false, histFail: '', met: {}, five: 0, rw: null }; }
  function code(e) { return String((e && e.code) || ''); }
  function rows(q) { var out = []; q.forEach(function (d) { var x = d.data() || {}; x._id = d.id; out.push(x); }); return out; }
  var moneyFn = null;      /* cc20: the Money section looks again when the sheets or the census change */
  function changed() { st.at = new Date(); if (st.changed) st.changed(); if (moneyFn) { try { moneyFn(); } catch (e) {} } }
  function refused(part) { return function (e) {
    if (part === 'today' && /failed-precondition/.test(code(e))) { st.today = []; st.note = 'index'; changed(); return; }
    if (part === 'census' && /failed-precondition/.test(code(e))) { st.census = []; st.fail.census = 'index'; changed(); return; }
    st.fail[part] = /permission-denied/.test(code(e)) ? 'refused' : 'offline'; if (st[part] === null) st[part] = []; changed();
  }; }
  function startOfToday() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function listenToday() {
    var T = K.hospital.id, d0 = startOfToday();
    st.day = F.iso(d0); st.note = '';
    return K.db.collection('visits').where('tenant_id', '==', T).where('last_at', '>=', d0.toISOString()).onSnapshot(function (q) { st.today = rows(q); delete st.fail.today; changed(); }, refused('today'));
  }
  function start(kit, onChange) {
    K = kit; st.changed = onChange; if (st.offs.length || !F) return;
    var T = K.hospital.id, db = K.db;
    st.offs.push(db.collection('visits').where('tenant_id', '==', T).where('is_active', '==', true).onSnapshot(function (q) { st.open = rows(q); delete st.fail.open; changed(); }, refused('open')));
    st.offs.push(db.collection('sheets').where('tenant_id', '==', T).where('status', '==', 'active').onSnapshot(function (q) { st.sheets = rows(q); delete st.fail.sheets; changed(); }, refused('sheets')));
    /* cc18: Rounds' census (every admission still open on Rounds) and what clients sent from check-in */
    st.offs.push(db.collection('visits').where('tenant_id', '==', T).where('rounds.outcome', '==', null).onSnapshot(function (q) { st.census = rows(q); delete st.fail.census; changed(); }, refused('census')));
    st.offs.push(db.collection('client_intakes').where('tenant_id', '==', T).onSnapshot(function (q) { st.intakes = rows(q); delete st.fail.intakes; changed(); }, refused('intakes')));
    /* cc19: what Kura last saved about stock running low, and the intern program's live parts (an admin's moves, time off, holidays picked off) */
    st.offs.push(db.collection('kura').doc(T).collection('meta').doc('pulse').onSnapshot(function (d) { st.kura = d.exists ? d.data() || {} : {}; delete st.fail.kura; changed(); }, refused('kura')));
    [['grid', 'cgrid', function (x) { return x.gridByDate || null; }], ['timeoff', 'ctoff', function (x) { return x.entries || []; }], ['holidays', 'choff', function (x) { return x.off || {}; }]].forEach(function (c) {
      st.offs.push(db.collection('curriculum').doc(c[0]).onSnapshot(function (d) { st[c[1]] = d.exists ? c[2](d.data() || {}) : c[1] === 'cgrid' ? false : c[2]({}); delete st.fail[c[1]]; changed(); }, refused(c[1])));
    });
    listenMonth();
    st.todayOff = listenToday();
    listenSchedule();
  }
  /* cc19: the intern schedule's month (sched_months/{year}_{month from 0}, as the Scheduling page names it): today's ER shifts */
  function listenMonth() {
    var n = new Date(), key = n.getFullYear() + '_' + n.getMonth(); if (key === st.smonthKey) return;
    if (st.smonthOff) { try { st.smonthOff(); } catch (e) {} }
    st.smonthKey = key; st.smonth = null;
    st.smonthOff = K.db.collection('sched_months').doc(key).onSnapshot(function (d) { st.smonth = d.exists ? (d.data() || {}).days || {} : {}; changed(); }, function () { st.smonth = {}; changed(); });
  }
  function stop() { if (st.smonthOff) { try { st.smonthOff(); } catch (e) {} } endRewind(true); st.offs.concat(st.schedOffs).forEach(function (f) { try { f(); } catch (e) {} }); if (st.todayOff) { try { st.todayOff(); } catch (e) {} } st = blank(); }
  /* a new day: today's question starts again from midnight, and the schedule's months are looked at again */
  function tick() {
    if (!K || !st.todayOff) return;
    if (st.rw) { if (K.view() !== 'pulse' || (K.wall && K.wall())) endRewind(true); else if (!st.rw.play) st.rw.grow(); }      /* cc16: leaving Pulse ends a rewind */
    if (F.iso(new Date()) !== st.day) { try { st.todayOff(); } catch (e) {} st.today = null; st.todayOff = listenToday(); listenSchedule(); listenMonth(); }
    var five = Math.floor(Date.now() / (5 * MIN)); if (st.five && five !== st.five && st.changed) st.changed();      /* what is usual moves with the clock: looked at again every five minutes */
    st.five = five;
  }

  /* cc14 · the published doctor schedule: the months of yesterday, today and tomorrow (a night shift crosses midnight, and the
     month's end), each listened to, so a schedule published again during the day shows at once */
  function monthKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function listenSchedule() {
    var n = new Date(), keys = {}; [-1, 0, 1].forEach(function (k) { keys[monthKey(new Date(n.getFullYear(), n.getMonth(), n.getDate() + k))] = 1; });
    var list = Object.keys(keys).sort(); if (list.join() === st.schedKeys) return;
    st.schedOffs.forEach(function (f) { try { f(); } catch (e) {} }); st.schedOffs = []; st.schedKeys = list.join(); st.sched = {};
    list.forEach(function (m) {
      try {
        st.schedOffs.push(K.db.collection('dsched_pub').doc(m).onSnapshot(function (d) {
          var x = null; try { x = d.exists ? JSON.parse((d.data() || {}).shifts) : null; } catch (e) { x = null; }
          st.sched[m] = Array.isArray(x) ? x : false; delete st.fail.sched; changed();      /* false: that month isn't published */
        }, function (e) { st.sched[m] = false; st.fail.sched = /permission-denied/.test(code(e)) ? 'refused' : 'offline'; changed(); }));
      } catch (e) { st.sched[m] = false; }
    });
  }
  function staff(now) {
    var keys = st.schedKeys ? st.schedKeys.split(',') : []; if (!keys.length || keys.some(function (m) { return st.sched[m] === undefined; })) return null;      /* not read yet */
    var shifts = []; keys.forEach(function (m) { if (st.sched[m]) shifts = shifts.concat(st.sched[m]); });
    return F.staffing(shifts, now, !!st.sched[monthKey(new Date(now))]);
  }
  /* cc14 · what is usual: the last eight weeks of visits, read once a day with Insights' forecast (command/now.js), the first time
     Pulse is looked at */
  function loadUsual() {
    var day = F.iso(new Date()); if (!window.ccNow || !window.ccNow.history || st.histBusy || st.histDay === day) return;
    st.histBusy = true;
    window.ccNow.history(K).then(function (H) { st.hist = H.visits; st.histDay = day; st.histBusy = false; st.histFail = ''; changed(); },
      function (e) { st.histDay = day; st.histBusy = false; st.histFail = /permission-denied/.test(code(e)) ? 'refused' : 'offline'; changed(); });
  }

  /* ── the figures, worked out once per drawing ── */
  function figures(now, live) {
    if (st.open === null || st.sheets === null) return null;
    var visits = (st.today || []).concat(st.open || []), open = st.open, sheets = st.sheets, rw = !live && st.rw ? st.rw.at : 0;
    if (rw) { now = rw; visits = F.asOf(visits.concat(st.hist || []), now);      /* yesterday evening comes from the eight weeks already read */
      open = visits.filter(function (v) { return v.is_active === true; }); sheets = F.sheetsAsOf(st.sheets, now); }      /* cc16: the day rewound to a moment */
    var s = staff(now);
    return { now: now, rw: !!rw, b: F.building(open, now), d: F.toDoctor(visits, now), w: F.wards(st.sheets), o: F.orBoard(sheets, now), partial: st.note === 'index' || st.today === null,
      s: s, u: st.hist ? F.usual(st.hist, now) : null,
      k: F.stuck(open, now), l: rw ? null : F.load(open, st.sheets, s), c: rw ? null : F.codes(open, st.sheets), t: F.dayFlow(visits, now), x: rw ? null : F.overdue(st.sheets, now),
      us: rw ? null : F.ultrasound((st.open || []).concat(st.census || [], st.today || []), now), rd: rw || st.census === null ? null : F.rounds(st.census, now), ci: rw || st.intakes === null ? null : F.checkins(st.intakes, now),
      sk: rw || st.kura === null ? null : F.stock(st.kura, now), iv: rw || st.cgrid === null && !st.fail.cgrid ? null : F.interns(window.ccProgram, st.cgrid || null, st.ctoff || [], st.choff || {}, st.smonth || {}, now) };
  }
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  /* one more line on a tile: what the same figure usually is at this time on this weekday */
  function usualLine(id, U, value, minutes) {
    if (!U || !U.weeks || value == null) return null;
    var n = minutes ? mins(value) : value > 0 && value < 0.5 ? 'under 1' : String(Math.round(value)), day = DAYS[U.weekday];
    return K.h('span', { class: 'cc-stat-usual', id: id, text: U.weeks > 1 ? 'Usually ' + n + (minutes ? ' by' : ' at') + ' this time on a ' + day : n + (minutes ? ' by' : ' at') + ' this time last ' + day });
  }
  function mins(m) { if (m == null) return '—'; m = Math.round(m); var h = Math.floor(m / 60); return h ? h + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'; }
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }

  /* the tiles at the top of Pulse: the building, the waiting room, time to a doctor, the wards */
  function tiles(P, now) {
    var h = K.h, f = figures(now);
    loadUsual(); if (f) now = f.now;
    if (!f) return h('div', { class: 'cc-card cc-empty', id: 'ccFloorLoading', role: 'status', text: 'Connecting to Flow and Treatment Sheets…' });
    var U = f.u;
    var stages = F.STAGES.filter(function (s) { return s !== 'Waiting' && f.b.stages[s]; }).map(function (s) { return f.b.stages[s] + ' in ' + s.toLowerCase(); });
    var wl = f.w.wards.filter(function (w) { return w.n; }).map(function (w) { return w.name + ' ' + w.n; });
    return h('div', { class: 'cc-ins-tiles is-four', id: 'ccFloorTiles' }, [
      P.tile('ccFloorIn', 'In the building', String(f.b.total), f.b.total ? [f.b.stages.Waiting + ' waiting'].concat(stages).join(' · ') : 'No open visits in Flow', true, usualLine('ccFloorInU', U, U && U.building)),
      P.tile('ccFloorWait', 'Waiting room', String(f.b.waiting.length), f.b.longest ? 'Longest ' + mins(f.b.longest.mins) + ', P' + f.b.longest.prio : 'No one waiting', false, usualLine('ccFloorWaitU', U, U && U.waiting)),
      P.tile('ccFloorDoc', 'Arrival to a doctor', f.d.median == null ? '—' : String(f.d.median), f.d.n ? 'Median minutes, ' + plural(f.d.n, 'patient', 'patients') + ' seen today' : 'No one seen yet today', false, usualLine('ccFloorDocU', U, U && U.toDoctor, true)),
      f.rw ? P.tile('ccFloorWards', 'In hospital', '—', 'The wards aren’t kept by the hour') : P.tile('ccFloorWards', 'In hospital', String(f.w.total), wl.length ? wl.join(' · ') : 'No inpatient sheets open')
    ]);
  }

  /* ── the waiting room: Flow's order, how long each has waited, and Flow's own two-hour line ── */
  function waitingCard(f, P, now) {
    var h = K.h, list = f.b.waiting, shown = list.slice(0, 12);
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorWaiting', 'aria-labelledby': 'ccFloorWaitingH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorWaitingH', text: 'Waiting room' }), h('p', { class: 'cc-note', text: list.length ? 'Most urgent first, as Flow orders them' : 'No one is waiting' })]),
      list.length ? h('ol', { class: 'cc-fl-list' }, shown.map(function (w) {
        return h('li', { class: 'cc-fl-wait' + (w.over ? ' is-over' : ''), 'data-visit': w.id }, [
          h('span', { class: 'cc-fl-prio is-p' + w.prio, title: 'Priority ' + w.prio, text: 'P' + w.prio }),
          h('span', { class: 'cc-fl-who' }, [h('b', { text: P.who(w.name.full) }), h('small', { text: [w.species, w.reason].filter(Boolean).join(' · ') || ' ' })]),
          h('span', { class: 'cc-fl-when' }, [h('b', { 'data-since': String(w.at), text: P.span(now - w.at) }),
            h('small', { text: [w.room, w.doctor ? 'doctor assigned' : 'no doctor yet'].join(' · ') + (w.over ? ' · over Flow’s 2 h target' : '') })])
        ]);
      })) : h('p', { class: 'cc-empty', text: 'The waiting room is empty.' }),
      list.length > shown.length ? P.note(plural(list.length - shown.length, 'more patient waits', 'more patients wait') + ' in Flow.') : null,
      f.b.over ? h('p', { class: 'cc-note cc-fl-over', id: 'ccFloorOver', text: plural(f.b.over, 'patient has', 'patients have') + ' waited longer than Flow’s 2-hour target.' }) : null
    ]);
  }

  /* ── arrival to a doctor today: each patient a dot at the time they arrived, as high as their wait ── */
  function doctorCard(f, P, now) {
    var h = K.h, d = f.d;
    var dl = h('dl', { class: 'cc-ledger cc-fl-stats', id: 'ccFloorDocStats' }, [
      h('div', {}, [h('dt', { text: 'Median today' }), h('dd', { text: mins(d.median) })]),
      h('div', {}, [h('dt', { text: 'Priority 1–2' }), h('dd', { text: d.urgent.n ? mins(d.urgent.median) + ' (' + d.urgent.n + ')' : '—' })]),
      h('div', {}, [h('dt', { text: 'Priority 3–5' }), h('dd', { text: d.rest.n ? mins(d.rest.median) + ' (' + d.rest.n + ')' : '—' })]),
      h('div', {}, [h('dt', { text: 'Longest' }), h('dd', { text: mins(d.longest) })]),
      h('div', {}, [h('dt', { text: 'Over Flow’s 2 h target' }), h('dd', { text: String(d.over) })])
    ]);
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorToDoc', 'aria-labelledby': 'ccFloorToDocH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorToDocH', text: 'Arrival to a doctor' }), h('p', { class: 'cc-note', text: 'Today, from arrival to the move into Exam, as Flow times it' })]),
      d.n ? dotChart(d, now) : h('p', { class: 'cc-empty', text: 'No one has been seen by a doctor yet today.' }),
      dl,
      f.partial ? P.note(st.note === 'index' ? 'Only patients still in the building are counted: today’s other visits need an index in the database (visits: tenant_id, last_at), the one Flow also uses.' : 'Reading today’s visits…', st.note === 'index') : null
    ]);
  }
  function dotChart(d, now) {
    var h = K.h, d0 = startOfToday().getTime(), first = d.rows[0].at;
    var from = Math.max(d0, Math.min(Math.floor(first / HR) * HR, now - 4 * HR)), to = Math.max(from + HR, Math.ceil(now / HR) * HR), w = to - from;      /* today only, at least the last four hours */
    var top = Math.max(60, Math.ceil(Math.max.apply(null, d.rows.map(function (r) { return r.mins; })) / 30) * 30);
    if (top < F.TARGET && d.longest > 90) top = F.TARGET + 30;
    var x = function (t) { return Math.max(0, Math.min(100, (t - from) / w * 100)); }, y = function (m) { return 100 - Math.min(m, top) / top * 100; };
    var dots = d.rows.map(function (r, i) { return h('i', { class: 'cc-fl-dot' + (r.prio <= 2 ? ' is-urgent' : ''), style: 'left:' + x(r.at).toFixed(2) + '%;top:' + y(r.mins).toFixed(2) + '%', 'data-i': String(i) }); });
    var tip = h('div', { class: 'cc-ck-tip cc-fl-tip', hidden: true }), on = null;
    function show(e) {
      var r0 = plot.getBoundingClientRect(), px = e.clientX - r0.left, py = e.clientY - r0.top, best = -1, bd = 1e9;
      d.rows.forEach(function (r, i) { var dx = x(r.at) / 100 * r0.width - px, dy = y(r.mins) / 100 * r0.height - py, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } });
      if (best < 0 || bd > 40 * 40) { hide(); return; }
      var r = d.rows[best]; if (on) on.classList.remove('is-on'); on = dots[best]; on.classList.add('is-on');
      tip.hidden = false; tip.replaceChildren(h('b', { text: 'Arrived ' + new Date(r.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) }), h('span', { text: 'Seen after ' + mins(r.mins) + ' · P' + r.prio }));
      var lx = x(r.at), right = lx < 55; tip.style.left = right ? 'calc(' + lx + '% + 12px)' : ''; tip.style.right = right ? '' : 'calc(' + (100 - lx) + '% + 12px)'; tip.style.top = Math.max(0, y(r.mins) - 10) + '%';
    }
    function hide() { if (on) on.classList.remove('is-on'); on = null; tip.hidden = true; }
    var said = plural(d.n, 'patient', 'patients') + ' seen today; median ' + mins(d.median) + ', longest ' + mins(d.longest) + (d.over ? ', ' + d.over + ' over Flow’s 2-hour target' : '') + '.';
    var ticks = []; for (var t = from; t <= to; t += 2 * HR) ticks.push(h('span', { style: 'left:' + x(t).toFixed(2) + '%', text: new Date(t).toLocaleTimeString('en-US', { hour: 'numeric' }) }));
    var plot = h('div', { class: 'cc-fl-plot', role: 'img', 'aria-label': said, onpointermove: show, onpointerdown: show, onpointerleave: hide }, [
      top >= F.TARGET ? h('b', { class: 'cc-fl-target', style: 'top:' + y(F.TARGET).toFixed(2) + '%' }, [h('span', { text: 'Flow’s target, 2 h' })]) : null,
      d.median != null ? h('b', { class: 'cc-fl-median', style: 'top:' + y(d.median).toFixed(2) + '%' }, [h('span', { text: 'Median ' + mins(d.median) })]) : null
    ].concat(dots, [tip]));
    return h('figure', { class: 'cc-fl-fig', id: 'ccFloorDocChart' }, [
      h('div', { class: 'cc-fl-area' }, [h('div', { class: 'cc-ck-y', 'aria-hidden': 'true' }, [h('span', { style: 'top:0%', text: top % 60 ? top + ' min' : top / 60 + ' h' }), h('span', { style: 'top:100%', text: '0' })]), plot]),
      h('div', { class: 'cc-fl-x', 'aria-hidden': 'true' }, ticks),
      h('figcaption', { class: 'cc-tn-key cc-fl-key' }, [h('span', {}, [h('i', { class: 'cc-fl-sw is-urgent' }), 'Priority 1–2']), h('span', {}, [h('i', { class: 'cc-fl-sw' }), 'Priority 3–5'])])
    ]);
  }

  /* ── cc14 · who's on now: the doctors on the published schedule at this moment, the next change, and any shift left open ── */
  var SHIFT = { day: 'Day shift', swing: 'Swing shift', night: 'Overnight' };
  function dayWord(t, now) { var a = new Date(t), b = new Date(now), d = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(b.getFullYear(), b.getMonth(), b.getDate())) / (24 * HR)); return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d === -1 ? 'yesterday' : a.toLocaleDateString('en-US', { weekday: 'long' }); }
  function names(list) { return list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0]; }
  function whoCard(f, P, now) {
    var h = K.h, S = f.s, kids;
    if (!S) kids = [h('p', { class: 'cc-empty', role: 'status', text: st.fail.sched ? 'The doctor schedule couldn’t be read.' : 'Reading the doctor schedule…' })];
    else if (!S.published) kids = [h('p', { class: 'cc-empty', id: 'ccFloorWhoNone', text: 'This month’s doctor schedule isn’t published in Scheduling yet, so no one can be named here.' })];
    else {
      var nx = S.next;
      kids = [
        S.on.length ? h('ul', { class: 'cc-fl-docs', id: 'ccFloorWhoList' }, S.on.map(function (d) {
          return h('li', {}, [h('span', { class: 'cc-fl-ini', 'aria-hidden': 'true', text: d.name.replace(/^Dr\.?\s*/i, '').charAt(0).toUpperCase() }),
            h('span', { class: 'cc-fl-who' }, [h('b', {}, [d.name, d.relief ? h('span', { class: 'cc-tag', text: 'Relief' }) : null]),
              h('small', { text: (SHIFT[d.type] || d.label || 'Shift') + ' · since ' + P.clockTime(d.from) })]),
            h('span', { class: 'cc-fl-when' }, [h('b', { text: 'Until ' + P.clockTime(d.until) }), h('small', { text: dayWord(d.until, now) })])]);
        })) : h('p', { class: 'cc-ins-note is-warn', id: 'ccFloorWhoEmpty', text: 'No doctor is on the schedule right now.' }),
        S.on.length ? h('p', { class: 'cc-note', id: 'ccFloorWhoLoad', text: plural(f.b.total, 'patient', 'patients') + ' in the building and ' + plural(f.w.total, 'inpatient', 'inpatients') + ' for ' + plural(S.on.length, 'doctor', 'doctors') + '.' }) : null,
        h('dl', { class: 'cc-ledger cc-fl-stats', id: 'ccFloorWhoNext' }, [
          h('div', {}, [h('dt', { text: 'Next change' }), h('dd', { text: nx ? P.clockTime(nx.at) + (dayWord(nx.at, now) === 'today' ? '' : ' ' + dayWord(nx.at, now)) : 'None in the next 24 h' })]),
          nx && nx.starts.length ? h('div', {}, [h('dt', { text: 'Starts' }), h('dd', { text: names(nx.starts) })]) : null,
          nx && nx.leaves.length ? h('div', {}, [h('dt', { text: 'Leaves' }), h('dd', { text: names(nx.leaves) })]) : null,
          nx ? h('div', {}, [h('dt', { text: 'On after that' }), h('dd', { text: plural(nx.then, 'doctor', 'doctors') })]) : null
        ])
      ].concat(S.open.map(function (o) {
        return h('p', { class: 'cc-ins-note is-warn cc-fl-open', 'data-open': String(o.from), text: 'Open shift, no doctor on it: ' + P.clockTime(o.from) + ' ' + dayWord(o.from, now) + ' to ' + P.clockTime(o.to) + (o.now ? ' (running now).' : '.') });
      }));
    }
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorWho', 'aria-labelledby': 'ccFloorWhoH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorWhoH', tabindex: '-1', text: 'Who’s on now' }), h('p', { class: 'cc-note', text: 'Doctors, from the published schedule' })])
    ].concat(kids, [S && S.published ? h('p', { class: 'cc-ins-note', text: 'Doctors only: technicians aren’t on a schedule in Pravix.' }) : null]));
  }

  /* ── in hospital, by ward ── */
  function wardsCard(f, P) {
    var h = K.h, W = f.w;
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorWardsCard', 'aria-labelledby': 'ccFloorWardsH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorWardsH', text: 'In hospital, by ward' }),
        h('p', { class: 'cc-note', text: plural(W.total, 'inpatient', 'inpatients') + ' on open treatment sheets' + (W.outpatients ? ' · ' + plural(W.outpatients, 'outpatient sheet', 'outpatient sheets') + ' open too' : '') })]),
      h('div', { class: 'cc-fl-wards' }, W.wards.map(function (w) {
        return h('section', { class: 'cc-fl-ward', 'data-ward': w.name, 'aria-label': w.name + ', ' + plural(w.n, 'patient', 'patients') }, [
          h('div', { class: 'cc-fl-wardtop' }, [h('h4', { text: w.name }), h('b', { class: 'cc-fl-wardn', text: String(w.n) })]),
          w.n ? h('ul', { class: 'cc-fl-pts' }, w.patients.map(function (p) {
            return h('li', { 'data-sheet': p.id }, [h('b', { text: P.who(p.name.full) }), h('small', { text: [p.species, p.doctor].filter(Boolean).join(' · ') || ' ' }),
              p.surgery ? h('span', { class: 'cc-fl-chip', text: 'In surgery' }) : null]);
          })) : h('p', { class: 'cc-note', text: 'No one' })
        ]);
      }))
    ]);
  }

  /* ── the OR board: today's cases on one clock, planned and as they happened ── */
  function orCard(f, P, now) {
    var h = K.h, O = f.o, from = O.from, to = O.to, w = to - from;
    function pc(t) { return Math.max(0, Math.min(100, (t - from) / w * 100)); }
    function seg(cls, a, b, live) { return h('i', { class: 'cc-tb-seg ' + cls, style: 'left:' + pc(a).toFixed(2) + '%;width:' + Math.max(0.5, pc(b) - pc(a)).toFixed(2) + '%', 'data-a': String(a), 'data-live': live ? '1' : null }); }
    var step = (w / HR) > 12 ? 3 : 2, ticks = [], grid = [];
    for (var t = from; t <= to; t += step * HR) {
      grid.push(h('i', { style: 'left:' + pc(t).toFixed(2) + '%' }));
      if (Math.abs(pc(t) - pc(now)) > 6) ticks.push(h('span', { class: ((t - from) / HR / step) % 2 ? 'is-minor' : null, style: 'left:' + pc(t).toFixed(2) + '%', text: new Date(t).toLocaleTimeString('en-US', { hour: 'numeric' }) }));      /* every other hour label leaves on a phone */
    }
    var rowsOut = [];
    O.rooms.forEach(function (room) {
      rowsOut.push(h('li', { class: 'cc-or-room', 'aria-hidden': 'true' }, [h('b', { text: room.name }), h('small', { text: room.cases.length ? plural(room.cases.filter(function (c) { return c.stage !== 'cancelled'; }).length, 'case', 'cases') : 'Nothing booked' })]));
      room.cases.forEach(function (c) {
        var segs = [], live = c.stage !== 'complete' && c.stage !== 'cancelled' && c.stage !== 'recovery';
        if (c.sched != null) segs.push(seg('is-plan', c.sched, c.end));
        if (c.in != null) segs.push(seg('is-an', c.in, c.cut || c.out || now, !c.cut && !c.out));
        if (c.cut != null) segs.push(seg('is-surg', c.cut, c.out || now, !c.out));
        if (c.out != null && c.stage === 'recovery') segs.push(seg('is-rec', c.out, now, true));
        if (c.stage === 'complete' && c.out != null) segs.push(h('b', { class: 'cc-tb-done', style: 'left:' + pc(c.out).toFixed(2) + '%' }, [P.tickIcon()]));
        var timeTxt = c.sched != null ? P.clockTime(c.sched) : '', lateTxt = c.late == null ? (c.stage === 'cancelled' ? '' : c.sched != null && now > c.sched + 5 * MIN && ['scheduled', 'preop', 'ready'].indexOf(c.stage) > -1 ? 'Past its booked time' : '') : c.late > 5 ? 'Started ' + mins(c.late) + ' late' : c.late < -5 ? 'Started ' + mins(-c.late) + ' early' : 'Started on time';      /* the room's start against the booking, as OR wrote both */
        var said = c.room + ', ' + timeTxt + ': ' + P.who(c.name.full) + ', ' + c.proc + ', ' + c.surgeon + '. ' + c.label + (lateTxt ? '. ' + lateTxt : '') + '.';
        rowsOut.push(h('li', { class: 'cc-tb-row cc-or-case is-' + c.stage, 'data-case': c.id }, [
          h('span', { class: 'cc-sr', text: said }),
          h('span', { class: 'cc-tb-who', 'aria-hidden': 'true' }, [h('span', { class: 'cc-tb-name', text: P.who(c.name.full) }), h('small', { text: [timeTxt, c.proc, c.surgeon].filter(Boolean).join(' · ') })]),
          h('span', { class: 'cc-tb-track', 'aria-hidden': 'true' }, segs),
          h('span', { class: 'cc-tb-state', 'aria-hidden': 'true' }, [h('b', { text: c.label }), lateTxt ? h('small', { text: lateTxt }) : null])
        ]));
      });
    });
    var KEY = [['is-plan', 'Booked'], ['is-an', 'In the room'], ['is-surg', 'Procedure'], ['is-rec', 'Recovery'], ['is-done', 'Done']];
    return h('section', { class: 'cc-card cc-tb cc-or', id: 'ccFloorOR', 'aria-labelledby': 'ccFloorORH', 'data-from': String(from), 'data-to': String(to) }, [
      h('header', { class: 'cc-tb-head' }, [
        h('div', {}, [h('h2', { id: 'ccFloorORH', text: 'OR board' }), h('p', { class: 'cc-note', id: 'ccFloorORSub', text: O.total ? plural(O.total, 'case', 'cases') + ' today · ' + O.inRoom + ' in a room now · ' + O.done + ' out' + (O.cancelled ? ' · ' + O.cancelled + ' cancelled' : '') : 'No surgery booked in Pravix OR today' })]),
        h('ul', { class: 'cc-tb-key', 'aria-label': 'Key' }, KEY.map(function (k) { return h('li', {}, [k[0] === 'is-done' ? h('i', { class: 'is-done' }, [P.tickIcon()]) : h('i', { class: k[0] }), k[1]]); }))
      ]),
      O.cases.length ? h('div', { class: 'cc-tb-body' }, [
        h('div', { class: 'cc-tb-axis', 'aria-hidden': 'true' }, [h('span'), h('span', { class: 'cc-tb-ticks' }, ticks.concat([h('b', { class: 'cc-tb-nowlbl', style: 'left:' + pc(now).toFixed(2) + '%', text: 'Now' })])), h('span')]),
        h('div', { class: 'cc-tb-plot' }, [
          h('div', { class: 'cc-tb-grid', 'aria-hidden': 'true' }, grid.concat([h('b', { class: 'cc-tb-now', style: 'left:' + pc(now).toFixed(2) + '%' })])),
          h('ol', { class: 'cc-tb-rows' }, rowsOut)
        ])
      ]) : h('p', { class: 'cc-empty', text: 'A case shows here once it is booked in Pravix OR for today.' })
    ]);
  }

  /* everything under the tiles: the waiting room and time to a doctor side by side, the wards, the OR board */
  /* ── cc16 · where patients are stuck: past the waiting room, by how long each has been in its stage ── */
  function stuckCard(f, P, now) {
    var h = K.h, S = f.k, shown = S.rows.slice(0, 6);
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorStuck', 'aria-labelledby': 'ccFloorStuckH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorStuckH', tabindex: '-1', text: 'Where patients are' }), h('p', { class: 'cc-note', text: 'Past the waiting room, longest in a stage first' })]),
      h('dl', { class: 'cc-fl-stages', id: 'ccFloorStages' }, S.stages.map(function (x) {
        return h('div', { 'data-stage': x.stage }, [h('dt', { text: x.stage }), h('dd', {}, [h('b', { text: String(x.n) }), h('small', { text: x.n ? 'longest ' + mins(x.longest) : 'no one' })])]);
      })),
      S.n ? h('ol', { class: 'cc-fl-list', id: 'ccFloorStuckList' }, shown.map(function (r) {
        return h('li', { class: 'cc-fl-wait', 'data-visit': r.id }, [
          h('span', { class: 'cc-fl-prio is-p' + r.prio, title: 'Priority ' + r.prio, text: 'P' + r.prio }),
          h('span', { class: 'cc-fl-who' }, [h('b', { text: P.who(r.name.full) }), h('small', { text: [r.stage, r.room].filter(Boolean).join(' · ') + (r.waitingOn ? ' · waiting on ' + r.waitingOn.text : '') })]),
          h('span', { class: 'cc-fl-when' }, [h('b', { 'data-since': String(r.since), text: P.span(now - r.since) }), h('small', { text: 'in ' + r.stage.toLowerCase() + ' since ' + P.clockTime(r.since) })])
        ]);
      })) : h('p', { class: 'cc-empty', text: 'No one is past the waiting room right now.' }),
      S.rows.length > shown.length ? P.note(plural(S.rows.length - shown.length, 'more patient', 'more patients') + ' in Flow.') : null,
      P.note('From each move Flow writes down. “Waiting on” is the flag staff set in Flow. Nothing here says how long a stage should take.')
    ]);
  }

  /* ── cc18 · client check-in: sent from the tablet or a phone, not yet taken onto Flow's board ── */
  function failLine(part, what) {
    var x = st.fail[part]; if (!x) return null;
    return K.h('p', { class: 'cc-empty', role: 'status', text: x === 'refused' ? 'Pravix refused to show ' + what + '.' : x === 'index' ? 'Firestore needs an index before it can show ' + what + '.' : 'The live connection dropped for ' + what + '.' });
  }
  function checkinCard(f, P, now) {
    var h = K.h, C = f.ci, shown = C ? C.rows.slice(0, 6) : [];
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorCheckin', 'aria-labelledby': 'ccFloorCheckinH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorCheckinH', tabindex: '-1', text: 'Client check-in' }),
        h('p', { class: 'cc-note', id: 'ccFloorCheckinSum', text: !C ? 'From the check-in tablet or a phone' : C.rows.length ? plural(C.rows.length, 'waits', 'wait') + ' for the front desk' + (C.flagged ? ', ' + C.flagged + ' flagged' : '') : plural(C.today, 'check-in', 'check-ins') + ' today, none waiting' })]),
      failLine('intakes', 'the client check-ins') || (!C ? h('p', { class: 'cc-empty', role: 'status', text: 'Reading check-ins…' })
        : C.rows.length ? h('ol', { class: 'cc-fl-list', id: 'ccFloorCheckinList' }, shown.map(function (r) {
          return h('li', { class: 'cc-fl-wait is-two' + (r.flag ? ' is-over' : ''), 'data-intake': r.id }, [
            h('span', { class: 'cc-fl-who' }, [h('b', { text: P.who(r.pet + (r.owner ? ' ' + r.owner : '')) }), h('small', { text: [r.species, r.why].filter(Boolean).join(' · ') || 'Checked in' })]),
            h('span', { class: 'cc-fl-when' }, [h('b', { 'data-since': String(r.at), text: P.span(now - r.at) }), h('small', { text: 'sent ' + P.clockTime(r.at) })])
          ]);
        })) : h('p', { class: 'cc-empty', id: 'ccFloorCheckinNone', text: 'No one is waiting to be taken onto the board.' })),
      C && C.rows.length > shown.length ? P.note(plural(C.rows.length - shown.length, 'more check-in waits', 'more check-ins wait') + ' in Flow.') : null,
      P.note('What clients sent that the front desk hasn’t taken onto Flow’s board or dismissed yet. What they wrote stays in Flow.')
    ]);
  }

  /* ── cc18 · the ultrasound queue: Internal Medicine's, in its own order ── */
  function usCard(f, P, now) {
    var h = K.h, U = f.us, shown = U.wait.slice(0, 6);
    var stats = h('dl', { class: 'cc-fl-stages', id: 'ccFloorUsStats' }, [
      ['Waiting', String(U.wait.length), U.wait.length ? 'longest ' + mins(U.longest) : 'no one'],
      ['Scanning', String(U.scan.length), U.scan.length ? U.scan.map(function (r) { return r.by || 'a doctor'; }).join(', ') : 'no one'],
      ['Done today', String(U.done), U.median != null ? 'median wait ' + mins(U.median) : 'no waits yet'],
      ['Needs information', String(U.info.length), U.info.length ? 'request not finished' : 'none']
    ].map(function (x) { return h('div', { 'data-us': x[0] }, [h('dt', { text: x[0] }), h('dd', {}, [h('b', { text: x[1] }), h('small', { text: x[2] })])]); }));
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorUs', 'aria-labelledby': 'ccFloorUsH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorUsH', tabindex: '-1', text: 'Ultrasound queue' }), h('p', { class: 'cc-note', text: 'Internal Medicine, in the queue’s own order' })]),
      U.crit.length ? h('p', { class: 'cc-note cc-fl-over', id: 'ccFloorUsCrit', role: 'status', text: plural(U.crit.length, 'critical finding hasn’t', 'critical findings haven’t') + ' been marked seen by the requesting doctor: ' + U.crit.map(function (r) { return P.who(r.name.full); }).join(', ') + '.' }) : null,
      stats,
      U.wait.length ? h('ol', { class: 'cc-fl-list', id: 'ccFloorUsList' }, shown.map(function (r, i) {
        return h('li', { class: 'cc-fl-wait' + (r.over ? ' is-over' : ''), 'data-visit': r.id }, [
          h('span', { class: 'cc-fl-prio is-p' + r.prio, title: 'Priority ' + r.prio, text: 'P' + r.prio }),
          h('span', { class: 'cc-fl-who' }, [h('b', { text: P.who(r.name.full) }), h('small', { text: (i ? 'Number ' + (i + 1) + ' in the queue' : 'Next') + (r.accepted ? ' · accepted by ' + r.accepted : '') })]),
          h('span', { class: 'cc-fl-when' }, [h('b', { 'data-since': String(r.at), text: P.span(now - r.at) }), h('small', { text: 'requested ' + P.clockTime(r.at) + (r.over ? ' · over 45 min' : '') })])
        ]);
      })) : h('p', { class: 'cc-empty', id: 'ccFloorUsNone', text: 'No one is waiting for a scan.' }),
      U.wait.length > shown.length ? P.note(plural(U.wait.length - shown.length, 'more patient waits', 'more patients wait') + ' in Pravix Ultrasound.') : null,
      P.note('From Pravix Ultrasound. A wait is marked past 45 minutes, as Ultrasound marks it.')
    ]);
  }

  /* ── cc18 · Rounds this shift: who on the census hasn't been rounded on yet ── */
  var RSHIFT = { morning: 'Morning', evening: 'Evening', overnight: 'Overnight' }, ACU = { critical: 'Critical', attention: 'Attention', stable: 'Stable', discharge: 'Discharge ready' };
  function roundsCard(f, P, now) {
    var h = K.h, R = f.rd, shown = R ? R.todo.slice(0, 8) : [];
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorRounds', 'aria-labelledby': 'ccFloorRoundsH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorRoundsH', tabindex: '-1', text: 'Rounds this shift' }),
        h('p', { class: 'cc-note', id: 'ccFloorRoundsSum', text: !R ? 'Pravix Rounds' : R.total ? RSHIFT[R.shift] + ' shift, since ' + P.clockTime(R.since) + ': ' + R.done + ' of ' + R.total + ' rounded on' : RSHIFT[R.shift] + ' shift: no one on the census' })]),
      failLine('census', 'the Rounds census') || (!R ? h('p', { class: 'cc-empty', role: 'status', text: 'Reading the Rounds census…' })
        : R.total ? h('div', { class: 'cc-fl-rdbar', role: 'img', 'aria-label': R.done + ' of ' + R.total + ' rounded on this shift' }, [h('span', { style: 'width:' + Math.round(100 * R.done / R.total) + '%' })]) : null),
      R && R.todo.length ? h('ol', { class: 'cc-fl-list', id: 'ccFloorRoundsList' }, shown.map(function (r) {
        return h('li', { class: 'cc-fl-wait is-acu' + (r.acuity === 'critical' ? ' is-over' : ''), 'data-visit': r.id }, [
          h('span', { class: 'cc-fl-acu is-' + r.acuity, text: ACU[r.acuity] }),
          h('span', { class: 'cc-fl-who' }, [h('b', { text: P.who(r.name.full) }), h('small', { text: [r.loc, r.doctor, r.newAdmit ? 'New admission' : ''].filter(Boolean).join(' · ') })]),
          h('span', { class: 'cc-fl-when' }, r.last ? [h('b', { 'data-since': String(r.last.at), text: P.span(now - r.last.at) }), h('small', { text: 'since last rounded' + (r.last.by ? ', by ' + r.last.by : '') })]
            : [h('b', { text: 'Not yet' }), h('small', { text: 'never rounded on' })])
        ]);
      })) : R && R.total ? h('p', { class: 'cc-empty', id: 'ccFloorRoundsNone', text: 'Everyone on the census has been rounded on this shift.' }) : null,
      R && R.todo.length > shown.length ? P.note(plural(R.todo.length - shown.length, 'more patient', 'more patients') + ' not rounded on yet, in Pravix Rounds.') : null,
      P.note('From Pravix Rounds: a patient counts once a doctor marks them reviewed for this shift. Shifts start at 5 AM, 1 PM and 9 PM.' + (R && R.holds ? ' ' + plural(R.holds, 'patient boarding or on hold isn’t', 'patients boarding or on hold aren’t') + ' counted.' : ''))
    ]);
  }

  /* ── cc19 · stock running low, from the summary Kura saves ── */
  function stockCard(f, P, now) {
    var h = K.h, S = f.sk, shown = S && S.known ? S.rows.slice(0, 8) : [];
    var sum = !S ? 'From Kura' : !S.known ? 'From Kura' : S.count ? plural(S.count, 'item', 'items') + ' low' + (S.out ? ', ' + S.out + ' out' : '') : 'Nothing is running low';
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorStock', 'aria-labelledby': 'ccFloorStockH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorStockH', tabindex: '-1', text: 'Stock running low' }), h('p', { class: 'cc-note', id: 'ccFloorStockSum', text: sum })]),
      st.fail.kura ? h('p', { class: 'cc-empty', role: 'status', id: 'ccFloorStockNo', text: st.fail.kura === 'refused' ? 'Pravix refused to show Kura’s stock: Kura lets in only the accounts on its own list.' : 'The live connection dropped for Kura’s stock.' })
        : !S ? h('p', { class: 'cc-empty', role: 'status', text: 'Reading Kura’s stock…' })
        : !S.known ? h('p', { class: 'cc-empty', id: 'ccFloorStockNo', text: 'Kura hasn’t saved what is running low yet. It does the next time Kura is open.' })
        : S.rows.length ? h('ol', { class: 'cc-fl-list', id: 'ccFloorStockList' }, shown.map(function (r) {
          return h('li', { class: 'cc-fl-wait is-two' + (r.out ? ' is-over' : '') }, [
            h('span', { class: 'cc-fl-who' }, [h('b', { text: r.item }), h('small', { text: [r.loc, r.reorder != null ? 'reorder at ' + r.reorder : '', r.critical && !r.out ? 'critical' : ''].filter(Boolean).join(' · ') })]),
            h('span', { class: 'cc-fl-when' }, [h('b', { text: r.out ? 'Out' : r.available + (r.unit ? ' ' + r.unit : '') }), h('small', { text: r.out ? 'none on hand' : 'on hand' })])
          ]);
        })) : h('p', { class: 'cc-empty', id: 'ccFloorStockNone', text: 'Everything is above its reorder point.' }),
      S && S.known && S.count > shown.length ? P.note(plural(S.count - shown.length, 'more item', 'more items') + ' in Kura.') : null,
      S && S.known && S.at ? (S.stale ? h('p', { class: 'cc-note cc-fl-over', id: 'ccFloorStockAt', text: 'Kura last saved this on ' + new Date(S.at).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) + ' at ' + P.clockTime(S.at) + '. It updates whenever Kura is open.' })
        : P.note('As Kura saw it at ' + P.clockTime(S.at) + '. It updates whenever Kura is open.')) : null
    ]);
  }

  /* ── cc19 · interns on today: each one's rotation, their ER shift, who is off ── */
  function internsCard(f, P, now) {
    var h = K.h, I = f.iv, fail = st.fail.cgrid || st.fail.ctoff;
    var md = function (s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
    var endDay = function (s) { var p = s.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]); d.setDate(d.getDate() - 1); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
    var sum = !I || !I.known ? 'The graduate program' : (I.period ? 'Block ' + md(I.period.start) + ' – ' + endDay(I.period.end) + ': ' : '') + plural(I.on, 'intern', 'interns') + ' on' + (I.rows.length > I.on ? ', ' + (I.rows.length - I.on) + ' off' : '');
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorInterns', 'aria-labelledby': 'ccFloorInternsH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorInternsH', tabindex: '-1', text: 'Interns on today' }), h('p', { class: 'cc-note', id: 'ccFloorInternsSum', text: sum })]),
      !I || !I.known ? h('p', { class: 'cc-empty', role: 'status', text: 'Reading the program…' })
        : I.rows.length ? h('ol', { class: 'cc-fl-list', id: 'ccFloorInternsList' }, I.rows.map(function (r) {
          return h('li', { class: 'cc-fl-wait is-two', 'data-intern': r.k }, [
            h('span', { class: 'cc-fl-who' }, [h('b', { text: P.who(r.name) }), h('small', { text: [r.what, r.where].filter(Boolean).join(' · ') })]),
            h('span', { class: 'cc-fl-when' }, r.off ? [h('b', { text: 'Off' }), h('small', { text: r.off })] : r.er ? [h('b', { text: r.er }), h('small', { text: 'ER shift today' })] : [h('b', { text: 'On' }), h('small', { text: r.group })])
          ]);
        })) : h('p', { class: 'cc-empty', id: 'ccFloorInternsNone', text: 'No intern is in the program today.' }),
      I && I.known && I.liu.length ? P.note('An LIU student is on ' + I.liu.join(' and ') + ' this block.') : null,
      I && I.known && I.holiday ? P.note('Today is ' + I.holiday + ', a VCA holiday.') : null,
      fail ? h('p', { class: 'cc-note cc-fl-over', id: 'ccFloorInternsFail', text: st.fail.cgrid ? 'The program’s latest moves couldn’t be read, so this is the block plan as published on the SGVP page; time off may be missing.' : 'Time off couldn’t be read, so someone shown on may be off.' }) : null,
      P.note('From the SGVP program: the block plan, approved time off and holidays picked off. ER shifts are from the intern schedule.')
    ]);
  }

  /* ── cc17 · overdue treatments: what the Treatment Sheets board counts as past due, by ward, the oldest first ── */
  function dueCard(f, P, now) {
    var h = K.h, X = f.x, shown = X.rows.slice(0, 8);
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorDue', 'aria-labelledby': 'ccFloorDueH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorDueH', tabindex: '-1', text: 'Overdue treatments' }),
        h('p', { class: 'cc-note', id: 'ccFloorDueSum', text: X.total ? plural(X.total, 'treatment', 'treatments') + ' on ' + plural(X.sheets, 'patient', 'patients') + (X.late2 ? ', ' + X.late2 + ' over 2 hours late' : '') : 'Due and not marked done, as Treatment Sheets counts them' })]),
      X.total ? h('dl', { class: 'cc-fl-stages', id: 'ccFloorDueWards' }, X.wards.map(function (w) {
        return h('div', { 'data-ward': w.name }, [h('dt', { text: w.name }), h('dd', {}, [h('b', { text: String(w.n) }), h('small', { text: 'oldest ' + mins(Math.floor((now - w.oldest) / 60000)) + ' late' })])]);
      })) : null,
      X.total ? h('ol', { class: 'cc-fl-list', id: 'ccFloorDueList' }, shown.map(function (r) {
        var seen = {}, uniq = []; r.items.forEach(function (i) { if (seen[i.name]) seen[i.name].n++; else uniq.push(seen[i.name] = { name: i.name, n: 1 }); });
        var names = uniq.slice(0, 3).map(function (u) { return u.name + (u.n > 1 ? ' ×' + u.n : ''); }).join(', ') + (uniq.length > 3 ? ' and ' + (uniq.length - 3) + ' more' : '');
        return h('li', { class: 'cc-fl-wait' + (r.late2 ? ' is-over' : ''), 'data-sheet': r.id }, [
          h('span', { class: 'cc-fl-prio cc-fl-duen', title: plural(r.n, 'overdue treatment', 'overdue treatments'), text: String(r.n) }),
          h('span', { class: 'cc-fl-who' }, [h('b', { text: P.who(r.name.full) }), h('small', { text: [r.ward, r.doctor, names].filter(Boolean).join(' · ') })]),
          h('span', { class: 'cc-fl-when' }, [h('b', { 'data-since': String(r.oldest), text: P.span(now - r.oldest) }), h('small', { text: 'oldest was due ' + P.clockTime(r.oldest) })])
        ]);
      })) : h('p', { class: 'cc-empty', id: 'ccFloorDueNone', text: X.checked ? 'Nothing is overdue on ' + plural(X.checked, 'open sheet', 'open sheets') + '.' : 'No open treatment sheets.' }),
      X.rows.length > shown.length ? P.note(plural(X.rows.length - shown.length, 'more patient has', 'more patients have') + ' overdue treatments on Treatment Sheets.') : null,
      P.note('Counted as the Treatment Sheets board counts them: overdue 18 minutes past its time. Treatments held for surgery, as needed, continuous or discontinued aren’t counted. A sheet someone has open catches up when it saves.')
    ]);
  }

  /* ── cc16 · load per doctor: open visits and inpatients, and whether each is on the schedule now ── */
  function loadCard(f, P) {
    var h = K.h, L = f.l, max = L.max || 1;
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorLoad', 'aria-labelledby': 'ccFloorLoadH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorLoadH', tabindex: '-1', text: 'Load per doctor' }), h('p', { class: 'cc-note', text: 'Open visits in Flow and inpatients on treatment sheets' })]),
      L.rows.length ? h('ol', { class: 'cc-fl-load', id: 'ccFloorLoadList' }, L.rows.map(function (r) {
        var said = r.name + ': ' + plural(r.visits, 'open visit', 'open visits') + ', ' + plural(r.inpatients, 'inpatient', 'inpatients') + (r.on === true ? ', on now' : r.on === false ? ', not on the schedule now' : '');
        return h('li', { 'data-doctor': r.key }, [
          h('span', { class: 'cc-sr', text: said }),
          h('span', { class: 'cc-fl-who', 'aria-hidden': 'true' }, [h('b', {}, [r.name, r.on === false && r.total ? h('span', { class: 'cc-tag', text: 'Not on now' }) : null]),
            h('small', { text: plural(r.visits, 'visit', 'visits') + ' · ' + plural(r.inpatients, 'inpatient', 'inpatients') + (r.on === true && r.until ? ' · on until ' + P.clockTime(r.until) : '') })]),
          h('span', { class: 'cc-fl-loadbar', 'aria-hidden': 'true' }, [h('i', { class: 'is-v', style: 'width:' + (r.visits / max * 100).toFixed(1) + '%' }), h('i', { class: 'is-i', style: 'width:' + (r.inpatients / max * 100).toFixed(1) + '%' })]),
          h('b', { class: 'cc-fl-loadn', 'aria-hidden': 'true', text: String(r.total) })
        ]);
      })) : h('p', { class: 'cc-empty', text: 'No open visit or inpatient has a doctor yet.' }),
      h('p', { class: 'cc-tn-key cc-fl-key', 'aria-hidden': 'true' }, [h('span', {}, [h('i', { class: 'cc-fl-sw is-v' }), 'Open visits']), h('span', {}, [h('i', { class: 'cc-fl-sw is-i' }), 'Inpatients'])]),
      L.none.visits || L.none.inpatients ? h('p', { class: 'cc-ins-note is-warn', id: 'ccFloorLoadNone', text: [L.none.visits ? plural(L.none.visits, 'open visit has', 'open visits have') + ' no doctor yet' : '', L.none.inpatients ? plural(L.none.inpatients, 'inpatient sheet has', 'inpatient sheets have') + ' no doctor on it' : ''].filter(Boolean).join('; ') + '.' }) : null,
      P.note('A doctor is matched by last name across Flow, Treatment Sheets and the schedule.' + (L.known ? '' : ' Who is on now isn’t known: this month’s schedule isn’t published.'))
    ]);
  }

  /* ── cc16 · today so far: who came in, who was admitted, who went home, hour by hour; and the charges on open sheets ── */
  function money(n) { return '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function hourName(hr) { return (hr % 12 || 12) + (hr < 12 ? ' AM' : ' PM'); }
  function dayCard(f, P) {
    var h = K.h, D = f.t, n = D.hours.length, max = D.hours.reduce(function (a, x) { return Math.max(a, x.in); }, 0) || 1, on = null;
    var live = !f.rw && window.ccNow && window.ccNow.live ? window.ccNow.live(K) : null, tip = h('div', { class: 'cc-ck-tip cc-mo-tip', hidden: true });
    function stat(id, label, value, sub) { return h('div', { class: 'cc-mx-stat', id: id }, [h('span', { class: 'cc-stat-label', text: label }), h('b', { class: 'cc-mo-big', text: value }), sub ? h('small', { text: sub }) : null]); }
    var cols = D.hours.map(function (x, i) { return h('span', { class: 'cc-mo-col' + (i === n - 1 ? ' is-now' : ''), 'data-i': String(i) }, [h('i', { style: 'height:' + Math.max(x.in ? 3 : 0, Math.round(x.in / max * 100)) + '%' })]); });
    function show(e) {
      var r = plot.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n))), x = D.hours[i];
      if (on) on.classList.remove('is-on'); on = cols[i]; on.classList.add('is-on');
      tip.hidden = false; tip.replaceChildren(h('b', { text: hourName(x.h) + ' to ' + hourName(x.h + 1) + (i === n - 1 ? ', so far' : '') }), h('span', { text: x.in + ' arrived · ' + x.admitted + ' admitted · ' + x.home + ' went home' }));
      var px = (i + 0.5) / n * 100, right = px < 55; tip.style.left = right ? 'calc(' + px + '% + 10px)' : ''; tip.style.right = right ? '' : 'calc(' + (100 - px) + '% + 10px)';
    }
    function hide() { if (on) on.classList.remove('is-on'); on = null; tip.hidden = true; }
    var said = 'Arrivals each hour today: ' + plural(D.arrived, 'patient', 'patients') + ' so far' + (D.busiest && D.busiest.in ? ', the most ' + D.busiest.in + ' from ' + hourName(D.busiest.h) + ' to ' + hourName(D.busiest.h + 1) : '') + '. The same figures are in the table Hour by hour.';
    var plot = h('div', { class: 'cc-mo-plot', role: 'img', 'aria-label': said, style: '--mo-cols:' + n, onpointermove: show, onpointerdown: show, onpointerleave: hide }, [h('div', { class: 'cc-mo-cols', 'aria-hidden': 'true' }, cols), tip]);
    var every = n > 16 ? 4 : n > 8 ? 3 : n > 4 ? 2 : 1;
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorDay', 'aria-labelledby': 'ccFloorDayH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorDayH', tabindex: '-1', text: f.rw ? 'The day up to then' : 'Today so far' }), h('p', { class: 'cc-note', text: 'Since midnight, from Flow' + (live ? ' and Treatment Sheets' : '') })]),
      h('div', { class: 'cc-mx-stats', id: 'ccFloorDayStats' }, [
        stat('ccFloorDayIn', 'Arrived', String(D.arrived), D.here + ' in the building now'),
        stat('ccFloorDayAdm', 'Admitted', String(D.admitted), 'Moved into the hospital'),
        stat('ccFloorDayHome', 'Went home', String(D.home), D.other ? D.other + ' closed another way' : 'Discharged from Flow'),
        live ? stat('ccFloorDayCharges', 'Charges today', live.fail || !live.live ? '—' : money(live.T.total), live.fail === 'rules' ? 'Needs the database rules published' : live.fail ? 'Couldn’t reach Pravix' : !live.live ? 'Connecting…' : live.T.sheets ? money(live.T.entered) + ' entered on the invoice · ' + plural(live.T.sheets, 'sheet', 'sheets') : 'None on treatment sheets yet') : null
      ]),
      h('figure', { class: 'cc-mo-fig cc-mx-fig', id: 'ccFloorDayChart' }, [
        h('div', { class: 'cc-mo-area' }, [h('div', { class: 'cc-ck-y', 'aria-hidden': 'true' }, [h('span', { style: 'top:0%', text: String(max) }), h('span', { style: 'top:100%', text: '0' })]), plot]),
        h('div', { class: 'cc-mo-x', style: '--mo-cols:' + n, 'aria-hidden': 'true' }, D.hours.map(function (x, i) { return h('span', { text: i % every === 0 ? hourName(x.h).replace(' ', '') : '' }); }))
      ]),
      h('details', { class: 'cc-more', id: 'ccFloorDayTable', open: !!st.dayOpen, ontoggle: function (e) { st.dayOpen = e.target.open; } }, [h('summary', { text: 'Hour by hour' }),
        h('table', { class: 'cc-ins-table' }, [h('thead', {}, [h('tr', {}, ['Hour', 'Arrived', 'Admitted', 'Went home'].map(function (t) { return h('th', { scope: 'col', text: t }); }))]),
          h('tbody', {}, D.hours.slice().reverse().map(function (x) { return h('tr', {}, [h('th', { scope: 'row', text: hourName(x.h) }), h('td', { text: String(x.in) }), h('td', { text: String(x.admitted) }), h('td', { text: String(x.home) })]); }))])]),
      live && !live.fail ? P.note('Charges are today’s lines on treatment sheets, priced by their codes; a sheet’s figure moves whenever it is open on a screen. The same figure is on Insights.') : null
    ]);
  }

  /* ── cc16 · code status: Flow's CPR or DNR for the patients in the building, the sheet's code for the inpatients, and who has none ── */
  function codesCard(f, P) {
    var h = K.h, C2 = f.c, B = C2.building, H2 = C2.hospital;
    function line(label, n, cls) { return h('div', { class: cls || null }, [h('dt', { text: label }), h('dd', { text: String(n) })]); }
    function missing(id, list, what) {
      if (!list.length) return null;
      return h('div', { id: id }, [h('h4', { class: 'cc-ins-h', text: 'No code status ' + what }), h('ul', { class: 'cc-fl-pts cc-fl-miss' }, list.slice(0, 8).map(function (m) { return h('li', {}, [h('b', { text: P.who(m.name.full) }), h('small', { text: m.where })]); })),
        list.length > 8 ? P.note(plural(list.length - 8, 'more', 'more') + '.') : null]);
    }
    return h('section', { class: 'cc-card cc-pad cc-fl', id: 'ccFloorCodes', 'aria-labelledby': 'ccFloorCodesH' }, [
      h('header', { class: 'cc-fl-head' }, [h('h3', { id: 'ccFloorCodesH', tabindex: '-1', text: 'Code status' }), h('p', { class: 'cc-note', text: 'As recorded in Flow and on treatment sheets' })]),
      h('div', { class: 'cc-fl-codes' }, [
        h('div', {}, [h('h4', { class: 'cc-ins-h', text: 'In the building (' + C2.total + ')' }), h('dl', { class: 'cc-ledger cc-fl-stats', id: 'ccFloorCodesFlow' }, [line('CPR', B.CPR), line('DNR', B.DNR), line('Not recorded', B.none, B.none ? 'is-miss' : null)])]),
        h('div', {}, [h('h4', { class: 'cc-ins-h', text: 'In hospital (' + C2.inpatients + ')' }), h('dl', { class: 'cc-ledger cc-fl-stats', id: 'ccFloorCodesHosp' }, [line('CPR', H2.CPR), H2.ALS ? line('ALS', H2.ALS) : null, H2.BLS ? line('BLS', H2.BLS) : null, line('DNR', H2.DNR), line('Not recorded', H2.none, H2.none ? 'is-miss' : null)])])
      ]),
      missing('ccFloorCodesMissFlow', B.missing, 'in Flow'), missing('ccFloorCodesMissHosp', H2.missing, 'on the sheet'),
      !B.none && !H2.none && (C2.total || C2.inpatients) ? P.note('Every patient has a code status recorded.') : null
    ]);
  }

  /* ── cc16 · rewinding the day: a bar at the foot of the screen, outside the page, so a drag isn't cut short by a redraw ── */
  var SPEEDS = [[1, '1 min a second'], [5, '5 min a second'], [15, '15 min a second']];
  function midnight() { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function stamp(t) { var d = new Date(t), same = d.toDateString() === new Date().toDateString(); return (same ? '' : 'Yesterday, ') + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  function svgIco(d) { var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'cc-ico'); s.setAttribute('aria-hidden', 'true');
    d.forEach(function (x) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', x); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.appendChild(p); }); return s; }
  function rewind(on) {
    if (!K) return;
    if (!on) { endRewind(); return; }
    if (st.rw || st.open === null) return;
    var h = K.h, now = Date.now(), R = st.rw = { at: now, play: 0, speed: 5, bar: null };
    var out = h('output', { class: 'cc-rw-at', id: 'ccDayRwAt', for: 'ccDayRwRange' });
    var slider = h('input', { type: 'range', class: 'cc-rw-range', id: 'ccDayRwRange', min: String(st.hist ? now - 24 * HR : midnight()), max: String(now), step: '60000', value: String(now), 'aria-label': 'Moment in the day',
      oninput: function (e) { stopPlay(); seek(+e.target.value); } });
    var playB = h('button', { type: 'button', class: 'cc-btn cc-rw-play', id: 'ccDayRwPlay', 'aria-label': 'Play', onclick: function () { R.play ? stopPlay() : play(); } }, [svgIco(['M8 5.5v13l10.5-6.5z'])]);
    var speed = h('button', { type: 'button', class: 'cc-btn is-quiet cc-rw-speed', id: 'ccDayRwSpeed', 'aria-label': 'Speed: 5 minutes a second', text: '5 min a second',
      onclick: function () { var i = (SPEEDS.map(function (o) { return o[0]; }).indexOf(R.speed) + 1) % SPEEDS.length; R.speed = SPEEDS[i][0]; speed.textContent = SPEEDS[i][1]; speed.setAttribute('aria-label', 'Speed: ' + SPEEDS[i][1].replace('min', 'minutes')); } });
    var live = h('button', { type: 'button', class: 'cc-rw-seg', id: 'ccDayRwLive', 'aria-pressed': 'false', onclick: function () { endRewind(); }, text: 'Live' });
    function seek(t) { R.at = Math.max(+slider.min, Math.min(+slider.max, t)); slider.value = String(R.at); label(); if (st.changed) st.changed(); }
    function label() { var t = stamp(R.at), back = Math.round((Date.now() - R.at) / MIN); out.textContent = t + (back >= 1 ? ' · ' + mins(back) + ' ago' : ' · now'); slider.setAttribute('aria-valuetext', out.textContent); }
    function play() {
      if (R.at >= +slider.max - MIN) seek(+slider.min > Date.now() - 6 * HR ? +slider.min : Date.now() - 6 * HR);      /* from the end, it plays the last six hours */
      playB.setAttribute('aria-label', 'Pause'); playB.replaceChildren(svgIco(['M9 5.5v13', 'M15 5.5v13']));
      R.play = setInterval(function () { var nx = R.at + R.speed * MIN / 2; if (nx >= +slider.max) { seek(+slider.max); stopPlay(); } else seek(nx); }, 500);
    }
    function stopPlay() { if (R.play) { clearInterval(R.play); R.play = 0; } playB.setAttribute('aria-label', 'Play'); playB.replaceChildren(svgIco(['M8 5.5v13l10.5-6.5z'])); }
    R.stopPlay = stopPlay; R.grow = function () { slider.max = String(Date.now()); label(); };
    R.bar = h('div', { class: 'cc-rw cc-dayrw is-on', id: 'ccDayRw', role: 'group', 'aria-label': 'Rewind the day', onkeydown: function (e) { if (e.key === 'Escape') { e.preventDefault(); endRewind(); } } }, [
      h('div', { class: 'cc-rw-mode' }, [live, h('button', { type: 'button', class: 'cc-rw-seg', id: 'ccDayRwOn', 'aria-pressed': 'true', text: 'Rewind' })]), playB, out, slider, speed]);
    document.body.appendChild(R.bar); document.documentElement.classList.add('cc-dayrw-on');
    label(); slider.focus(); K.say('Rewinding the day. Drag back, or press Play.'); if (st.changed) st.changed();
  }
  function endRewind(quiet) {
    var R = st.rw; if (!R) return; st.rw = null;
    if (R.stopPlay) R.stopPlay(); if (R.bar) R.bar.remove(); document.documentElement.classList.remove('cc-dayrw-on');
    if (quiet) return;
    if (st.changed) st.changed(); K.say('Back to live.');
    requestAnimationFrame(function () { var b = document.getElementById('ccPulseDayRw'); if (b) try { b.focus({ preventScroll: true }); } catch (e) {} });
  }

  /* everything under the tiles */
  function body(P, now) {
    var h = K.h, f = figures(now); if (!f) return [];
    now = f.now;
    var fails = Object.keys(st.fail).filter(function (k) { return ['sched', 'census', 'intakes', 'kura', 'cgrid', 'ctoff', 'choff'].indexOf(k) < 0; });      /* cc18: those two say so on their own cards */
    var banner = fails.length ? h('div', { class: 'cc-banner', id: 'ccFloorFail', role: 'alert' }, [h('div', { text: (fails.some(function (k) { return st.fail[k] === 'refused'; }) ? 'Pravix refused to show ' : 'The live connection dropped for ') +
        fails.map(function (k) { return { open: 'the patients in the building', today: 'today’s visits', sheets: 'the treatment sheets' }[k]; }).join(' and ') + '.' })]) : null;
    if (f.rw) return [      /* the day rewound: what Flow, Pravix OR and the schedule wrote down by then */
      banner,
      h('p', { class: 'cc-ins-note is-warn', id: 'ccFloorRwNote', role: 'status', text: 'The hospital as it stood at ' + stamp(now) + ', from what Flow, Pravix OR and the schedule wrote down. Priorities and doctors are as they are now. The wards, overdue treatments, the ultrasound queue, Rounds, client check-in, stock, interns, code status, charges and anesthesia aren’t rewound; each anesthesia case has its own Rewind.' + (new Date(now).toDateString() === new Date().toDateString() ? '' : ' For yesterday, the OR board has only the cases whose treatment sheets are still open.') }),
      h('div', { class: 'cc-ins-row is-2', id: 'ccFloorRow' }, [waitingCard(f, P, now), doctorCard(f, P, now)]),
      h('div', { class: 'cc-ins-row cc-fl-row2', id: 'ccFloorRow2' }, [whoCard(f, P, now), stuckCard(f, P, now)]),
      dayCard(f, P),
      orCard(f, P, now)
    ];
    return [
      banner,
      h('div', { class: 'cc-ins-row is-2', id: 'ccFloorRow' }, [waitingCard(f, P, now), doctorCard(f, P, now)]),
      h('div', { class: 'cc-ins-row is-2', id: 'ccFloorRow5' }, [checkinCard(f, P, now), usCard(f, P, now)]),
      h('div', { class: 'cc-ins-row cc-fl-row2', id: 'ccFloorRow2' }, [whoCard(f, P, now), wardsCard(f, P)]),
      roundsCard(f, P, now),
      dueCard(f, P, now),
      h('div', { class: 'cc-ins-row is-2', id: 'ccFloorRow6' }, [stockCard(f, P, now), internsCard(f, P, now)]),
      h('div', { class: 'cc-ins-row is-2', id: 'ccFloorRow3' }, [stuckCard(f, P, now), loadCard(f, P)]),
      h('div', { class: 'cc-ins-row cc-fl-row4', id: 'ccFloorRow4' }, [dayCard(f, P), codesCard(f, P)]),
      orCard(f, P, now),
      st.histFail ? P.note(st.histFail === 'refused' ? 'Pravix refused to show the last eight weeks of visits, so nothing is compared with what is usual.' : 'The last eight weeks of visits couldn’t be read, so nothing is compared with what is usual.')
        : f.u && f.u.weeks ? h('p', { class: 'cc-note', id: 'ccFloorUsualNote', text: '“Usually” is the same time on ' + (f.u.weeks > 1 ? 'the last ' + f.u.weeks + ' ' + DAYS[f.u.weekday] + 's' : 'last ' + DAYS[f.u.weekday]) + ', from Flow’s visits: who was in the building, who was still waiting, and the median wait of those seen by then. Inpatients aren’t compared.' }) : null
    ];
  }

  /* cc14 · for his alerts and the attention list (command/pulse.js): what meets a rule of his, what the page already marks, and
     the way to the thing itself */
  function hits(rule, now) {
    var f = figures(now, true); if (!f) return [];      /* his alerts are always judged on the hospital as it is, never on a rewound moment */
    var key = 'r:' + rule.id, out = F.meets(rule, f, now);
    out.forEach(function (x) { if (x.since == null) { x.since = st.met[key] = st.met[key] || now; } });      /* a count has no start of its own: it is since Pulse first saw it */
    if (!out.length) delete st.met[key];
    return out;
  }
  function marked(now) {
    var f = figures(now, true); if (!f) return [];
    var out = F.marked(f, now), keys = {};
    out.forEach(function (x) { keys[x.key] = 1; if (x.since == null) { x.since = st.met[x.key] = st.met[x.key] || now; } });
    Object.keys(st.met).forEach(function (k) { if (k.indexOf('m:') === 0 && !keys[k]) delete st.met[k]; });
    return out;
  }
  function go(to) {
    var el = to[0] === 'visit' ? document.querySelector('#ccFloorWaiting [data-visit="' + String(to[1]).replace(/"/g, '') + '"]') : to[0] === 'case' ? document.querySelector('#ccFloorOR [data-case="' + String(to[1]).replace(/"/g, '') + '"]') : document.getElementById(to[1]);
    if (!el) el = document.getElementById(to[0] === 'visit' ? 'ccFloorWaiting' : to[0] === 'case' ? 'ccFloorOR' : 'ccFloorTiles'); if (!el) return;
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
    el.setAttribute('tabindex', '-1'); try { el.focus({ preventScroll: true }); } catch (e) {}
    el.classList.add('is-found'); setTimeout(function () { el.classList.remove('is-found'); }, 2400);
  }

  /* cc20: money in the building, for the Money section: null until the sheets have answered */
  function inHouseNow(now) { if (!F || st.sheets === null) return null; var m = F.inHouse(st.sheets, st.census || [], now); m.census = st.census === null ? 'reading' : st.fail.census || ''; m.sheetsFail = st.fail.sheets || ''; return m; }
  window.ccFloor = { money: inHouseNow, onMoney: function (f) { moneyFn = f; }, start: start, stop: stop, tick: tick, tiles: tiles, body: body, hits: hits, marked: marked, go: go, rewind: rewind, at: function () { return st.rw ? st.rw.at : 0; }, ready: function () { return st.open !== null && st.sheets !== null; },
    state: function () { var f = figures(Date.now(), true); return JSON.parse(JSON.stringify({ on: st.offs.length > 0, note: st.note, fail: st.fail, open: st.open ? st.open.length : null, today: st.today ? st.today.length : null, sheets: st.sheets ? st.sheets.length : null, fig: f })); } };
})();
