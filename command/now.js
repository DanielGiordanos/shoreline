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
  function redraw() { if (K && K.view() === 'insights') K.draw(); }

  /* ── tonight: reading, once a day ── */
  function loadForecast(again) {
    var now = new Date(), day = C.dayKey(new Date(C.night(now.getTime()).from));
    if (st.busy || (st.fcDay === day && !again)) return;
    st.busy = true; st.fcFail = '';
    var db = K.db, T = K.hospital.id, ms = C.months(now.getTime()), have = [], shifts = [], vis = [];
    var vBase = db.collection('visits').where('tenant_id', '==', T);
    var pV = vBase.where('last_at', '>=', C.since(now.getTime()).toISOString()).get().catch(function (e) {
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
    Promise.all([pV, pS]).then(function () {
      st.fc = C.forecast(vis, shifts, Date.now(), have); st.fc.read = vis.length + ms.length; st.fcDay = day; st.busy = false; redraw();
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

  function row(kit) {
    K = kit; listen(); loadForecast();
    if (!st.tick) st.tick = setInterval(tick, 30000);
    return K.h('div', { class: 'cc-ins-row is-2 cc-now-row', id: 'ccNow' }, [liveCard(), tonightCard()]);
  }
  function reset() { stopLive(); clearInterval(st.tick); st = { dk: '', off: null, docs: [], live: false, fail: '', fc: null, fcDay: '', busy: false, fcFail: '', tick: 0 }; }

  window.ccNow = { row: row, reset: reset, tick: tick,
    state: function () { return JSON.parse(JSON.stringify({ dk: st.dk, live: st.live, fail: st.fail, docs: st.docs.length, today: C.today(st.docs, st.dk), fc: st.fc, fcFail: st.fcFail })); },
    again: function () { loadForecast(true); } };
})();
