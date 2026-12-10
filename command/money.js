/* Pravix Command Center · Money, the page (cc11, Dec 9 2026).
   Three things, from records Pravix already keeps (the arithmetic is command/money-core.js):
   - This month's forecast   charges and relief spending to the last day, from the pace so far, against last month, the
                             owner's charges target and the schedule's relief budget.
   - Left off the invoice    the lines still not entered on the invoice when each sheet closed, week by week, by service, by
                             doctor, and the codes most often forgotten.
   - Discounts and waivers   lines a doctor waived and care levels billed lower than charted: the total, who, which codes,
                             and how often each doctor's sheets have one against the hospital as a whole. Lines not charged as
                             corrections (charted in error, included in another charge, entered under another code) are kept
                             apart: they aren't money given away.

   What it reads, once per window and again only when "Count again" is pressed:
   - sheets      closed in the weeks shown and since the first of last month (closed_on, ten days to a question, as Insights asks)
   - dsched_pub/{yyyy-mm}, dsched_private/{year}   last month's and this month's published schedule and its rates
   - pvx_config/{hospital}/owner/money             the owner's monthly charges target. The one thing this page writes, and only
                                                   when he sets it. Nobody else can read it.
   Patients' names come with the sheets (the database gives whole records) but are never drawn here. */
