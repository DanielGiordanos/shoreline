/* Pravix Command Center · Insights, the page (cc4, Dec 8 2026).
   The owner's figures for a period: pets through the door, total cases, the charges on treatment sheets, relief doctors,
   the OR, which doctors saw the most and which technicians did the most. The arithmetic is command/insights-core.js;
   this file reads the records and draws the page.

   What it reads, once per period and again only when "Count again" is pressed (nothing here listens, and nothing is written):
   - visits      saved since the period began (tenant_id ==, last_at >=: the index Flow's own list asks for). If that index
                 isn't in the database yet, the whole list is read once, as Flow does, and the page says so.
   - sheets      closed since the period began (closed_on, ten days to a question, the way Treatment Sheets asks) and those
                 open now. A surgery is on a sheet that was open on its day, so these hold every OR case of the period too.
   - sheets/{id}/days   the treatments marked on each of those sheets that was open during the period
   - dsched_pub/{yyyy-mm}, dsched_private/{year}   the published doctor schedule and its rates
   Every one of these the owner's account may already read; the page adds no rule. Patients' names are read with the
   records (the database gives whole records) but never drawn here. */
(function () {
  'use strict';
  var C = window.ccInsightsCore, K = null;                      /* K: the tools the Command Center hands a section */
  var st = { per: 'month', got: {}, busy: '', fail: '', turn: 0, open: {} };
  function fresh() { st = { per: 'month', got: {}, busy: '', fail: '', turn: st.turn + 1, open: {} }; }

  function code(e) { return String((e && e.code) || ''); }
  function link(e) { var m = /https:\/\/console\.firebase\.google\.com\/[^\s"')]+/.exec(String((e && e.message) || '')); return m ? m[0] : ''; }
  function rows(q) { var out = []; q.forEach(function (x) { var d = x.data() || {}; d._id = x.id; out.push(d); }); return out; }
  function chunks(a, n) { var o = []; for (var i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; }
  /* a few at a time: a period can touch hundreds of sheets */
  function pool(jobs, width) {
    var i = 0;
    function next() { return i < jobs.length ? jobs[i++]().then(next) : null; }
    var run = []; for (var k = 0; k < Math.min(width, jobs.length); k++) run.push(Promise.resolve().then(next));
    return Promise.all(run);
  }
  /* the records whose field is one of these values. Ten values to a question; if the database won't answer that, one at a time */
  function byValues(q, field, values, R) {
    return Promise.all(chunks(values, 10).map(function (part) {
      return q.where(field, 'in', part).get().then(function (s) { var r = rows(s); R.reads += Math.max(1, r.length); return r; }).catch(function (e) {
        if (!/failed-precondition|invalid-argument/.test(code(e))) throw e;
        return Promise.all(part.map(function (v) { return q.where(field, '==', v).get().then(function (s) { var r = rows(s); R.reads += Math.max(1, r.length); return r; }); }))
          .then(function (L) { return [].concat.apply([], L); });
      });
    })).then(function (L) { return [].concat.apply([], L); });
  }

  function load(id, again) {
    if (st.busy || (st.got[id] && !again)) return;
    var mine = st.turn, now = new Date(), per = C.period(id, now), db = K.db, T = K.hospital.id;
    var R = { per: per, at: now, reads: 0, notes: {}, visits: [], sheets: [], days: [], shifts: [], fins: {}, unpublished: [] };
    st.busy = id; st.fail = '';

    var vBase = db.collection('visits').where('tenant_id', '==', T);
    var pVisits = vBase.where('last_at', '>=', per.start.toISOString()).get().catch(function (e) {
      if (!/failed-precondition/.test(code(e))) throw e;
      R.notes.index = link(e) || 'needed';
      return vBase.get();
    }).then(function (q) { R.visits = rows(q); R.reads += Math.max(1, R.visits.length); });

    var sCol = db.collection('sheets'), sBase = sCol.where('tenant_id', '==', T), closed = [];
    for (var d = per.start; C.dayISO(d) <= C.dayISO(now); d = C.addDays(d, 1)) closed.push(C.dayKey(d));
    var pSheets = Promise.all([
      byValues(sBase.where('status', '==', 'closed'), 'closed_on', closed, R),
      sBase.where('status', '==', 'active').get().then(function (s) { var r = rows(s); R.reads += Math.max(1, r.length); return r; })
    ]).then(function (parts) {
      var seen = {};
      parts.forEach(function (L) { L.forEach(function (s) { if (!seen[s._id]) { seen[s._id] = 1; R.sheets.push(s); } }); });
    });
    /* the treatments: a failure here leaves the rest of the page standing */
    var pDays = pSheets.then(function () {
      var want = R.sheets.filter(function (s) { return C.onSheetIn(s, per); });
      return pool(want.map(function (s) {
        return function () {
          return sCol.doc(s._id).collection('days').get().then(function (q) {
            var n = 0; q.forEach(function (x) { n++; R.days.push({ sheet: s._id, dk: x.id, marks: (x.data() || {}).marks }); });
            R.reads += Math.max(1, n);
          });
        };
      }), 8).catch(function () { R.notes.days = true; });
    });

    var ms = C.months(per), years = {};
    ms.forEach(function (m) { years[m.year] = 1; });
    var pPub = Promise.all(ms.map(function (m) {
      return db.collection('dsched_pub').doc(m.key).get().then(function (s) {
        R.reads++;
        var list = null; try { list = s.exists ? JSON.parse((s.data() || {}).shifts) : null; } catch (e) { list = null; }
        if (!Array.isArray(list)) { R.unpublished.push(m); return; }
        list.forEach(function (x) { if (x && typeof x === 'object') R.shifts.push(x); });
      });
    })).catch(function () { R.notes.sched = true; });
    var pFin = Promise.all(Object.keys(years).map(function (y) {
      return db.collection('dsched_private').doc(y).get().then(function (s) {
        R.reads++;
        try { var f = s.exists ? JSON.parse((s.data() || {}).finance) : null; if (f && typeof f === 'object') R.fins[y] = f; } catch (e) {}
      });
    })).catch(function () { R.notes.fin = true; });

    Promise.all([pVisits, pDays, pPub, pFin]).then(function () {
      if (mine !== st.turn) return;
      st.busy = ''; st.got[id] = R; K.say('Insights for ' + per.label + ' are ready.'); K.draw();
    }).catch(function (e) {
      if (mine !== st.turn) return;
      st.busy = '';
      st.fail = /permission-denied/.test(code(e)) ? 'Pravix refused to show these records to this account.' : 'Couldn’t reach Pravix. Check the connection, then try again.';
      K.draw();
    });
    K.draw();
  }

  function figures(R) {
    var per = R.per, v = C.visits(R.visits, per), m = C.marks(R.days, per, K.person);
    return { visits: v, cases: C.cases(R.visits, R.sheets, per), charges: C.charges(R.sheets, per), relief: C.relief(R.shifts, R.fins, per),
             or: C.surgeries(R.sheets, per), marks: m, techs: C.technicians(m, v.techs) };
  }

  /* ── drawing ── */
  var nf = function (n) { return Number(n || 0).toLocaleString('en-US'); };
  function plural(n, one, many) { return nf(n) + ' ' + (n === 1 ? one : many); }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }
  function dayLabel(iso, long) {
    var d = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    return d.toLocaleDateString('en-US', long ? { weekday: 'long', month: 'long', day: 'numeric' } : { month: 'short', day: 'numeric' });
  }
  function tile(id, label, value, sub) {
    var h = K.h;
    return h('div', { class: 'cc-card cc-stat', id: id }, [
      h('div', { class: 'cc-stat-label', text: label }), h('div', { class: 'cc-stat-value', text: value }), h('div', { class: 'cc-stat-sub', text: sub })
    ]);
  }
  function card(id, title, tag, kids) {
    var h = K.h;
    return h('section', { class: 'cc-card', id: id, 'aria-labelledby': id + 'H' }, [
      h('div', { class: 'cc-card-head' }, [h('h3', { id: id + 'H', text: title }), tag ? h('span', { class: 'cc-note', text: tag }) : null])
    ].concat(kids));
  }
  function empty(text) { return K.h('p', { class: 'cc-empty', text: text }); }
  function note(text, warn) { return K.h('p', { class: 'cc-ins-note' + (warn ? ' is-warn' : ''), text: text }); }
  /* a ranked list: name, a bar for its size against the largest, the figure, and a line under the name */
  function bars(list, o) {
    var h = K.h, max = list.reduce(function (a, r) { return Math.max(a, o.size(r)); }, 0);
    return h('ol', { class: 'cc-bars' }, list.map(function (r) {
      var w = max > 0 ? Math.max(o.size(r) > 0 ? 2 : 0, Math.round(o.size(r) / max * 100)) : 0;
      return h('li', {}, [
        h('span', { class: 'cc-bars-name' }, [h('b', { text: r.name }), o.sub ? h('small', { text: o.sub(r) }) : null]),
        h('span', { class: 'cc-bars-track', 'aria-hidden': 'true' }, [h('i', { style: 'width:' + w + '%' })]),
        h('span', { class: 'cc-bars-val', text: o.value(r) })
      ]);
    }));
  }
  /* the arrivals of each day: one column a day, the day under the pointer (or the finger) named below; the same figures as a table */
  function dayChart(v, per) {
    var h = K.h, days = per.days, max = days.reduce(function (a, d) { return Math.max(a, v.byDay[d]); }, 0), top = days.filter(function (d) { return v.byDay[d] === max; })[0];
    var rest = max ? 'Most in a day: ' + nf(max) + ', on ' + dayLabel(top, true) + '.' : 'No arrivals in this period.';
    var out = h('p', { class: 'cc-note', id: 'ccInsDay', text: rest });
    function show(e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-day]') : null;
      out.textContent = t ? dayLabel(t.getAttribute('data-day'), true) + ': ' + plural(+t.getAttribute('data-n'), 'pet', 'pets') : rest;
    }
    return [
      h('div', { class: 'cc-days-wrap' }, [
        h('div', { class: 'cc-days' + (days.length > 45 ? ' is-dense' : ''), id: 'ccInsDays', role: 'img', 'aria-label': 'Pets through the door each day, ' + per.label + '. ' + rest,
                   onpointerover: show, onpointerdown: show, onpointerleave: function () { out.textContent = rest; } },
          days.map(function (d) {
            var n = v.byDay[d];
            return h('span', { class: 'cc-day', 'data-day': d, 'data-n': String(n) }, [h('i', { style: 'height:' + (max ? Math.max(n ? 3 : 0, Math.round(n / max * 100)) : 0) + '%' })]);
          })),
        h('div', { class: 'cc-days-axis', 'aria-hidden': 'true' }, [h('span', { text: dayLabel(days[0]) }), h('span', { text: dayLabel(days[days.length - 1]) })])
      ]),
      out,
      h('details', { class: 'cc-more', id: 'ccInsDayTable', open: !!st.open.days, ontoggle: function (e) { st.open.days = e.target.open; } }, [
        h('summary', { text: 'Day by day' }),
        h('table', { class: 'cc-ins-table' }, [
          h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Day' }), h('th', { scope: 'col', text: 'Pets' })])]),
          h('tbody', {}, days.map(function (d) { return h('tr', {}, [h('th', { scope: 'row', text: dayLabel(d, true) }), h('td', { text: nf(v.byDay[d]) })]); }))
        ])
      ])
    ];
  }

  function view(kit) {
    K = kit;
    var h = K.h, id = st.per, R = st.got[id], busy = st.busy === id, per = R ? R.per : C.period(id, new Date());
    if (!R && !st.busy && !st.fail) { load(id); busy = st.busy === id; }
    var key = K.peopleKey();
    if (R && (!R.fig || R.figKey !== key)) { R.fig = figures(R); R.figKey = key; }
    var F = R ? R.fig : null;

    var head = [
      h('header', { class: 'cc-head' }, [
        h('div', {}, [h('h1', { text: 'Insights' }), h('p', { class: 'cc-sub', id: 'ccInsSub', text: K.hospName() + ' · ' + per.label })]),
        h('button', { type: 'button', class: 'cc-btn', id: 'ccInsAgain', disabled: !!st.busy, onclick: function () { load(st.per, true); }, text: busy ? 'Counting…' : 'Count again' })
      ]),
      h('fieldset', { class: 'cc-seg', id: 'ccInsPeriod', 'aria-label': 'Period' }, [].concat(C.PERIODS.map(function (p) {
        return h('label', {}, [
          h('input', { type: 'radio', name: 'ccInsPer', id: 'ccInsPer-' + p[0], value: p[0], checked: p[0] === id, disabled: !!st.busy && p[0] !== id,
                       onchange: function () { st.per = p[0]; st.fail = ''; K.draw(); } }),
          h('span', { text: p[1] })
        ]);
      }))),
      h('p', { class: 'cc-note', id: 'ccInsNote', text: 'Management figures from Pravix’s own records, not accounting figures.' +
        (R ? ' Counted ' + K.when(R.at) + ' from about ' + plural(R.reads, 'record', 'records') + '.' : '') })
    ];
    if (st.fail && !R) return head.concat([h('div', { class: 'cc-banner', id: 'ccInsFail', role: 'alert' }, [
      h('div', { text: st.fail }), h('button', { type: 'button', class: 'cc-btn', id: 'ccInsRetry', onclick: function () { st.fail = ''; load(st.per, true); }, text: 'Try again' })])]);
    if (!F) return head.concat([h('div', { class: 'cc-card cc-empty', id: 'ccInsLoading', role: 'status', text: 'Counting ' + per.label.replace(/^The /, 'the ') + '…' })]);

    var v = F.visits, cs = F.cases, ch = F.charges, rl = F.relief, or = F.or, M = C.money;
    var doctors = C.ranked(v.doctors), types = C.ranked(v.types), relDocs = C.ranked(rl.doctors, 'cost'), surgeons = C.ranked(or.surgeons), services = C.ranked(or.services);
    var techBy = F.techs.some(function (t) { return t.done > 0; }) ? 'done' : 'patients';
    var notEntered = Math.max(0, Math.round((ch.total - ch.entered) * 100) / 100);

    return head.concat([
      st.fail ? h('div', { class: 'cc-banner', id: 'ccInsFail', role: 'alert' }, [h('div', { text: st.fail + ' These are the figures from ' + K.when(R.at) + '.' })]) : null,
      R.notes.index ? h('div', { class: 'cc-banner', id: 'ccInsIndex' }, [
        h('div', {}, [h('b', { text: 'Every visit was read to count these. ' }), 'The database has no index for recent visits yet (visits: tenant_id, then last_at). Flow asks for the same one; with it, this page and Flow read only what they need.']),
        /^https:/.test(R.notes.index) ? h('a', { class: 'cc-btn', href: R.notes.index, target: '_blank', rel: 'noopener', text: 'Create the index' }) : null
      ]) : null,

      h('div', { class: 'cc-stats', id: 'ccInsTiles' }, [
        tile('ccInsDoor', 'Pets through the door', nf(v.total), v.total ? v.perDay + ' a day · ' + nf(v.admitted) + ' admitted' : 'No arrivals in Flow'),
        tile('ccInsCases', 'Total cases', nf(cs.total), cs.others ? nf(cs.arrived) + ' arrived · ' + nf(cs.others) + ' more on treatment sheets' : cs.total ? 'Every one arrived in this period' : 'No patients in this period'),
        tile('ccInsCharges', 'Charges on treatment sheets', M(ch.total), ch.sheets ? plural(ch.sheets, 'closed sheet', 'closed sheets') + (notEntered ? ' · ' + M(notEntered) + ' not entered' : ' · all entered') : 'No sheets closed'),
        tile('ccInsRelief', 'Relief doctors', M(rl.total), rl.shifts ? plural(rl.shifts, 'shift', 'shifts') + ' · ' + nf(rl.hours) + ' hours' + (rl.budget ? ' · ' + pct(rl.total, rl.budget) + '% of budget' : '') : 'No relief shifts'),
        tile('ccInsOR', 'OR cases', nf(or.total), or.total || or.cancelled ? nf(or.done) + ' finished' + (or.upcoming ? ' · ' + nf(or.upcoming) + ' still to come' : '') + (or.cancelled ? ' · ' + nf(or.cancelled) + ' cancelled, not counted' : '') : 'None booked')
      ]),

      h('div', { class: 'cc-cols' }, [
        h('div', { class: 'cc-main-col' }, [
          card('ccInsArrivals', 'Through the door', 'From Flow, by arrival time', [h('div', { class: 'cc-ins-body' }, dayChart(v, per).concat([
            types.length ? h('h4', { class: 'cc-ins-h', text: 'How they arrived' }) : null,
            types.length ? bars(types, { size: function (r) { return r.n; }, value: function (r) { return nf(r.n); }, sub: function (r) { return pct(r.n, v.total) + '% of arrivals'; } }) : null,
            v.waits ? note('Average wait for an exam: ' + plural(v.waitMin, 'minute', 'minutes') + ', from the ' + plural(v.waits, 'visit', 'visits') + ' where Flow recorded it.') : null
          ]))]),

          card('ccInsMoney', 'Charges', 'From Treatment Sheets, priced by their codes', [h('div', { class: 'cc-ins-body' }, ch.checked ? [
            h('div', { class: 'cc-split', role: 'img', 'aria-label': M(ch.entered) + ' entered in the medical record, ' + M(notEntered) + ' not entered, of ' + M(ch.total) + ' charged.' }, [
              h('i', { class: 'is-in', style: 'flex-grow:' + Math.max(ch.entered, 0.0001) }), notEntered ? h('i', { class: 'is-out', style: 'flex-grow:' + notEntered }) : null
            ]),
            h('dl', { class: 'cc-ledger' }, [
              h('div', {}, [h('dt', {}, [h('span', { class: 'cc-key is-in', 'aria-hidden': 'true' }), 'Entered in the medical record']), h('dd', { id: 'ccInsEntered', text: M(ch.entered, true) })]),
              h('div', {}, [h('dt', {}, [h('span', { class: 'cc-key is-out', 'aria-hidden': 'true' }), 'Not entered when the sheet closed' + (ch.review ? ' (' + plural(ch.review, 'sheet', 'sheets') + ' sent to review)' : '')]), h('dd', { id: 'ccInsOpen', text: M(notEntered, true) })]),
              h('div', { class: 'is-total' }, [h('dt', { text: 'Charged' }), h('dd', { id: 'ccInsTotal', text: M(ch.total, true) })]),
              h('div', {}, [h('dt', { text: 'Waived, not in the total' }), h('dd', { id: 'ccInsWaived', text: M(ch.waived, true) })]),
              ch.lowered ? h('div', {}, [h('dt', { text: 'Care level billed lower than charted' }), h('dd', { id: 'ccInsLowered', text: M(ch.lowered, true) })]) : null
            ]),
            note('From the charge check of ' + plural(ch.checked, 'sheet', 'sheets') + ' closed in this period (' + plural(ch.lines, 'line', 'lines') + '). A sheet that is still open isn’t counted until it closes.'),
            ch.unpriced ? note(plural(ch.unpriced, 'sheet has', 'sheets have') + ' items but no dollars, because their codes have no price in Treatment Sheets.', true) : null,
            ch.noCheck ? note(plural(ch.noCheck, 'closed sheet has', 'closed sheets have') + ' no charge check, so nothing is counted for ' + (ch.noCheck === 1 ? 'it' : 'them') + '.', true) : null
          ] : [empty(ch.sheets ? 'The ' + plural(ch.sheets, 'sheet', 'sheets') + ' closed in this period ' + (ch.sheets === 1 ? 'has' : 'have') + ' no charge check.' : 'No treatment sheet was closed in this period.')])]),

          card('ccInsReliefCard', 'Relief doctors', 'From the published doctor schedule and its rates', [h('div', { class: 'cc-ins-body' }, [
            rl.budget ? h('div', { class: 'cc-meter', id: 'ccInsBudget' }, [
              h('div', { class: 'cc-meter-top' }, [h('b', { text: M(rl.total) + ' of ' + M(rl.budget) }), h('span', { text: pct(rl.total, rl.budget) + '% of the month’s budget' })]),
              h('div', { class: 'cc-bars-track' + (rl.total > rl.budget ? ' is-over' : ''), 'aria-hidden': 'true' }, [h('i', { style: 'width:' + Math.min(100, pct(rl.total, rl.budget)) + '%' })])
            ]) : null,
            relDocs.length ? bars(relDocs, { size: function (r) { return r.cost; }, value: function (r) { return M(r.cost); }, sub: function (r) { return plural(r.n, 'shift', 'shifts') + ' · ' + nf(r.hours) + ' hours'; } })
              : empty(R.notes.sched ? 'The doctor schedule couldn’t be read.' : 'No relief shifts on the published schedule in this period.'),
            rl.bonus ? note('Includes ' + M(rl.bonus) + ' in approved bonuses.') : null,
            R.unpublished.length ? note('Not published, so not counted: ' + R.unpublished.map(function (m) { return new Date(m.year, m.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); }).join(', ') + '.', true) : null,
            rl.unpriced || R.notes.fin ? note('The schedule’s rates couldn’t be read' + (rl.unpriced ? ', so ' + plural(rl.unpriced, 'shift has', 'shifts have') + ' hours but no cost' : '') + '.', true) : null
          ])])
        ]),

        h('div', { class: 'cc-side-col' }, [
          card('ccInsDoctors', 'Doctors', 'Cases as primary clinician', [h('div', { class: 'cc-ins-body' }, [
            doctors.length ? bars(doctors, { size: function (r) { return r.n; }, value: function (r) { return nf(r.n); }, sub: function (r) { return pct(r.n, v.total) + '% of arrivals'; } }) : empty('No visit in this period has a primary clinician.'),
            v.noDoctor && doctors.length ? note(plural(v.noDoctor, 'arrival has', 'arrivals have') + ' no primary clinician.') : null
          ])]),
          card('ccInsTechs', 'Technicians', 'Treatments marked done', [h('div', { class: 'cc-ins-body' }, [
            F.techs.length ? bars(F.techs.slice().sort(function (a, b) { return (b[techBy] - a[techBy]) || (b.done - a.done) || (a.name < b.name ? -1 : 1); }), {
              size: function (r) { return r[techBy]; }, value: function (r) { return nf(r.done); },
              sub: function (r) { return plural(r.done, 'treatment', 'treatments') + ' · ' + plural(r.patients, 'patient', 'patients'); } })
              : empty('No treatment was marked done, and no technician was on a care team, in this period.'),
            F.marks.doctors ? note(plural(F.marks.doctors, 'treatment was', 'treatments were') + ' marked by doctors and ' + (F.marks.doctors === 1 ? 'isn’t' : 'aren’t') + ' in this list.') : null,
            R.notes.days ? note('Some treatment sheets couldn’t be read, so these counts are low.', true) : null
          ])]),
          card('ccInsORCard', 'Operating room', 'From OR, by the day of surgery', [h('div', { class: 'cc-ins-body' }, [
            surgeons.length ? bars(surgeons, { size: function (r) { return r.n; }, value: function (r) { return nf(r.n); }, sub: function (r) { return pct(r.n, or.total) + '% of cases'; } }) : empty('No surgery on these days.'),
            services.length > 1 ? h('h4', { class: 'cc-ins-h', text: 'By service' }) : null,
            services.length > 1 ? bars(services, { size: function (r) { return r.n; }, value: function (r) { return nf(r.n); } }) : null
          ])]),
          h('section', { class: 'cc-card cc-pad', id: 'ccInsHow', 'aria-labelledby': 'ccInsHowH' }, [
            h('h3', { id: 'ccInsHowH', text: 'What these figures are' }),
            h('ul', { class: 'cc-plain-list' }, [
              h('li', {}, [h('b', { text: 'Charges ' }), 'are the items on each closed treatment sheet, priced by their codes. They aren’t invoices or payments.']),
              h('li', {}, [h('b', { text: 'Total cases ' }), 'adds the patients who were on a treatment sheet in the period without arriving in it.']),
              h('li', {}, [h('b', { text: 'Relief cost ' }), 'is each published relief shift’s hours at the schedule’s rate, with approved bonuses.']),
              h('li', {}, [h('b', { text: 'People ' }), 'are named as each app recorded them. Someone known by initials on a sheet has a row of their own.'])
            ])
          ])
        ])
      ])
    ]);
  }

  window.ccViews = window.ccViews || {};
  window.ccViews.insights = { label: 'Insights', view: view, reset: fresh };
  window.ccInsights = { state: function () { var R = st.got[st.per]; return JSON.parse(JSON.stringify({ per: st.per, busy: st.busy, fail: st.fail, loaded: Object.keys(st.got), reads: R ? R.reads : 0, notes: R ? R.notes : {}, fig: R && R.fig ? R.fig : null })); } };
})();
