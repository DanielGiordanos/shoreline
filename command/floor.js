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
  function blank() { return { open: null, today: null, sheets: null, offs: [], fail: {}, note: '', day: '', changed: null, at: null,
    sched: {}, schedKeys: '', schedOffs: [], hist: null, histDay: '', histBusy: false, histFail: '', met: {}, five: 0 }; }
  function code(e) { return String((e && e.code) || ''); }
  function rows(q) { var out = []; q.forEach(function (d) { var x = d.data() || {}; x._id = d.id; out.push(x); }); return out; }
  function changed() { st.at = new Date(); if (st.changed) st.changed(); }
  function refused(part) { return function (e) {
    if (part === 'today' && /failed-precondition/.test(code(e))) { st.today = []; st.note = 'index'; changed(); return; }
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
    st.todayOff = listenToday();
    listenSchedule();
  }
  function stop() { st.offs.concat(st.schedOffs).forEach(function (f) { try { f(); } catch (e) {} }); if (st.todayOff) { try { st.todayOff(); } catch (e) {} } st = blank(); }
  /* a new day: today's question starts again from midnight, and the schedule's months are looked at again */
  function tick() {
    if (!K || !st.todayOff) return;
    if (F.iso(new Date()) !== st.day) { try { st.todayOff(); } catch (e) {} st.today = null; st.todayOff = listenToday(); listenSchedule(); }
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
  function figures(now) {
    if (st.open === null || st.sheets === null) return null;
    var visits = (st.today || []).concat(st.open || []);
    return { b: F.building(st.open, now), d: F.toDoctor(visits, now), w: F.wards(st.sheets), o: F.orBoard(st.sheets, now), partial: st.note === 'index' || st.today === null,
      s: staff(now), u: st.hist ? F.usual(st.hist, now) : null };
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
    loadUsual();
    if (!f) return h('div', { class: 'cc-card cc-empty', id: 'ccFloorLoading', role: 'status', text: 'Connecting to Flow and Treatment Sheets…' });
    var U = f.u;
    var stages = F.STAGES.filter(function (s) { return s !== 'Waiting' && f.b.stages[s]; }).map(function (s) { return f.b.stages[s] + ' in ' + s.toLowerCase(); });
    var wl = f.w.wards.filter(function (w) { return w.n; }).map(function (w) { return w.name + ' ' + w.n; });
    return h('div', { class: 'cc-ins-tiles is-four', id: 'ccFloorTiles' }, [
      P.tile('ccFloorIn', 'In the building', String(f.b.total), f.b.total ? [f.b.stages.Waiting + ' waiting'].concat(stages).join(' · ') : 'No open visits in Flow', true, usualLine('ccFloorInU', U, U && U.building)),
      P.tile('ccFloorWait', 'Waiting room', String(f.b.waiting.length), f.b.longest ? 'Longest ' + mins(f.b.longest.mins) + ', P' + f.b.longest.prio : 'No one waiting', false, usualLine('ccFloorWaitU', U, U && U.waiting)),
      P.tile('ccFloorDoc', 'Arrival to a doctor', f.d.median == null ? '—' : String(f.d.median), f.d.n ? 'Median minutes, ' + plural(f.d.n, 'patient', 'patients') + ' seen today' : 'No one seen yet today', false, usualLine('ccFloorDocU', U, U && U.toDoctor, true)),
      P.tile('ccFloorWards', 'In hospital', String(f.w.total), wl.length ? wl.join(' · ') : 'No inpatient sheets open')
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
  function body(P, now) {
    var h = K.h, f = figures(now); if (!f) return [];
    var fails = Object.keys(st.fail);
    return [
      fails.length ? h('div', { class: 'cc-banner', id: 'ccFloorFail', role: 'alert' }, [h('div', { text: (fails.some(function (k) { return st.fail[k] === 'refused'; }) ? 'Pravix refused to show ' : 'The live connection dropped for ') +
        fails.map(function (k) { return { open: 'the patients in the building', today: 'today’s visits', sheets: 'the treatment sheets' }[k]; }).join(' and ') + '.' })]) : null,
      h('div', { class: 'cc-ins-row is-2', id: 'ccFloorRow' }, [waitingCard(f, P, now), doctorCard(f, P, now)]),
      h('div', { class: 'cc-ins-row cc-fl-row2', id: 'ccFloorRow2' }, [whoCard(f, P, now), wardsCard(f, P)]),
      orCard(f, P, now),
      st.histFail ? P.note(st.histFail === 'refused' ? 'Pravix refused to show the last eight weeks of visits, so nothing is compared with what is usual.' : 'The last eight weeks of visits couldn’t be read, so nothing is compared with what is usual.')
        : f.u && f.u.weeks ? h('p', { class: 'cc-note', id: 'ccFloorUsualNote', text: '“Usually” is the same time on ' + (f.u.weeks > 1 ? 'the last ' + f.u.weeks + ' ' + DAYS[f.u.weekday] + 's' : 'last ' + DAYS[f.u.weekday]) + ', from Flow’s visits: who was in the building, who was still waiting, and the median wait of those seen by then. Inpatients aren’t compared.' }) : null
    ];
  }

  /* cc14 · for his alerts and the attention list (command/pulse.js): what meets a rule of his, what the page already marks, and
     the way to the thing itself */
  function hits(rule, now) {
    var f = figures(now); if (!f) return [];
    var key = 'r:' + rule.id, out = F.meets(rule, f, now);
    out.forEach(function (x) { if (x.since == null) { x.since = st.met[key] = st.met[key] || now; } });      /* a count has no start of its own: it is since Pulse first saw it */
    if (!out.length) delete st.met[key];
    return out;
  }
  function marked(now) {
    var f = figures(now); if (!f) return [];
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

  window.ccFloor = { start: start, stop: stop, tick: tick, tiles: tiles, body: body, hits: hits, marked: marked, go: go, ready: function () { return st.open !== null && st.sheets !== null; },
    state: function () { var f = figures(Date.now()); return JSON.parse(JSON.stringify({ on: st.offs.length > 0, note: st.note, fail: st.fail, open: st.open ? st.open.length : null, today: st.today ? st.today.length : null, sheets: st.sheets ? st.sheets.length : null, fig: f })); } };
})();