(function () {
  'use strict';
  var C = window.ccMoneyCore, I = window.ccInsightsCore, K = null, U = null;
  var st = { win: '12w', got: {}, busy: '', fail: '', turn: 0, edit: false, saving: '', targets: null, tErr: '', open: {} };
  function fresh() { st = { win: '12w', got: {}, busy: '', fail: '', turn: st.turn + 1, edit: false, saving: '', targets: null, tErr: '', open: {} }; }

  function code(e) { return String((e && e.code) || ''); }
  function rows(q) { var out = []; q.forEach(function (x) { var d = x.data() || {}; d._id = x.id; out.push(d); }); return out; }
  function chunks(a, n) { var o = []; for (var i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; }
  function byValues(q, field, values, R) {
    return Promise.all(chunks(values, 10).map(function (part) {
      return q.where(field, 'in', part).get().then(function (s) { var r = rows(s); R.reads += Math.max(1, r.length); return r; }).catch(function (e) {
        if (!/failed-precondition|invalid-argument/.test(code(e))) throw e;
        return Promise.all(part.map(function (v) { return q.where(field, '==', v).get().then(function (s) { var r = rows(s); R.reads += Math.max(1, r.length); return r; }); }))
          .then(function (L) { return [].concat.apply([], L); });
      });
    })).then(function (L) { return [].concat.apply([], L); });
  }
  function targetRef() { return K.db.collection('pvx_config').doc(K.hospital.id).collection('owner').doc('money'); }

  function load(id, again) {
    if (st.busy || (st.got[id] && !again)) return;
    var mine = st.turn, now = new Date(), win = C.weeks(id, now), span = C.reach(win, now), db = K.db, T = K.hospital.id;
    var R = { win: win, at: now, reads: 0, notes: {}, sheets: [], shifts: [], fins: {}, published: [] };
    st.busy = id; st.fail = '';
    var days = []; for (var d = span.from; d < span.to; d = I.addDays(d, 1)) days.push(I.dayKey(d));
    var pSheets = byValues(K.db.collection('sheets').where('tenant_id', '==', T).where('status', '==', 'closed'), 'closed_on', days, R).then(function (L) {
      var seen = {}; L.forEach(function (s) { if (!seen[s._id]) { seen[s._id] = 1; R.sheets.push(s); } });
    });
    var ms = [C.monthOf(now, 1), C.monthOf(now)], years = {};
    ms.forEach(function (m) { years[m.y] = 1; });
    var pPub = Promise.all(ms.map(function (m) {
      return db.collection('dsched_pub').doc(m.key).get().then(function (s) {
        R.reads++;
        var list = null; try { list = s.exists ? JSON.parse((s.data() || {}).shifts) : null; } catch (e) { list = null; }
        if (!Array.isArray(list)) return;
        R.published.push(m.key); list.forEach(function (x) { if (x && typeof x === 'object') R.shifts.push(x); });
      });
    })).catch(function () { R.notes.sched = true; });
    var pFin = Promise.all(Object.keys(years).map(function (y) {
      return db.collection('dsched_private').doc(y).get().then(function (s) {
        R.reads++;
        try { var f = s.exists ? JSON.parse((s.data() || {}).finance) : null; if (f && typeof f === 'object') R.fins[y] = f; } catch (e) {}
      });
    })).catch(function () { R.notes.fin = true; });
    /* his target: a refusal (the rules for it aren't published yet) leaves the page standing */
    var pTarget = st.targets && !again ? Promise.resolve() : targetRef().get().then(function (s) {
      R.reads++; var x = s.exists ? s.data() : null; st.targets = x && x.targets && typeof x.targets === 'object' ? x.targets : {}; st.tErr = '';
    }, function (e) { if (!st.targets) st.targets = {}; st.tErr = /permission-denied/.test(code(e)) ? 'refused' : 'offline'; });

    Promise.all([pSheets, pPub, pFin, pTarget]).then(function () {
      if (mine !== st.turn) return;
      st.busy = ''; st.got[id] = R; K.say('Money for ' + win.label.replace(/^The /, 'the ') + ' is ready.'); K.draw();
    }).catch(function (e) {
      if (mine !== st.turn) return;
      st.busy = '';
      st.fail = /permission-denied/.test(code(e)) ? 'Pravix refused to show these records to this account.' : 'Couldn’t reach Pravix. Check the connection, then try again.';
      K.draw();
    });
    K.draw();
  }
  function figures(R) {
    return { leak: C.leaks(R.sheets, R.win), give: C.giveaways(R.sheets, R.win),
             fc: C.forecast(R.sheets, R.shifts, R.fins, R.at, st.targets || {}, R.published) };
  }

  /* ── drawing ── */
  var M = function (n) { return I.money(n); };
  function short(n) { n = Number(n || 0); return n >= 1e6 ? '$' + (Math.round(n / 1e5) / 10) + 'M' : n >= 1e5 ? '$' + Math.round(n / 1e3) + 'k' : n >= 1e3 ? '$' + (Math.round(n / 100) / 10) + 'k' : '$' + Math.round(n); }
  function focusAfter(id) { requestAnimationFrame(function () { var e = document.getElementById(id); if (e) e.focus(); }); }      /* the page draws on the next frame */
  function weekName(t, long) { return new Date(t).toLocaleDateString('en-US', long ? { month: 'long', day: 'numeric' } : { month: 'short', day: 'numeric' }); }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function svgEl(tag, attrs) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }

  /* a week a column: one quiet colour; a pointer or a finger lights a week and names it. The latest week is this week so far */
  function weekChart(id, weeks, o) {
    var h = K.h, n = weeks.length, max = weeks.reduce(function (a, w) { return Math.max(a, w.amt); }, 0);
    var tip = h('div', { class: 'cc-ck-tip cc-mo-tip', hidden: true }), on = null;
    var cols = weeks.map(function (w, i) {
      return h('span', { class: 'cc-mo-col' + (i === n - 1 ? ' is-now' : ''), 'data-i': String(i) }, [h('i', { style: 'height:' + (max ? Math.max(w.amt > 0 ? 3 : 0, Math.round(w.amt / max * 100)) : 0) + '%' })]);
    });
    function show(e) {
      var r = plot.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n))), w = weeks[i];
      if (on) on.classList.remove('is-on'); on = cols[i]; on.classList.add('is-on');
      tip.hidden = false; tip.replaceChildren(h('b', { text: 'Week of ' + weekName(w.from, true) + (i === n - 1 ? ', so far' : '') }), h('span', { text: o.tip(w) }));
      var x = (i + 0.5) / n * 100, right = x < 55; tip.style.left = right ? 'calc(' + x + '% + 10px)' : ''; tip.style.right = right ? '' : 'calc(' + (100 - x) + '% + 10px)';
    }
    function hide() { if (on) on.classList.remove('is-on'); on = null; tip.hidden = true; }
    var top = weeks.reduce(function (a, w, i) { return w.amt > (a < 0 ? -1 : weeks[a].amt) ? i : a; }, -1);
    var said = o.label + ', ' + n + ' weeks. ' + (max ? 'Most in a week: ' + M(max) + ', the week of ' + weekName(weeks[top].from, true) + '. This week so far: ' + M(weeks[n - 1].amt) + '.' : 'None in these weeks.') + ' The same figures are in the table Week by week.';
    var plot = h('div', { class: 'cc-mo-plot', role: 'img', 'aria-label': said, style: '--mo-cols:' + n, onpointermove: show, onpointerdown: show, onpointerleave: hide }, [h('div', { class: 'cc-mo-cols', 'aria-hidden': 'true' }, cols), tip]);
    var every = n > 14 ? 4 : n > 6 ? 3 : 1;
    return h('figure', { class: 'cc-mo-fig', id: id }, [
      h('div', { class: 'cc-mo-area' }, [
        h('div', { class: 'cc-ck-y', 'aria-hidden': 'true' }, [h('span', { style: 'top:0%', text: max ? short(max) : '' }), h('span', { style: 'top:100%', text: '$0' })]),
        plot
      ]),
      h('div', { class: 'cc-mo-x', style: '--mo-cols:' + n, 'aria-hidden': 'true' }, weeks.map(function (w, i) { return h('span', { text: (n - 1 - i) % every === 0 ? (i === n - 1 ? 'This week' : weekName(w.from)) : '' }); }))
    ]);
  }
  function weekTable(id, weeks, cols) {
    var h = K.h;
    return h('details', { class: 'cc-more', id: id, open: !!st.open[id], ontoggle: function (e) { st.open[id] = e.target.open; } }, [
      h('summary', { text: 'Week by week' }),
      h('table', { class: 'cc-ins-table' }, [
        h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Week of' })].concat(cols.map(function (c) { return h('th', { scope: 'col', text: c[0] }); })))]),
        h('tbody', {}, weeks.slice().reverse().map(function (w, i) {
          return h('tr', {}, [h('th', { scope: 'row', text: weekName(w.from, true) + (i === 0 ? ' (so far)' : '') })].concat(cols.map(function (c) { return h('td', { text: c[1](w) }); })));
        }))
      ])
    ]);
  }
  function codeTable(id, codes, head, more) {
    var h = K.h, top = codes.slice(0, 8);
    var t = h('table', { class: 'cc-ins-table cc-mo-codes', id: id }, [
      h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Code' }), h('th', { scope: 'col', text: 'Item' }), h('th', { scope: 'col', text: head }), h('th', { scope: 'col', text: 'Dollars' })])]),
      h('tbody', {}, top.map(function (r) { return h('tr', {}, [h('th', { scope: 'row', text: r.code || '—' }), h('td', { text: r.label || r.name }), h('td', { text: U.nf(r.n) }), h('td', { text: M(r.amt) })]); }))
    ]);
    return [t, codes.length > 8 ? U.note(more(codes.length - 8)) : null];
  }
  function sortBy(map, f) { return I.ranked(map, f).filter(function (r) { return r[f] > 0; }); }

  /* ── the forecast ── */
  function forecastCard(F, R) {
    var h = K.h, fc = F.fc, ch = fc.charges, rl = fc.relief, now = R.at, mo = C.monthName(fc.month, now), lm = C.monthName(ch.last.month, now);
    var last = mo + ' ' + fc.days;
    var lead = fc.ready
      ? [h('span', { class: 'cc-stat-label', text: 'By ' + last + ', at this pace' }), h('b', { class: 'cc-mo-big', id: 'ccMoProjected', text: M(ch.projected) }),
         h('span', { class: 'cc-stat-sub', id: 'ccMoPace', text: M(ch.sofar) + ' so far · ' + M(ch.pace) + ' a day over ' + U.plural(fc.done, 'full day', 'full days') }) ]
      : [h('span', { class: 'cc-stat-label', text: 'So far in ' + mo }), h('b', { class: 'cc-mo-big', id: 'ccMoProjected', text: M(ch.sofar) }),
         h('span', { class: 'cc-stat-sub', id: 'ccMoPace', text: 'The forecast starts on the ' + ordinal(fc.from) + ', after ' + C.MIN_DAYS + ' full days.' }) ];
    var tg = ch.target, end = fc.ready ? ch.projected : ch.sofar;
    var vs = [
      h('div', {}, [h('dt', { text: lm + ', the whole month' }), h('dd', { id: 'ccMoLast', text: ch.last.sheets ? M(ch.last.total) : '—' })]),
      fc.done ? h('div', {}, [h('dt', { text: lm + ' by the ' + ordinal(Math.min(fc.done, ch.last.days)) }), h('dd', { id: 'ccMoSame', text: ch.last.sheets ? M(ch.last.same) : '—' })]) : null,
      fc.done ? h('div', {}, [h('dt', { text: mo + ' by the ' + ordinal(fc.done) }), h('dd', { id: 'ccMoFinished', text: M(ch.finished) })]) : null,
      h('div', { class: 'is-total' }, [h('dt', { text: 'Your target for ' + mo }), h('dd', { id: 'ccMoTarget' }, [tg ? M(tg.amt) : 'Not set'])])
    ];
    var talk = tg && fc.ready ? (ch.projected >= tg.amt ? 'On pace for ' + U.pct(ch.projected, tg.amt) + '% of your target.' : 'On pace for ' + U.pct(ch.projected, tg.amt) + '% of your target: ' + M(tg.amt - ch.projected) + ' short.') : '';
    var vsLast = fc.ready && ch.last.sheets ? (ch.projected >= ch.last.total ? M(ch.projected - ch.last.total) + ' more than ' + lm + '.' : M(ch.last.total - ch.projected) + ' less than ' + lm + '.') : '';
    var charges = h('div', { class: 'cc-mo-half', id: 'ccMoCharges' }, [
      h('h4', { class: 'cc-ins-h', text: 'Charges' }),
      h('div', { class: 'cc-mo-lead' }, lead),
      talk || vsLast ? h('p', { class: 'cc-mo-say', id: 'ccMoSay', text: [talk, vsLast].filter(Boolean).join(' ') }) : null,
      paceChart(fc, now),
      h('dl', { class: 'cc-ledger', id: 'ccMoVs' }, vs),
      targetEditor(fc, mo, tg)
    ]);

    var b = rl.budget, total = rl.total, part = function (v) { return b ? Math.min(100, v / Math.max(b, total) * 100) : total ? v / total * 100 : 0; };
    var relief = h('div', { class: 'cc-mo-half', id: 'ccMoRelief' }, [
      h('h4', { class: 'cc-ins-h', text: 'Relief doctors' }),
      h('div', { class: 'cc-mo-lead' }, [h('span', { class: 'cc-stat-label', text: 'By ' + last + ', as scheduled' }), h('b', { class: 'cc-mo-big', id: 'ccMoRelTotal', text: rl.published ? M(total) : '—' }),
        h('span', { class: 'cc-stat-sub', id: 'ccMoRelSub', text: !rl.published ? mo + '’s schedule isn’t published yet.' : U.plural(rl.shifts, 'relief shift', 'relief shifts') + (b ? ' · ' + U.pct(total, b) + '% of the budget' : '') })]),
      rl.published && (total || b) ? h('div', { class: 'cc-meter', id: 'ccMoBudget' }, [
        h('div', { class: 'cc-meter-top' }, [h('b', { text: b ? M(total) + ' of ' + M(b) : M(total) }), h('span', { text: b ? (total > b ? M(total - b) + ' over the budget' : M(b - total) + ' left in the budget') : 'No budget on the schedule' })]),
        h('div', { class: 'cc-mo-track' + (b && total > b ? ' is-over' : ''), role: 'img', 'aria-label': M(rl.spent) + ' worked so far and ' + M(rl.scheduled) + ' still scheduled' + (b ? ', against a budget of ' + M(b) : '') + '.' }, [
          h('i', { class: 'is-spent', style: 'width:' + part(rl.spent) + '%' }), h('i', { class: 'is-sched', style: 'width:' + part(rl.scheduled) + '%' }),
          b && total > b ? h('b', { class: 'cc-mo-line', style: 'left:' + (b / total * 100) + '%' }) : null
        ]),
        h('div', { class: 'cc-tn-key cc-mo-key' }, [h('span', {}, [h('i', { class: 'is-spent' }), 'Worked so far ' + M(rl.spent)]), h('span', {}, [h('i', { class: 'is-sched' }), 'Still scheduled ' + M(rl.scheduled) + (rl.rest ? ' (' + U.plural(rl.rest, 'shift', 'shifts') + ')' : '')])])
      ]) : null,
      h('dl', { class: 'cc-ledger', id: 'ccMoRelVs' }, [
        h('div', {}, [h('dt', { text: lm + ', the whole month' }), h('dd', { id: 'ccMoRelLast', text: rl.last.published ? M(rl.last.total) : 'Not published' })]),
        rl.published && rl.last.published ? h('div', {}, [h('dt', { text: 'Against ' + lm }), h('dd', { text: total >= rl.last.total ? '+' + M(total - rl.last.total) : '−' + M(rl.last.total - total) })]) : null
      ]),
      U.note('Relief can be forecast exactly: the rest of the month is already on the published schedule, priced at its own rates with approved bonuses. A shift added or changed moves it.'),
      rl.unpriced || R.notes.fin ? U.note('The schedule’s rates couldn’t be read' + (rl.unpriced ? ', so ' + U.plural(rl.unpriced, 'shift has', 'shifts have') + ' hours but no cost' : '') + '.', true) : null,
      R.notes.sched ? U.note('The doctor schedule couldn’t be read.', true) : null
    ]);
    return U.card('ccMoForecast', mo + ' forecast', 'From the pace so far and the published schedule', [h('div', { class: 'cc-ins-body' }, [h('div', { class: 'cc-mo-2' }, [charges, relief]),
      U.note('Charges are counted when a sheet closes, priced by its codes. The forecast carries the pace of the month’s full days to its last day; sheets still open now add to it as they close.')])]);
  }

  /* the month's charges as a running total: so far, the forecast to the last day, last month, and the target. One axis, dollars */
  function paceChart(fc, now) {
    var h = K.h, ch = fc.charges, D = fc.days, td = fc.today, lc = ch.last.cum, tg = ch.target;
    var top = Math.max(ch.sofar, ch.projected || 0, ch.last.total, tg ? tg.amt : 0) * 1.08 || 1;
    function x(day) { return (day - 1) / Math.max(1, D - 1) * 100; }
    function y(v) { return 100 - v / top * 100; }
    var svg = svgEl('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', class: 'cc-ck-svg', 'aria-hidden': 'true' });
    [0, 0.5, 1].forEach(function (g) { svg.appendChild(svgEl('line', { x1: 0, x2: 100, y1: 100 - g * 100, y2: 100 - g * 100, class: 'cc-ck-grid' })); });
    if (tg) svg.appendChild(svgEl('line', { x1: 0, x2: 100, y1: y(tg.amt), y2: y(tg.amt), class: 'cc-mo-ln is-target' }));
    var lp = []; for (var d = 1; d <= Math.min(D, lc.length); d++) lp.push(x(d).toFixed(2) + ',' + y(lc[d - 1]).toFixed(2));
    if (ch.last.sheets && lp.length > 1) svg.appendChild(svgEl('polyline', { points: lp.join(' '), class: 'cc-mo-ln is-last' }));
    var cp = ch.cum.map(function (v, i) { return x(i + 1).toFixed(2) + ',' + y(v).toFixed(2); });
    if (fc.ready) svg.appendChild(svgEl('polyline', { points: x(td).toFixed(2) + ',' + y(ch.sofar).toFixed(2) + ' ' + x(D) + ',' + y(ch.projected).toFixed(2), class: 'cc-mo-ln is-ahead' }));
    if (cp.length > 1) svg.appendChild(svgEl('polyline', { points: cp.join(' '), class: 'cc-mo-ln is-now' }));
    var dot = h('i', { class: 'cc-mo-dot', style: 'left:' + x(td) + '%;top:' + y(ch.sofar) + '%' });
    /* the names at the right edge, pushed apart so they don't touch */
    var ends = [];
    if (fc.ready) ends.push({ c: 'is-ahead', y: y(ch.projected), t: 'Forecast', v: short(ch.projected) });
    if (ch.last.sheets) ends.push({ c: 'is-last', y: y(ch.last.total), t: C.monthName(ch.last.month, now), v: short(ch.last.total) });
    if (tg) ends.push({ c: 'is-target', y: y(tg.amt), t: 'Target', v: short(tg.amt) });
    ends.sort(function (a, b) { return a.y - b.y; });
    for (var k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 14) ends[k].y = ends[k - 1].y + 14;
    var tip = h('div', { class: 'cc-ck-tip', hidden: true }), cross = h('i', { class: 'cc-ck-cross', hidden: true });
    var mo = C.monthName(fc.month, now), lm = C.monthName(ch.last.month, now);
    function show(e) {
      var r = plot.getBoundingClientRect(), day = Math.max(1, Math.min(D, Math.round((e.clientX - r.left) / r.width * (D - 1)) + 1));
      cross.hidden = false; cross.style.left = x(day) + '%'; tip.hidden = false;
      var kids = [h('b', { text: mo + ' ' + day })];
      if (day <= td) kids.push(h('span', {}, [h('i', { class: 'is-now' }), (day === td ? 'So far: ' : 'By then: '), h('b', { text: M(ch.cum[day - 1]) })]));
      else if (fc.ready) kids.push(h('span', {}, [h('i', { class: 'is-ahead' }), 'Forecast: ', h('b', { text: M(ch.sofar + ch.pace * (day - td)) })]));
      if (ch.last.sheets && day <= lc.length) kids.push(h('span', {}, [h('i', { class: 'is-last' }), lm + ' by then: ', h('b', { text: M(lc[day - 1]) })]));
      if (tg) kids.push(h('span', {}, [h('i', { class: 'is-target' }), 'Target: ', h('b', { text: M(tg.amt) })]));
      tip.replaceChildren.apply(tip, kids);
      var right = x(day) < 55; tip.style.left = right ? 'calc(' + x(day) + '% + 12px)' : ''; tip.style.right = right ? '' : 'calc(' + (100 - x(day)) + '% + 12px)';
    }
    function hide() { cross.hidden = true; tip.hidden = true; }
    var said = mo + ' so far: ' + M(ch.sofar) + ' by the ' + ordinal(td) + (fc.ready ? '; at this pace ' + M(ch.projected) + ' by the ' + ordinal(D) : '') + (ch.last.sheets ? '. ' + lm + ': ' + M(ch.last.total) + ' for the whole month' : '') + (tg ? '. Target: ' + M(tg.amt) : '') + '.';
    var plot = h('div', { class: 'cc-ck-plot cc-mo-pace', role: 'img', 'aria-label': said, onpointermove: show, onpointerdown: show, onpointerleave: hide }, [svg, dot, cross, tip]);
    var key = [h('span', {}, [h('i', { class: 'cc-mo-sw is-now' }), mo + ' so far'])];
    if (fc.ready) key.push(h('span', {}, [h('i', { class: 'cc-mo-sw is-ahead' }), 'Forecast']));
    if (ch.last.sheets) key.push(h('span', {}, [h('i', { class: 'cc-mo-sw is-last' }), lm]));
    if (tg) key.push(h('span', {}, [h('i', { class: 'cc-mo-sw is-target' }), 'Target']));
    var xs = [1, 8, 15, 22, D];
    return h('figure', { class: 'cc-ck-fig cc-mo-pacefig', id: 'ccMoChart' }, [
      h('figcaption', { class: 'cc-tn-key cc-mo-key' }, key),
      h('div', { class: 'cc-ck-area cc-mo-parea' }, [
        h('div', { class: 'cc-ck-y', 'aria-hidden': 'true' }, [h('span', { style: 'top:' + y(top / 1.08) + '%', text: short(top / 1.08) }), h('span', { style: 'top:100%', text: '$0' })]),
        plot,
        h('div', { class: 'cc-ck-ends', 'aria-hidden': 'true' }, ends.map(function (q) { return h('span', { class: q.c, style: 'top:' + q.y + '%' }, [h('b', { text: q.v }), ' ' + q.t]); }))
      ]),
      h('div', { class: 'cc-mo-px', 'aria-hidden': 'true' }, xs.map(function (d) { return h('span', { style: 'left:' + x(d) + '%', text: d === 1 ? mo.slice(0, 3) + ' 1' : String(d) }); }))
    ]);
  }

  /* his target: set here, saved to his own record, kept for the months after until he changes it */
  function targetEditor(fc, mo, tg) {
    var h = K.h;
    var msg = st.saving || (st.tErr === 'refused' ? 'Pravix refused to read your target. It works on this screen until you sign out.' : '');
    if (!st.edit) return h('div', { class: 'cc-mo-tg' }, [
      h('button', { type: 'button', class: 'cc-btn is-quiet', id: 'ccMoTargetEdit', onclick: function () { st.edit = true; st.saving = ''; K.draw(); focusAfter('ccMoTargetIn'); } },
        [tg ? (tg.own ? 'Change the target' : 'Change the target for ' + mo) : 'Set a target']),
      tg && !tg.own ? h('span', { class: 'cc-note', text: 'Carried from ' + C.monthName(tg.from) + '.' }) : null,
      msg ? h('span', { class: 'cc-note', id: 'ccMoTargetMsg', role: 'status', text: msg }) : null
    ]);
    var inp = h('input', { type: 'text', inputmode: 'decimal', id: 'ccMoTargetIn', autocomplete: 'off', value: tg ? String(tg.amt) : '', 'aria-describedby': 'ccMoTargetHelp',
      onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); saveTarget(fc.month, inp.value); } if (e.key === 'Escape') { st.edit = false; st.saving = ''; K.draw(); focusAfter('ccMoTargetEdit'); } } });
    return h('div', { class: 'cc-mo-tg is-edit' }, [
      h('label', { class: 'cc-mo-tgfield', for: 'ccMoTargetIn' }, [h('span', { text: 'Charges target for ' + mo }), h('span', { class: 'cc-mo-dollar' }, ['$', inp])]),
      h('button', { type: 'button', class: 'cc-btn is-primary', id: 'ccMoTargetSave', onclick: function () { saveTarget(fc.month, inp.value); }, text: 'Save' }),
      h('button', { type: 'button', class: 'cc-btn is-quiet', id: 'ccMoTargetCancel', onclick: function () { st.edit = false; st.saving = ''; K.draw(); focusAfter('ccMoTargetEdit'); }, text: 'Cancel' }),
      h('p', { class: 'cc-note', id: 'ccMoTargetHelp', role: 'status', text: st.saving || 'Yours alone: nobody else sees it. It stays for the months after until you change it. Leave it empty to remove ' + mo + '’s.' })
    ]);
  }
  function saveTarget(key, raw) {
    var t = String(raw || '').replace(/[$,\s]/g, ''), n = t === '' ? null : Number(t);
    if (t !== '' && !(isFinite(n) && n > 0 && n < 1e9)) { st.saving = 'Type the month’s target in dollars, like 450000.'; K.draw(); requestAnimationFrame(function () { var i = document.getElementById('ccMoTargetIn'); if (i) { i.value = raw; i.focus(); } }); return; }
    var next = Object.assign({}, st.targets || {});
    if (n == null) delete next[key]; else next[key] = Math.round(n * 100) / 100;
    var keys = Object.keys(next).sort(); while (keys.length > 36) delete next[keys.shift()];      /* three years of months is plenty */
    st.targets = next; st.edit = false; st.saving = 'Saving…'; focusAfter('ccMoTargetEdit');
    Object.keys(st.got).forEach(function (k) { if (st.got[k]) st.got[k].fig = null; });
    K.draw();
    var fb = window.firebase, u = fb && fb.auth && fb.auth().currentUser;
    targetRef().set({ targets: next, updated_at: fb.firestore.FieldValue.serverTimestamp(), updated_by_uid: u ? u.uid : '' }).then(function () {
      st.saving = n == null ? 'Target removed.' : 'Target saved.'; st.tErr = ''; K.say(st.saving); K.draw();
    }, function (e) {
      st.saving = /permission-denied/.test(code(e)) ? 'Pravix refused to save it. It works on this screen until you sign out.' : 'Not saved: no connection. It works on this screen; try again later.'; K.draw();
    });
  }

  /* ── left off the invoice ── */
  function leakCard(F, R) {
    var h = K.h, L = F.leak, docs = sortBy(L.doctors, 'amt'), svcs = sortBy(L.services, 'amt'), codes = I.ranked(L.codes, 'n').sort(function (a, b) { return (b.n - a.n) || (b.amt - a.amt); });
    var body = !L.checked ? [U.empty('No treatment sheet with a charge check closed in these weeks.')] : [
      h('div', { class: 'cc-mo-lead' }, [h('span', { class: 'cc-stat-label', text: 'Not entered on the invoice when the sheet closed' }), h('b', { class: 'cc-mo-big', id: 'ccMoLeakTotal', text: M(L.total) }),
        h('span', { class: 'cc-stat-sub', id: 'ccMoLeakSub', text: L.sheets ? U.plural(L.lines, 'line', 'lines') + ' on ' + U.plural(L.sheets, 'sheet', 'sheets') + ' of ' + U.nf(L.checked) + ' · ' + share(L.total, L.charged) + ' of charges' + (L.review ? ' · ' + U.nf(L.review) + ' sent to review' : '') : 'Every line was entered or waived on all ' + U.plural(L.checked, 'sheet', 'sheets') + '.' })]),
      weekChart('ccMoLeakChart', L.weeks, { label: 'Charges not entered, week by week', tip: function (w) { return w.amt ? M(w.amt) + ' · ' + U.plural(w.lines, 'line', 'lines') + ' on ' + U.plural(w.sheets, 'sheet', 'sheets') : 'Nothing left off'; } }),
      weekTable('ccMoLeakWeeks', L.weeks, [['Not entered', function (w) { return M(w.amt); }], ['Lines', function (w) { return U.nf(w.lines); }], ['Sheets', function (w) { return U.nf(w.sheets); }]]),
      L.total ? h('div', { class: 'cc-mo-3' }, [
        h('div', {}, [h('h4', { class: 'cc-ins-h', text: 'By service' }), U.bars(svcs, { plain: true, size: function (r) { return r.amt; }, value: function (r) { return M(r.amt); }, sub: function (r) { return U.plural(r.n, 'sheet', 'sheets'); } })]),
        h('div', { id: 'ccMoLeakDocs' }, [h('h4', { class: 'cc-ins-h', text: 'By doctor on the case' }), U.bars(docs.slice(0, 6), { size: function (r) { return r.amt; }, value: function (r) { return M(r.amt); }, sub: function (r) { return 'on ' + U.nf(r.n) + ' of ' + U.plural(r.sheets, 'sheet', 'sheets'); } }),
          docs.length > 6 ? U.note(U.plural(docs.length - 6, 'more doctor', 'more doctors') + ' in the CSV.') : null]),
        h('div', {}, [h('h4', { class: 'cc-ins-h', text: 'Most often forgotten' })].concat(codeTable('ccMoLeakCodes', codes, 'Times', function (n) { return U.plural(n, 'more code', 'more codes') + ' in the CSV.'; })))
      ]) : null,
      U.note('A line counts here when it was neither entered nor marked “Won’t charge” at the charge check. A sheet closed anyway is sent to review; Pravix doesn’t see whether it was entered afterwards.')
    ];
    return U.card('ccMoLeak', 'Left off the invoice', 'From each sheet’s charge check', [h('div', { class: 'cc-ins-body' }, body)]);
  }
  function share(a, b) { if (!(b > 0)) return '—'; var p = a / b * 100; return (p > 0 && p < 0.1 ? '<0.1' : p < 10 ? (Math.round(p * 10) / 10) : Math.round(p)) + '%'; }

  /* ── discounts and waivers ── */
  function giveCard(F) {
    var h = K.h, G = F.give, R2 = C.reasons(G), disc = R2.filter(function (r) { return r.kind === 'discount'; }), corr = R2.filter(function (r) { return r.kind !== 'discount'; });
    var who = sortBy(G.who, 'amt'), docs = I.ranked(G.doctors, 'amt').filter(function (r) { return r.sheets > 0; }).sort(function (a, b) { return (b.amt - a.amt) || (b.share - a.share); }).filter(function (r) { return r.amt > 0; });
    var codes = sortBy(G.codes, 'amt'), hosp = Math.round(G.share * 100);
    var body = !G.checked ? [U.empty('No treatment sheet with a charge check closed in these weeks.')] : [
      h('div', { class: 'cc-mo-lead' }, [h('span', { class: 'cc-stat-label', text: 'Given away: waived by a doctor or billed at a lower care level' }), h('b', { class: 'cc-mo-big', id: 'ccMoGiveTotal', text: M(G.discount) }),
        h('span', { class: 'cc-stat-sub', id: 'ccMoGiveSub', text: G.sheets ? 'On ' + U.nf(G.sheets) + ' of ' + U.plural(G.checked, 'sheet', 'sheets') + ' (' + hosp + '%) · ' + M(G.waived) + ' waived · ' + M(G.lowered) + ' in lower care levels' : 'Nothing waived and no care level billed lower on ' + U.plural(G.checked, 'sheet', 'sheets') + '.' })]),
      weekChart('ccMoGiveChart', G.weeks, { label: 'Given away, week by week', tip: function (w) { return w.amt ? M(w.amt) + ' on ' + U.plural(w.sheets, 'sheet', 'sheets') : 'Nothing given away'; } }),
      weekTable('ccMoGiveWeeks', G.weeks, [['Given away', function (w) { return M(w.amt); }], ['Sheets', function (w) { return U.nf(w.sheets); }]]),
      h('div', { class: 'cc-mo-3' }, [
        h('div', { id: 'ccMoGiveDocs' }, [h('h4', { class: 'cc-ins-h', text: 'By doctor on the case' }),
          docs.length ? U.bars(docs.slice(0, 6), { size: function (r) { return r.amt; }, value: function (r) { return M(r.amt); }, sub: function (r) { return 'on ' + U.nf(r.n) + ' of ' + U.plural(r.sheets, 'sheet', 'sheets') + ' (' + Math.round(r.share * 100) + '%)'; } }) : U.empty('None.'),
          docs.length ? U.note('The hospital as a whole: on ' + hosp + '% of sheets. A doctor well above it, week after week, is habit more than policy.') : null]),
        h('div', { id: 'ccMoGiveWho' }, [h('h4', { class: 'cc-ins-h', text: 'Who pressed it' }),
          who.length ? U.bars(who.slice(0, 6), { size: function (r) { return r.amt; }, value: function (r) { return M(r.amt); }, sub: function (r) { return [r.n ? U.plural(r.n, 'line waived', 'lines waived') : '', r.levels ? U.plural(r.levels, 'lower level', 'lower levels') : ''].filter(Boolean).join(' · '); } }) : U.empty('None.'),
          U.note('As each sheet recorded them: initials for a waived line, the name for a care level set by hand.')]),
        h('div', {}, [h('h4', { class: 'cc-ins-h', text: 'Codes most waived' })].concat(codes.length ? codeTable('ccMoGiveCodes', codes, 'Lines', function (n) { return U.plural(n, 'more code', 'more codes') + ' in the CSV.'; }) : [U.empty('None.')]))
      ]),
      h('h4', { class: 'cc-ins-h', text: 'Why it wasn’t charged' }),
      h('dl', { class: 'cc-ledger cc-mo-why', id: 'ccMoWhy' }, disc.concat(corr).filter(function (r) { return r.n > 0; }).map(function (r) {
        return h('div', { class: r.kind === 'discount' ? 'is-disc' : null }, [h('dt', {}, [r.name, h('small', { text: (r.kind === 'discount' ? ' · given away · ' : ' · a correction · ') + U.plural(r.n, r.key === 'lowered' ? 'sheet' : 'line', r.key === 'lowered' ? 'sheets' : 'lines') })]), h('dd', { text: M(r.amt) })]);
      })),
      U.note('Corrections aren’t money given away: the item was charted in error, is part of another charge, or was entered under another code. They total ' + M(G.corrections) + '.')
    ];
    return U.card('ccMoGive', 'Discounts and waivers', 'From each sheet’s charge check', [h('div', { class: 'cc-ins-body' }, body)]);
  }

  /* ── the figures as a file ── */
  function sheetRows(R) {
    var F = R.fig, fc = F.fc, ch = fc.charges, rl = fc.relief, L = F.leak, G = F.give, out = [], d = function (t) { return I.dayISO(new Date(t)); };
    out.push(['Pravix Money', K.hospName()], ['Weeks', R.win.label, d(R.win.start), d(R.win.end - 86400000)], ['Counted', I.dayISO(R.at) + ' ' + ('0' + R.at.getHours()).slice(-2) + ':' + ('0' + R.at.getMinutes()).slice(-2)],
      ['Note', 'Management figures from Pravix’s own records, not accounting figures.'], [], ['Section', 'Item', 'Figure', 'Detail'],
      ['Forecast', 'Charges so far this month', ch.sofar, fc.month], ['Forecast', 'Charges by the last day, at this pace', ch.projected == null ? '' : ch.projected, fc.ready ? ch.pace + ' a day over ' + fc.done + ' full days' : 'too early'],
      ['Forecast', 'Charges last month', ch.last.total, ch.last.month], ['Forecast', 'Charges last month by the same day', ch.last.same, ''], ['Forecast', 'Charges target', ch.target ? ch.target.amt : '', ch.target ? 'from ' + ch.target.from : ''],
      ['Forecast', 'Relief this month, as scheduled', rl.total, rl.shifts + ' shifts'], ['Forecast', 'Relief worked so far', rl.spent, ''], ['Forecast', 'Relief still scheduled', rl.scheduled, rl.rest + ' shifts'],
      ['Forecast', 'Relief budget', rl.budget == null ? '' : rl.budget, ''], ['Forecast', 'Relief last month', rl.last.total, rl.last.month],
      ['Left off the invoice', 'Total', L.total, L.lines + ' lines on ' + L.sheets + ' of ' + L.checked + ' sheets']);
    L.weeks.forEach(function (w) { out.push(['Left off the invoice by week', d(w.from), w.amt, w.lines + ' lines, ' + w.sheets + ' sheets']); });
    I.ranked(L.services, 'amt').forEach(function (r) { out.push(['Left off the invoice by service', r.name, r.amt, r.n + ' sheets']); });
    I.ranked(L.doctors, 'amt').forEach(function (r) { out.push(['Left off the invoice by doctor', r.name, r.amt, r.n + ' of ' + r.sheets + ' sheets']); });
    I.ranked(L.codes, 'n').forEach(function (r) { out.push(['Left off the invoice by code', (r.code || '') + ' ' + (r.label || ''), r.amt, r.n + ' times']); });
    out.push(['Discounts and waivers', 'Given away', G.discount, G.sheets + ' of ' + G.checked + ' sheets'], ['Discounts and waivers', 'Waived by a doctor', G.waived, ''], ['Discounts and waivers', 'Care level billed lower', G.lowered, ''], ['Discounts and waivers', 'Corrections, not given away', G.corrections, '']);
    G.weeks.forEach(function (w) { out.push(['Given away by week', d(w.from), w.amt, w.sheets + ' sheets']); });
    C.reasons(G).forEach(function (r) { out.push(['Not charged, by reason', r.name, r.amt, r.n + (r.key === 'lowered' ? ' sheets' : ' lines') + (r.kind === 'discount' ? ', given away' : ', a correction')]); });
    I.ranked(G.doctors, 'amt').forEach(function (r) { out.push(['Given away by doctor on the case', r.name, r.amt, r.n + ' of ' + r.sheets + ' sheets']); });
    I.ranked(G.who, 'amt').forEach(function (r) { out.push(['Given away by who pressed it', r.name, r.amt, r.n + ' lines waived, ' + r.levels + ' lower levels']); });
    I.ranked(G.codes, 'amt').forEach(function (r) { out.push(['Waived by code', (r.code || '') + ' ' + (r.label || ''), r.amt, r.n + ' lines']); });
    return out;
  }
  function fileName(R) { return 'Pravix Money ' + I.dayISO(R.win.start) + ' to ' + I.dayISO(new Date(R.win.end - 86400000)) + '.csv'; }
  function exportCsv(R) {
    if (window.ccNoDownloads) { K.toast(String(window.ccNoDownloads)); return; }
    try {
      var url = URL.createObjectURL(new Blob(['﻿' + I.csv(sheetRows(R))], { type: 'text/csv;charset=utf-8' })), a = K.h('a', { href: url, download: fileName(R), hidden: true });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      K.toast('Exported ' + fileName(R) + '.');
    } catch (e) { K.toast('This browser couldn’t save the file.'); }
  }

  function view(kit) {
    K = kit; U = window.ccInsightsUI(kit);
    var h = K.h, id = st.win, R = st.got[id], busy = st.busy === id, win = R ? R.win : C.weeks(id, new Date());
    if (!R && !st.busy && !st.fail) { load(id); busy = st.busy === id; }
    if (R && !R.fig) R.fig = figures(R);
    var F = R ? R.fig : null;
    var head = [
      h('header', { class: 'cc-head' }, [
        h('div', {}, [h('h1', { text: 'Money' }), h('p', { class: 'cc-sub', id: 'ccMoSub', text: K.hospName() + ' · ' + win.label })]),
        h('div', { class: 'cc-ins-tools' }, [
          h('label', { class: 'cc-pill is-select' }, [U.icon('calendar'), h('span', { class: 'cc-sr', text: 'Weeks' }),
            h('select', { id: 'ccMoWin', disabled: !!st.busy, onchange: function (e) { st.win = e.target.value; st.fail = ''; K.draw(); } },
              C.WINDOWS.map(function (w) { return h('option', { value: w[0], selected: w[0] === id, text: w[1] }); })), U.icon('chevron')]),
          h('button', { type: 'button', class: 'cc-pill', id: 'ccMoAgain', disabled: !!st.busy, onclick: function () { load(st.win, true); } }, [U.icon('again'), h('span', { text: busy ? 'Counting…' : 'Count again' })]),
          h('button', { type: 'button', class: 'cc-pill', id: 'ccMoExport', disabled: !F, onclick: function () { if (st.got[st.win]) exportCsv(st.got[st.win]); } }, [U.icon('share'), h('span', { text: 'Export CSV' })])
        ])
      ]),
      h('p', { class: 'cc-note', id: 'ccMoNote', text: 'Management figures from Pravix’s own records, not accounting figures.' + (R ? ' Counted ' + K.when(R.at) + ' from about ' + U.plural(R.reads, 'record', 'records') + '.' : '') })
    ];
    function page(kids) { return [h('div', { class: 'cc-ins cc-mo', id: 'ccMo' }, head.concat(kids))]; }
    if (st.fail && !R) return page([h('div', { class: 'cc-banner', id: 'ccMoFail', role: 'alert' }, [
      h('div', { text: st.fail }), h('button', { type: 'button', class: 'cc-btn', id: 'ccMoRetry', onclick: function () { st.fail = ''; load(st.win, true); }, text: 'Try again' })])]);
    if (!F) return page([h('div', { class: 'cc-card cc-empty', id: 'ccMoLoading', role: 'status', text: 'Counting ' + win.label.replace(/^The /, 'the ') + '…' })]);
    return page([
      st.fail ? h('div', { class: 'cc-banner', id: 'ccMoFail', role: 'alert' }, [h('div', { text: st.fail + ' These are the figures from ' + K.when(R.at) + '.' })]) : null,
      forecastCard(F, R), leakCard(F, R), giveCard(F),
      h('section', { class: 'cc-card cc-pad cc-ins-how', id: 'ccMoHow', 'aria-labelledby': 'ccMoHowH' }, [
        h('h3', { id: 'ccMoHowH', text: 'What these figures are' }),
        h('ul', { class: 'cc-plain-list' }, [
          h('li', {}, [h('b', { text: 'Charges ' }), 'are the items on each closed treatment sheet, priced by their codes. They aren’t invoices or payments.']),
          h('li', {}, [h('b', { text: 'Left off the invoice ' }), 'is what the charge check found neither entered nor waived when the sheet closed.']),
          h('li', {}, [h('b', { text: 'Given away ' }), 'is lines a doctor waived and the difference when a day’s care level was billed lower than the one charted.']),
          h('li', {}, [h('b', { text: 'Relief ' }), 'is each published relief shift’s hours at the schedule’s rate, with approved bonuses.'])
        ])
      ])
    ]);
  }

  window.ccViews = window.ccViews || {};
  window.ccViews.money = { label: 'Money', view: view, reset: fresh };
  window.ccMoney = {
    state: function () { var R = st.got[st.win]; return JSON.parse(JSON.stringify({ win: st.win, busy: st.busy, fail: st.fail, loaded: Object.keys(st.got), reads: R ? R.reads : 0, notes: R ? R.notes : {}, targets: st.targets, tErr: st.tErr, saving: st.saving, fig: R && R.fig ? R.fig : null })); },
    csv: function () { var R = st.got[st.win]; return R && R.fig ? I.csv(sheetRows(R)) : ''; }
  };
})();
