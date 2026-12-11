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
   Patients are named, as on the rest of Pulse; on the wall with initials only, the same initials. */
(function () {
  'use strict';
  var F = window.ccFloorCore, K = null, MIN = 60000, HR = 60 * MIN;
  var st = blank();
  function blank() { return { open: null, today: null, sheets: null, offs: [], fail: {}, note: '', day: '', changed: null, at: null }; }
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
  }
  function stop() { st.offs.forEach(function (f) { try { f(); } catch (e) {} }); if (st.todayOff) { try { st.todayOff(); } catch (e) {} } st = blank(); }
  /* a new day: today's question starts again from midnight */
  function tick() { if (!K || !st.todayOff) return; if (F.iso(new Date()) !== st.day) { try { st.todayOff(); } catch (e) {} st.today = null; st.todayOff = listenToday(); } }

  /* ── the figures, worked out once per drawing ── */
  function figures(now) {
    if (st.open === null || st.sheets === null) return null;
    var visits = (st.today || []).concat(st.open || []);
    return { b: F.building(st.open, now), d: F.toDoctor(visits, now), w: F.wards(st.sheets), o: F.orBoard(st.sheets, now), partial: st.note === 'index' || st.today === null };
  }
  function mins(m) { if (m == null) return '—'; m = Math.round(m); var h = Math.floor(m / 60); return h ? h + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'; }
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }

  /* the tiles at the top of Pulse: the building, the waiting room, time to a doctor, the wards */
  function tiles(P, now) {
    var h = K.h, f = figures(now);
    if (!f) return h('div', { class: 'cc-card cc-empty', id: 'ccFloorLoading', role: 'status', text: 'Connecting to Flow and Treatment Sheets…' });
    var stages = F.STAGES.filter(function (s) { return s !== 'Waiting' && f.b.stages[s]; }).map(function (s) { return f.b.stages[s] + ' in ' + s.toLowerCase(); });
    var wl = f.w.wards.filter(function (w) { return w.n; }).map(function (w) { return w.name + ' ' + w.n; });
    return h('div', { class: 'cc-ins-tiles is-four', id: 'ccFloorTiles' }, [
      P.tile('ccFloorIn', 'In the building', String(f.b.total), f.b.total ? [f.b.stages.Waiting + ' waiting'].concat(stages).join(' · ') : 'No open visits in Flow', true),
      P.tile('ccFloorWait', 'Waiting room', String(f.b.waiting.length), f.b.longest ? 'Longest ' + mins(f.b.longest.mins) + ', P' + f.b.longest.prio : 'No one waiting'),
      P.tile('ccFloorDoc', 'Arrival to a doctor', f.d.median == null ? '—' : String(f.d.median), f.d.n ? 'Median minutes, ' + plural(f.d.n, 'patient', 'patients') + ' seen today' : 'No one seen yet today'),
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
      wardsCard(f, P),
      orCard(f, P, now)
    ];
  }

  window.ccFloor = { start: start, stop: stop, tick: tick, tiles: tiles, body: body, ready: function () { return st.open !== null && st.sheets !== null; },
    state: function () { var f = figures(Date.now()); return JSON.parse(JSON.stringify({ on: st.offs.length > 0, note: st.note, fail: st.fail, open: st.open ? st.open.length : null, today: st.today ? st.today.length : null, sheets: st.sheets ? st.sheets.length : null, fig: f })); } };
})();
