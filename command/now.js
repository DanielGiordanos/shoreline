/* Pravix Command Center · Now: today's charges so far and tonight against its schedule (cc9, Dec 9 2026).
   The arithmetic is command/now-core.js. This file reads, listens and draws one row at the top of Insights:
   - Today so far   one listener on charge_live (tenant_id ==, dk == today), from the first look at Insights to sign-out.
                    Treatment Sheets keeps each open sheet's figures there whenever the sheet is open on a screen. At midnight
                    the listener moves to the new day.
   - Tonight        read once a day: the visits of the last eight weeks (the same question Insights asks for a period) and
                    the published schedule of the months they touch. Nothing here writes anything. */
(function () {
  'use strict';
  var C = window.ccNowCore, K = null;
  var st = { dk: '', off: null, docs: [], live: false, fail: '', fc: null, fcDay: '', busy: false, fcFail: '', tick: 0 };
  function code(e) { return String((e && e.code) || ''); }
  function rows(q) { var out = []; q.forEach(function (x) { var d = x.data() || {}; d._id = x.id; out.push(d); }); return out; }
  function money(n) { return '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function clock(t) { return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  function nf(n) { return Number(n || 0).toLocaleString('en-US'); }
  function plural(n, one, many) { return nf(n) + ' ' + (n === 1 ? one : many); }
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  /* ── today so far: listening ── */
  function listen() {
    var dk = C.dayKey(new Date());
    if (st.off && st.dk === dk) return;
    stopLive(); st.dk = dk; st.docs = []; st.live = false;
    try {
      st.off = K.db.collection('charge_live').where('tenant_id', '==', K.hospital.id).where('dk', '==', dk).onSnapshot(function (q) {
        st.docs = rows(q); st.live = true; st.fail = ''; redraw();
      }, function (e) {
        st.off = null; st.live = true;
        st.fail = /permission-denied/.test(code(e)) ? 'rules' : 'net'; redraw();
      });
    } catch (e) { st.fail = 'net'; }
  }
  function stopLive() { if (st.off) { try { st.off(); } catch (e) {} } st.off = null; }
  function redraw() { if (K && (K.view() === 'insights' || (st.pulse && K.view() === 'pulse'))) K.draw(); }

  /* ── the last eight weeks: Flow's visits and the published schedule of their months, read once a day and shared.
     Tonight's forecast reads it; so does Pulse, for what is usual at this hour (cc14). One read serves both. ── */
  var hist = { day: '', p: null };
  function history(kit, again) {
    if (kit) K = kit;
    var now = new Date(), day = C.dayKey(now);
    if (hist.p && hist.day === day && !again) return hist.p;
    var db = K.db, T = K.hospital.id, ms = C.months(now.getTime()), have = [], shifts = [], vis = [];
    var from = new Date(Math.min(C.since(now.getTime()).getTime(), new Date(now.getFullYear(), now.getMonth(), now.getDate() - 57).getTime()));      /* the same weekday eight weeks ago, and the day before it */
    var vBase = db.collection('visits').where('tenant_id', '==', T);
    var pV = vBase.where('last_at', '>=', from.toISOString()).get().catch(function (e) {
      if (!/failed-precondition/.test(code(e))) throw e;
      return vBase.get();                                   /* without Flow's index, the whole list once, as Insights does */
    }).then(function (q) { vis = rows(q); });
    var pS = Promise.all(ms.map(function (m) {
      return db.collection('dsched_pub').doc(m).get().then(function (s) {
        var list = null; try { list = s.exists ? JSON.parse((s.data() || {}).shifts) : null; } catch (e) { list = null; }
        if (!Array.isArray(list)) return;
        have.push(m); list.forEach(function (x) { if (x && typeof x === 'object') shifts.push(x); });
      });
    }));
    var p = Promise.all([pV, pS]).then(function () { return { visits: vis, shifts: shifts, have: have, months: ms, day: day, at: Date.now() }; });
    hist = { day: day, p: p };
    p.catch(function () { if (hist.p === p) hist = { day: '', p: null }; });      /* a failed read is asked again next time */
    return p;
  }

  /* ── tonight: worked out once a day ── */
  function loadForecast(again) {
    var now = new Date(), day = C.dayKey(new Date(C.night(now.getTime()).from));
    if (st.busy || (st.fcDay === day && !again)) return;
    st.busy = true; st.fcFail = '';
    history(null, again).then(function (H) {
      st.fc = C.forecast(H.visits, H.shifts, Date.now(), H.have); st.fc.read = H.visits.length + H.months.length; st.fcDay = day; st.busy = false; redraw();
    }).catch(function (e) {
      st.busy = false; st.fcDay = day;
      st.fcFail = /permission-denied/.test(code(e)) ? 'Pravix refused to show the visits or the schedule to this account.' : 'Couldn’t reach Pravix for tonight’s forecast.';
      redraw();
    });
  }

  /* the day turns over at midnight, and tonight at 7 AM */
  function tick() {
    if (!K) return;
    if (st.off && st.dk !== C.dayKey(new Date())) { listen(); redraw(); }
    if (st.fcDay && st.fcDay !== C.dayKey(new Date(C.night(Date.now()).from))) { loadForecast(); }
    var m = document.getElementById('ccTonightNow'); if (m && st.fc) place(m, st.fc);
  }
  function place(m, F) {
    var f = (Date.now() - F.from) / (F.to - F.from);
    m.hidden = !(f >= 0 && f < 1); if (!m.hidden) m.style.left = (f * 100).toFixed(2) + '%';
  }

  /* ── drawing ── */
  function liveCard() {
    var h = K.h, T = C.today(st.docs, st.dk), pill = h('p', { class: 'cc-live' + (st.fail ? ' is-calm' : '') }, [h('i', { 'aria-hidden': 'true' }), st.fail ? 'Not live' : 'Live']);
    var head = h('div', { class: 'cc-card-head' }, [h('h3', { id: 'ccTodayH', tabindex: '-1', text: 'Today so far' }), pill]);
    var kids;
    if (st.fail === 'rules') kids = [h('p', { class: 'cc-empty', id: 'ccTodayFail', text: 'Not available until the database rules are published. Treatment Sheets then keeps each open sheet’s charges for this page.' })];
    else if (st.fail) kids = [h('p', { class: 'cc-empty', id: 'ccTodayFail', text: 'Couldn’t reach Pravix. This comes back with the connection.' })];
    else if (!st.live) kids = [h('p', { class: 'cc-empty', role: 'status', text: 'Connecting to Treatment Sheets…' })];
    else {
      var part = T.total > 0 ? T.entered / T.total : 0, w = Math.max(T.entered > 0 ? 2 : 0, Math.round(part * 100));
      kids = [
        h('p', { class: 'cc-now-big', id: 'ccTodayTotal' }, [money(T.total)]),
        h('p', { class: 'cc-now-sub', id: 'ccTodaySub', text: T.sheets ? 'Charged today on ' + plural(T.sheets, 'treatment sheet', 'treatment sheets') + (T.closed ? ', ' + nf(T.closed) + ' closed since' : '') + ', priced by their codes.'
          : 'No charges on treatment sheets yet today.' }),
        h('div', { class: 'cc-now-meter', role: 'img', 'aria-label': money(T.entered) + ' of ' + money(T.total) + ' entered on the invoice' }, [h('i', { style: 'width:' + w + '%' })]),
        h('p', { class: 'cc-now-split', id: 'ccTodaySplit' }, [h('span', {}, [h('b', { text: money(T.entered) }), ' entered on the invoice']), h('span', {}, [h('b', { text: money(T.left) }), ' not yet'])]),
        T.unpriced ? h('p', { class: 'cc-ins-note is-warn', id: 'ccTodayUnpriced', text: plural(T.unpriced, 'line has', 'lines have') + ' no price in Treatment Sheets, so ' + (T.unpriced === 1 ? 'it adds' : 'they add') + ' nothing here.' }) : null,
        h('p', { class: 'cc-ins-note', id: 'ccTodayNote', text: 'A sheet’s figure moves whenever it is open on a screen in Treatment Sheets' + (T.oldest ? '; the least recent open sheet is as of ' + clock(T.oldest) : '') + '.' })
      ];
    }
    return h('section', { class: 'cc-card cc-pad cc-now', id: 'ccToday', 'aria-labelledby': 'ccTodayH' }, [head].concat(kids));
  }

  function tonightCard() {
    var h = K.h, F = st.fc;
    var head = h('div', { class: 'cc-card-head' }, [h('h3', { id: 'ccTonightH', tabindex: '-1', text: 'Tonight' }), h('span', { class: 'cc-note', text: '5 PM to 7 AM' })]);
    if (st.fcFail) return h('section', { class: 'cc-card cc-pad cc-now', id: 'ccTonight', 'aria-labelledby': 'ccTonightH' }, [head, h('p', { class: 'cc-empty', id: 'ccTonightFail', text: st.fcFail })]);
    if (!F) return h('section', { class: 'cc-card cc-pad cc-now', id: 'ccTonight', 'aria-labelledby': 'ccTonightH' }, [head, h('p', { class: 'cc-empty', role: 'status', text: 'Reading eight weeks of arrivals…' })]);
    var day = DAYS[F.weekday], line = C.headline(F), kids = [];
    if (!F.weeks) kids.push(h('p', { class: 'cc-empty', id: 'ccTonightEmpty', text: 'Not enough arrivals in Flow yet to know a usual ' + day + ' night.' }));
    else if (!F.published) kids.push(h('p', { class: 'cc-now-line is-quiet', id: 'ccTonightLine', text: 'Tonight’s schedule isn’t published yet.' }));
    else if (!F.doctorHours) kids.push(h('p', { class: 'cc-now-line is-warn', id: 'ccTonightLine', text: 'No doctor is on the schedule tonight.' }));
    else if (!line) kids.push(h('p', { class: 'cc-now-line is-quiet', id: 'ccTonightLine', text: 'Not enough published schedule in the last eight weeks to know a usual night.' }));
    else kids.push(h('p', { class: 'cc-now-line' + (F.pct >= 10 ? ' is-warn' : ''), id: 'ccTonightLine', text: line }));
    if (F.weeks) {
      var per = F.load != null ? Math.round(F.load * 100) / 100 : null, base = F.base != null ? Math.round(F.base * 100) / 100 : null;
      kids.push(h('p', { class: 'cc-now-sub', id: 'ccTonightSub', text: 'About ' + plural(Math.round(F.usual), 'pet usually arrives', 'pets usually arrive') + ' on a ' + day + ' night. ' +
        (F.doctorHours ? plural(F.doctors.length, 'doctor is', 'doctors are') + ' scheduled' + (F.doctors.length ? ' (' + F.doctors.map(function (x) { return 'Dr. ' + x; }).join(', ') + ')' : '') + ', ' + plural(F.doctorHours, 'doctor-hour', 'doctor-hours') + '.' : '') +
        (per != null && base != null ? ' That is ' + per + ' pets per doctor-hour; a usual night is ' + base + '.' : '') }));
      kids.push(chart(F));
      var R = C.runs(F.crunch);
      if (R.length) kids.push(h('p', { class: 'cc-ins-note is-warn', id: 'ccTonightCrunch', text: 'Busiest for each doctor: ' + R.map(function (r) { return C.hourName(r[0]) + ' to ' + C.hourName(r[1]); }).join(', ') + '.' }));
      kids.push(table(F));
    }
    kids.push(h('p', { class: 'cc-ins-note', id: 'ccTonightNote', text: 'From ' + ((F.weeks || C.WEEKS) === 1 ? 'last ' + day + '’s' : 'the last ' + (F.weeks || C.WEEKS) + ' ' + day + 's’') + ' arrivals in Flow and the published doctor schedule. Doctors only: technicians aren’t on a schedule in Pravix.' }));
    return h('section', { class: 'cc-card cc-pad cc-now', id: 'ccTonight', 'aria-labelledby': 'ccTonightH' }, [head].concat(kids));
  }
  /* one column an hour, the height the pets that usually arrive; amber where each doctor has more than a usual night gives.
     Under each column, the doctors on duty. One axis: the doctors are numbers, not a second scale */
  function chart(F) {
    var h = K.h, max = F.rows.reduce(function (a, r) { return Math.max(a, r.usual); }, 0) || 1;
    var said = F.rows.map(function (r) { return C.hourName(r.at) + ': ' + (Math.round(r.usual * 10) / 10) + ' pets, ' + plural(r.doctors, 'doctor', 'doctors') + (r.crunch ? ', busier than usual for each doctor' : ''); }).join('; ');
    var now = h('i', { class: 'cc-tn-now', id: 'ccTonightNow', 'aria-hidden': 'true' }); place(now, F);
    return h('figure', { class: 'cc-tn', id: 'ccTonightChart' }, [
      h('div', { class: 'cc-tn-plot', role: 'img', 'aria-label': 'Tonight, hour by hour. ' + said + '.' }, [
        h('div', { class: 'cc-tn-cols', 'aria-hidden': 'true' }, F.rows.map(function (r) {
          var pc = Math.round(r.usual / max * 100);
          return h('span', { class: 'cc-tn-col' + (r.crunch ? ' is-crunch' : ''), 'data-at': String(r.at), title: C.hourName(r.at) + ': about ' + (Math.round(r.usual * 10) / 10) + ' pets, ' + plural(r.doctors, 'doctor', 'doctors') },
            [h('i', { style: 'height:' + Math.max(r.usual > 0 ? 3 : 0, pc) + '%' })]);
        })),
        now
      ]),
      h('div', { class: 'cc-tn-docs', 'aria-hidden': 'true' }, F.rows.map(function (r) { return h('span', { class: r.doctors ? null : 'is-none', text: String(r.doctors) }); })),
      h('div', { class: 'cc-tn-axis', 'aria-hidden': 'true' }, F.rows.map(function (r, i) { return h('span', { text: i % 2 ? '' : C.hourName(r.at).replace(' ', '') }); })),
      h('figcaption', { class: 'cc-tn-key' }, [h('span', {}, [h('i', { class: 'is-pets' }), 'Pets usually arriving']), h('span', {}, [h('i', { class: 'is-crunch' }), 'More pets per doctor than a usual night']), h('span', {}, [h('i', { class: 'is-docs', text: '2' }), 'Doctors on duty that hour'])])
    ]);
  }
  function table(F) {
    var h = K.h;
    return h('details', { class: 'cc-more', id: 'ccTonightTable' }, [
      h('summary', { text: 'Hour by hour' }),
      h('table', { class: 'cc-ins-table' }, [
        h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Hour' }), h('th', { scope: 'col', text: 'Pets usually' }), h('th', { scope: 'col', text: 'Doctors' })])]),
        h('tbody', {}, F.rows.map(function (r) {
          return h('tr', { class: r.crunch ? 'is-crunch' : null }, [h('th', { scope: 'row', text: C.hourName(r.at) }), h('td', { text: String(Math.round(r.usual * 10) / 10) }),
            h('td', { text: r.doctors ? r.names.map(function (x) { return 'Dr. ' + x; }).join(', ') : 'None scheduled' })]);
        }))
      ])
    ]);
  }

  /* ── cc10 · compliance: anesthesia records of the last 12 weeks, read once a day ── */
  var ck = { recs: null, day: '', busy: false, fail: '', index: '', open: false };
  function loadChecks(again) {
    var day = C.dayKey(new Date());
    if (ck.busy || (ck.day === day && !again)) return;
    ck.busy = true; ck.fail = '';
    var first = new Date(C.monday(Date.now())); first = new Date(first.getFullYear(), first.getMonth(), first.getDate() - 77);
    var base = K.db.collection('anesia_records').where('tenant_id', '==', K.hospital.id);
    base.where('start', '>=', first.getTime()).get().catch(function (e) {
      if (!/failed-precondition/.test(code(e))) throw e;
      var m = /https:\/\/console\.firebase\.google\.com\/[^\s"')]+/.exec(String((e && e.message) || '')); ck.index = m ? m[0] : 'needed';
      return base.get();                                   /* without the index, every record once */
    }).then(function (q) { ck.recs = rows(q); ck.day = day; ck.busy = false; redraw(); })
      .catch(function (e) { ck.busy = false; ck.day = day; ck.fail = /permission-denied/.test(code(e)) ? 'Pravix refused to show anesthesia records to this account.' : 'Couldn’t reach Pravix for the anesthesia records.'; redraw(); });
  }
  var SERIES = [['confirm', 'Patient confirmed', 'is-a'], ['timeout', 'Time-out done', 'is-b'], ['signed', 'Signed on time', 'is-c']];
  function weekName(t, long) { return new Date(t).toLocaleDateString('en-US', long ? { month: 'long', day: 'numeric' } : { month: 'short', day: 'numeric' }); }
  function checksCard(kit) {
    K = kit; loadChecks();
    var h = K.h, head = h('div', { class: 'cc-card-head' }, [h('h3', { id: 'ccChecksH', tabindex: '-1', text: 'Safety checks' }), h('span', { class: 'cc-note', text: 'Anesthesia, the last 12 weeks' })]);
    function wrap(kids) { return h('section', { class: 'cc-card cc-pad cc-now cc-ck', id: 'ccChecks', 'aria-labelledby': 'ccChecksH' }, [head].concat(kids)); }
    if (ck.fail) return wrap([h('p', { class: 'cc-empty', id: 'ccChecksFail', text: ck.fail })]);
    if (!ck.recs) return wrap([h('p', { class: 'cc-empty', role: 'status', text: 'Reading anesthesia records…' })]);
    var X = C.compliance(ck.recs, Date.now(), 12), L = X.last, B = X.before;
    if (!X.total) return wrap([h('p', { class: 'cc-empty', id: 'ccChecksEmpty', text: 'No anesthesia cases ended in the last 12 weeks. Training records aren’t counted.' })]);
    var delta = L.all != null && B.all != null ? L.all - B.all : null;
    var kids = [
      h('div', { class: 'cc-ck-top' }, [
        h('div', { class: 'cc-ck-lead' }, [
          h('p', { class: 'cc-now-big', id: 'ccChecksAll', text: L.all == null ? '—' : L.all + '%' }),
          h('p', { class: 'cc-now-sub', id: 'ccChecksAllSub', text: L.all == null ? 'No case in the last 4 weeks is past its 24 hours to sign yet.' : 'of cases had all three in the last 4 weeks' +
            (delta == null ? '.' : delta === 0 ? ', the same as the 4 weeks before.' : ', ' + Math.abs(delta) + (Math.abs(delta) === 1 ? ' point ' : ' points ') + (delta > 0 ? 'up' : 'down') + ' from the 4 weeks before.') })
        ]),
        h('ul', { class: 'cc-ck-stats', id: 'ccChecksStats' }, SERIES.map(function (s) {
          var v = L[s[0]], b = B[s[0]];
          return h('li', {}, [h('i', { class: s[2], 'aria-hidden': 'true' }), h('span', {}, [h('b', { text: v == null ? '—' : v + '%' }), h('small', { text: s[1] + (v != null && b != null && v !== b ? ' · ' + (v > b ? '↑ ' : '↓ ') + Math.abs(v - b) : '') })])]);
        }))
      ]),
      chart12(X),
      h('details', { class: 'cc-more', id: 'ccChecksTable', open: ck.open, ontoggle: function (e) { ck.open = e.target.open; } }, [
        h('summary', { text: 'Week by week' }),
        h('table', { class: 'cc-ins-table' }, [
          h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Week of' }), h('th', { scope: 'col', text: 'Cases' })].concat(SERIES.map(function (s) { return h('th', { scope: 'col', text: s[1] }); })))]),
          h('tbody', {}, X.weeks.slice().reverse().map(function (w) {
            return h('tr', {}, [h('th', { scope: 'row', text: weekName(w.from, true) }), h('td', { text: String(w.cases) })].concat(SERIES.map(function (s) { var v = w.p[s[0]]; return h('td', { text: v == null ? '—' : v + '%' }); })));
          }))
        ])
      ]),
      h('p', { class: 'cc-ins-note', id: 'ccChecksNote', text: 'A case is an anesthesia record that has ended; training records aren’t counted. Confirmed and the time-out (all eight items) count when done before the incision. Signed on time is within 24 hours of the end of recovery' +
        (L.waiting ? '; ' + plural(L.waiting, 'record is', 'records are') + ' still within their 24 hours.' : '.') })
    ];
    if (ck.index) kids.push(h('p', { class: 'cc-ins-note is-warn', id: 'ccChecksIndex', text: 'Every anesthesia record was read for this: the database has no index for them by start time yet (anesia_records: tenant_id, then start).' }));
    return wrap(kids);
  }
  /* the three checks over 12 weeks: one axis, 0 to 100%. A line each, named at its end and in the legend; a pointer shows a week */
  function chart12(X) {
    var h = K.h, W = X.weeks, n = W.length, NS = 'http://www.w3.org/2000/svg';
    function x(i) { return (i + 0.5) / n * 100; }
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'cc-ck-svg'); svg.setAttribute('aria-hidden', 'true');
    [0, 50, 100].forEach(function (g) { var l = document.createElementNS(NS, 'line'); l.setAttribute('x1', '0'); l.setAttribute('x2', '100'); l.setAttribute('y1', String(100 - g)); l.setAttribute('y2', String(100 - g)); l.setAttribute('class', 'cc-ck-grid'); svg.appendChild(l); });
    var dots = [], ends = [];
    SERIES.forEach(function (s) {
      var seg = [];
      function flush() { if (seg.length > 1) { var p = document.createElementNS(NS, 'polyline'); p.setAttribute('points', seg.join(' ')); p.setAttribute('class', 'cc-ck-line ' + s[2]); svg.appendChild(p); } seg = []; }
      W.forEach(function (w, i) { var v = w.p[s[0]]; if (v == null) { flush(); return; } seg.push(x(i).toFixed(2) + ',' + (100 - v)); dots.push(h('i', { class: 'cc-ck-dot ' + s[2], style: 'left:' + x(i) + '%;top:' + (100 - v) + '%' })); });
      flush();
      for (var i = n - 1; i >= 0; i--) if (W[i].p[s[0]] != null) { ends.push({ s: s, v: W[i].p[s[0]], y: 100 - W[i].p[s[0]] }); break; }
    });
    /* the names at the line ends, pushed apart so they don't touch */
    ends.sort(function (a, b) { return a.y - b.y; });
    for (var k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 13) ends[k].y = ends[k - 1].y + 13;
    var tip = h('div', { class: 'cc-ck-tip', id: 'ccChecksTip', hidden: true }), cross = h('i', { class: 'cc-ck-cross', hidden: true });
    function show(e) {
      var r = plot.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n))), w = W[i];
      cross.hidden = false; cross.style.left = x(i) + '%'; tip.hidden = false;
      tip.replaceChildren(h('b', { text: 'Week of ' + weekName(w.from, true) }), h('small', { text: plural(w.cases, 'case', 'cases') + (i === n - 1 ? ' so far' : '') }));
      SERIES.forEach(function (s) { var v = w.p[s[0]]; tip.appendChild(h('span', {}, [h('i', { class: s[2] }), s[1] + ': ', h('b', { text: v == null ? '—' : v + '%' })])); });
      var right = x(i) < 55; tip.style.left = right ? 'calc(' + x(i) + '% + 12px)' : ''; tip.style.right = right ? '' : 'calc(' + (100 - x(i)) + '% + 12px)';      /* beside the line, never over the figures above */
    }
    function hide() { cross.hidden = true; tip.hidden = true; }
    var said = SERIES.map(function (s) { var e = ends.filter(function (q) { return q.s === s; })[0]; return s[1] + (e ? ' ' + e.v + '% in the latest week' : ''); }).join(', ');
    var MK = window.ccMore && window.ccMoreCore ? window.ccMore.marksFor(W.map(function (w) { return [window.ccMoreCore.iso(w.from), window.ccMoreCore.iso(w.from + 6 * 86400000 + 3600000)]; })) : { marks: [], notes: [] };      /* cc15: his notes, in the week they fall in */
    var plot = h('div', { class: 'cc-ck-plot', role: 'img', 'aria-label': 'The three checks over 12 weeks: ' + said + '. The same figures are in the table Week by week.', onpointermove: show, onpointerdown: show, onpointerleave: hide }, [svg].concat(dots, MK.marks, [cross, tip]));
    return h('figure', { class: 'cc-ck-fig', id: 'ccChecksChart' }, [
      h('figcaption', { class: 'cc-tn-key cc-ck-key' }, SERIES.map(function (s) { return h('span', {}, [h('i', { class: 'cc-ck-sw ' + s[2] }), s[1]]); })),
      h('div', { class: 'cc-ck-area' }, [
        h('div', { class: 'cc-ck-y', 'aria-hidden': 'true' }, [h('span', { style: 'top:0%', text: '100%' }), h('span', { style: 'top:50%', text: '50%' }), h('span', { style: 'top:100%', text: '0%' })]),
        plot,
        h('div', { class: 'cc-ck-ends', 'aria-hidden': 'true' }, ends.map(function (q) { return h('span', { class: q.s[2], style: 'top:' + q.y + '%' }, [h('b', { text: q.v + '%' }), ' ' + q.s[1]]); }))
      ]),
      h('div', { class: 'cc-ck-x', 'aria-hidden': 'true' }, W.map(function (w, i) { return h('span', { text: i % 3 === 2 || i === n - 1 ? weekName(w.from) : '' }); })),
      window.ccMore ? window.ccMore.legend(MK.notes, 'ccChecksChartNotes') : null
    ]);
  }

  function row(kit) {
    K = kit; listen(); loadForecast();
    if (!st.tick) st.tick = setInterval(tick, 30000);
    return K.h('div', { class: 'cc-ins-row is-2 cc-now-row', id: 'ccNow' }, [liveCard(), tonightCard()]);
  }
  function reset() { ck = { recs: null, day: '', busy: false, fail: '', index: '', open: false }; stopLive(); hist = { day: '', p: null }; clearInterval(st.tick); st = { dk: '', off: null, docs: [], live: false, fail: '', fc: null, fcDay: '', busy: false, fcFail: '', tick: 0 }; }

  window.ccNow = { row: row, checks: checksCard, reset: reset, tick: tick, history: history, records: function () { return ck.recs; },
    /* cc16: today's charges for Pulse too; the same listener, started by whichever page asks first */
    live: function (kit) { K = kit; st.pulse = true; listen(); if (!st.tick) st.tick = setInterval(tick, 30000); return { live: st.live, fail: st.fail, T: C.today(st.docs, st.dk) }; }, checksState: function () { return ck.recs ? C.compliance(ck.recs, Date.now(), 12) : null; },
    state: function () { return JSON.parse(JSON.stringify({ dk: st.dk, live: st.live, fail: st.fail, docs: st.docs.length, today: C.today(st.docs, st.dk), fc: st.fc, fcFail: st.fcFail })); },
    again: function () { loadForecast(true); } };
})();
