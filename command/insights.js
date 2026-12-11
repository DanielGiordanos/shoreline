/* Pravix Command Center · Insights, the page (cc4, Dec 8 2026).
   The owner's figures for a period: pets through the door, total cases, the charges on treatment sheets, relief doctors,
   the OR, which doctors saw the most and which technicians did the most. The arithmetic is command/insights-core.js;
   this file reads the records and draws the page.

   How it looks (Dec 8, after a reference Daniel sent): one thing leads in each place. The Charges tile is the one filled
   tile; the day chart is quiet but for the busiest day, lit with its count above it; the first row of a ranked list is the
   full colour. "When they arrive" is a square for each hour of each weekday. The period, Count again and Export CSV are
   one row of rounded controls. Flat cards, the suite's own colours, both appearances.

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
      st.busy = ''; R.rise = true; st.got[id] = R; K.say('Insights for ' + per.label + ' are ready.'); K.draw();      /* rise: the chart draws itself once, the first time these figures are shown */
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
             or: C.surgeries(R.sheets, per), marks: m, techs: C.technicians(m, v.techs), rhythm: C.rhythm(R.visits, per) };
  }

  /* ── drawing. One thing leads in each place: the Charges tile, the busiest day, the first name in a list ── */
  var nf = function (n) { return Number(n || 0).toLocaleString('en-US'); };
  function plural(n, one, many) { return nf(n) + ' ' + (n === 1 ? one : many); }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }
  function asDate(iso) { return new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function dayLabel(iso, how) {
    return asDate(iso).toLocaleDateString('en-US', how === true ? { weekday: 'long', month: 'long', day: 'numeric' } : how === 'chip' ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' });
  }
  function still() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  var NS = 'http://www.w3.org/2000/svg';
  var ICON = {
    calendar: 'M5 1.75v2.5M11 1.75v2.5M2.5 6.75h11M3.75 3h8.5c.69 0 1.25.56 1.25 1.25v8c0 .69-.56 1.25-1.25 1.25h-8.5c-.69 0-1.25-.56-1.25-1.25v-8C2.5 3.56 3.06 3 3.75 3Z',
    chevron: 'M4.5 6.25 8 9.75l3.5-3.5',
    again: 'M13.25 8a5.25 5.25 0 1 1-1.6-3.77M13.25 2.25v3h-3',
    share: 'M8 10V2M5.25 4.5 8 1.75l2.75 2.75M5 7H3.75c-.69 0-1.25.56-1.25 1.25v4.5c0 .69.56 1.25 1.25 1.25h8.5c.69 0 1.25-.56 1.25-1.25v-4.5C13.5 7.56 12.94 7 12.25 7H11',
    down: 'M8 3.25v9.5M4.25 9 8 12.75 11.75 9'
  };
  function icon(name) {
    var s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('class', 'cc-ico'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[name]); s.appendChild(p); return s;
  }
  /* a tile: its figure, a thin line for the share its words name, and a press that goes to its card */
  function tile(id, to, label, value, sub, part, lead) {
    var h = K.h, w = part == null ? 0 : Math.max(part > 0 ? 2 : 0, Math.min(100, Math.round(part * 100)));
    return h('button', { type: 'button', class: 'cc-card cc-stat cc-tile' + (lead ? ' is-lead' : ''), id: id, onclick: function () { jump(to); } }, [
      h('span', { class: 'cc-tile-top' }, [h('span', { class: 'cc-stat-label', text: label }), h('span', { class: 'cc-tile-go', 'aria-hidden': 'true' }, [icon('down')])]),
      h('span', { class: 'cc-stat-value', text: value }),
      h('span', { class: 'cc-tile-meter' + (part == null ? ' is-none' : ''), 'aria-hidden': 'true' }, [h('i', { style: 'width:' + w + '%' })]),
      h('span', { class: 'cc-stat-sub', text: sub })
    ]);
  }
  function jump(id) {
    var c = document.getElementById(id), t = c && c.querySelector('h3'); if (!c) return;
    c.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' });
    if (t) { try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); } }
  }
  function card(id, title, tag, kids) {
    var h = K.h;
    return h('section', { class: 'cc-card', id: id, 'aria-labelledby': id + 'H' }, [
      h('div', { class: 'cc-card-head' }, [h('h3', { id: id + 'H', tabindex: '-1', text: title }), tag ? h('span', { class: 'cc-note', text: tag }) : null])      /* a tile's press lands here */
    ].concat(kids));
  }
  function empty(text) { return K.h('p', { class: 'cc-empty', text: text }); }
  function note(text, warn) { return K.h('p', { class: 'cc-ins-note' + (warn ? ' is-warn' : ''), text: text }); }
  function initials(name) {
    var w = String(name).replace(/^Dr\.?\s+/i, '').split(/\s+/).filter(Boolean);
    return (w.length > 1 ? w[0].charAt(0) + w[w.length - 1].charAt(0) : /^[A-Z]{1,3}$/.test(w[0] || '') ? w[0] : (w[0] || '').charAt(0)).toUpperCase();
  }
  /* a ranked list: who, a bar for their size against the largest, the figure, and a line of detail. The first row is the full colour */
  function bars(list, o) {
    var h = K.h, max = list.reduce(function (a, r) { return Math.max(a, o.size(r)); }, 0);
    return h('ol', { class: 'cc-bars' + (o.plain ? ' is-plain' : '') }, list.map(function (r, i) {
      var w = max > 0 ? Math.max(o.size(r) > 0 ? 2 : 0, Math.round(o.size(r) / max * 100)) : 0;
      return h('li', { class: i === 0 && max > 0 ? 'is-top' : null }, [
        o.plain ? null : h('span', { class: 'cc-bars-av', 'aria-hidden': 'true', text: initials(r.name) }),
        h('span', { class: 'cc-bars-name' }, [h('b', { text: r.name }), o.sub ? h('small', { text: o.sub(r) }) : null]),
        h('span', { class: 'cc-bars-track', 'aria-hidden': 'true' }, [h('i', { style: 'width:' + w + '%' })]),
        h('span', { class: 'cc-bars-val', text: o.value(r) })
      ]);
    }));
  }

  /* the arrivals of each day: one column a day, all quiet but one. The busiest day is lit with its count above it;
     a pointer or a finger lights another. The same figures are a table underneath */
  function dayChart(v, per, rise) {
    var h = K.h, days = per.days, n = days.length, dense = n > 45, step = Math.max(1, Math.ceil(n / (dense ? 6 : 8)));      /* a date under every few days: as many as fit a phone */
    var max = days.reduce(function (a, d) { return Math.max(a, v.byDay[d]); }, 0), top = days.filter(function (d) { return v.byDay[d] === max; })[0];
    var rest = max ? 'Most in a day: ' + nf(max) + ', on ' + dayLabel(top, true) + '.' : 'No arrivals in this period.';
    var live = h('p', { class: 'cc-sr', id: 'ccInsDay', 'aria-live': 'polite', text: rest });
    var chip = h('span', { class: 'cc-chip', id: 'ccInsChip', 'aria-hidden': 'true' }, [h('b'), h('small')]), on = null, said = false, topCol = null, noted = [];
    var cols = days.map(function (d, i) {
      var c = v.byDay[d], col = h('span', { class: 'cc-day', 'data-day': d, 'data-n': String(c), 'data-i': String(i) }, [
        h('i', { style: 'height:' + (max ? Math.max(c ? 3 : 0, Math.round(c / max * 100)) : 0) + '%' + (rise ? ';animation-delay:' + Math.min(i * (dense ? 5 : 14), 420) + 'ms' : '') })]);
      if (max && d === top) topCol = col;
      var nts = window.ccMore ? window.ccMore.notesIn(d, d) : []; if (nts.length) { col.appendChild(window.ccMore.mark(nts)); noted = noted.concat(nts); }      /* cc15: his notes on that day */
      return col;
    });
    function light(col, named) {
      if (col === on && !!named === said) return;
      said = !!named;
      if (on) on.classList.remove('is-on');
      on = col; if (!col) { chip.remove(); live.textContent = rest; return; }
      var c = +col.getAttribute('data-n'), f = (+col.getAttribute('data-i') + 0.5) / n, d = col.getAttribute('data-day');
      col.classList.add('is-on');
      chip.firstChild.textContent = nf(c); chip.lastChild.textContent = dayLabel(d, 'chip');
      chip.className = 'cc-chip' + (f < 0.14 ? ' is-start' : f > 0.86 ? ' is-end' : '');
      chip.style.bottom = 'calc(' + col.firstChild.style.height + ' + 8px)';
      col.appendChild(chip);
      live.textContent = named ? dayLabel(d, true) + ': ' + plural(c, 'pet', 'pets') : rest;
    }
    function show(e) { var t = e.target && e.target.closest ? e.target.closest('.cc-day') : null; if (t) light(t, true); }
    light(topCol, false);
    var month = '';
    return [
      h('div', { class: 'cc-days-wrap' }, [
        h('div', { class: 'cc-days' + (dense ? ' is-dense' : ''), id: 'ccInsDays', role: 'img', 'aria-label': 'Pets through the door each day, ' + per.label + '. ' + rest,
                   onpointerover: show, onpointermove: show,
                   onpointerdown: function (e) { try { if (e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId); } catch (x) {} show(e); },      /* a finger can then slide across the days */
                   onpointerleave: function (e) { if (e.pointerType === 'mouse') light(topCol, false); } }, cols),
        h('div', { class: 'cc-days-axis' + (dense ? ' is-dense' : ''), 'aria-hidden': 'true' }, days.map(function (d, i) {
          if (i % step) return h('span');
          var dt = asDate(d), m = dt.toLocaleDateString('en-US', { month: 'short' }), text = (m !== month ? m + ' ' : '') + dt.getDate(); month = m;
          return h('span', { text: text });
        }))
      ]),
      live,
      window.ccMore ? window.ccMore.legend(noted, 'ccInsDaysNotes') : null
    ];
  }
  function dayTable(v, per) {
    var h = K.h;
    return h('details', { class: 'cc-more', id: 'ccInsDayTable', open: !!st.open.days, ontoggle: function (e) { st.open.days = e.target.open; } }, [
      h('summary', { text: 'Day by day' }),
      h('table', { class: 'cc-ins-table' }, [
        h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Day' }), h('th', { scope: 'col', text: 'Pets' })])]),
        h('tbody', {}, per.days.map(function (d) { return h('tr', {}, [h('th', { scope: 'row', text: dayLabel(d, true) }), h('td', { text: nf(v.byDay[d]) })]); }))
      ])
    ]);
  }

  /* when they arrive: a square for every hour of every weekday, deeper the busier. On a phone the week runs across and the day runs down */
  function rate(a) {
    if (a > 0 && a < 0.05) return 'under 0.1 pets';
    var s = a >= 9.95 ? String(Math.round(a)) : String(Math.round(a * 10) / 10);
    return s + (s === '1' ? ' pet' : ' pets');
  }
  function hours(hr) { return C.hourName(hr) + ' to ' + C.hourName(hr + 1); }
  function heat(rh, per, rise) {
    var h = K.h, best = rh.top[0], cells = [], on = null;
    var rest = best ? 'Busiest: ' + C.WEEK[best.d] + 's, ' + hours(best.h) + ', about ' + rate(best.avg) + ' an hour.' : 'No arrivals in this period.';
    var read = h('p', { class: 'cc-note', id: 'ccInsHeatRead', 'aria-live': 'polite', text: rest });
    for (var d = 0; d < 7; d++) for (var hr = 0; hr < 24; hr++) {
      cells.push(h('i', { class: 'l' + C.level(rh.avg[d][hr], rh.max), 'data-d': String(d), 'data-h': String(hr), style: rise ? 'animation-delay:' + (hr * 16 + d * 10) + 'ms' : null }));
    }
    function show(e) {
      var t = e.target && e.target.getAttribute && e.target.getAttribute('data-h') != null ? e.target : null; if (!t || t === on) return;
      if (on) on.classList.remove('is-on');
      on = t; t.classList.add('is-on');
      var dd = +t.getAttribute('data-d'), hh = +t.getAttribute('data-h'), c = rh.n[dd][hh];
      read.textContent = C.WEEK[dd] + 's, ' + hours(hh) + ': ' + (c ? 'about ' + rate(rh.avg[dd][hh]) + ' an hour (' + plural(c, 'pet', 'pets') + ' in ' + plural(rh.days[dd], C.WEEK[dd], C.WEEK[dd] + 's') + ')' : 'none') + '.';
    }
    return [
      h('div', { class: 'cc-heat', id: 'ccInsHeat', role: 'img', 'aria-label': 'When pets arrive, by weekday and hour, ' + per.label + '. ' + rest }, [
        h('div', { class: 'cc-heat-hours', 'aria-hidden': 'true' }, [0, 3, 6, 9, 12, 15, 18, 21].map(function (x) { return h('span', { text: C.hourName(x) }); })),
        h('div', { class: 'cc-heat-days', 'aria-hidden': 'true' }, C.WEEK.map(function (w) { return h('span', { text: w.slice(0, 3) }); })),
        h('div', { class: 'cc-heat-grid', onpointerover: show, onpointermove: show,
                   onpointerdown: function (e) { try { if (e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId); } catch (x) {} show(e); },
                   onpointerleave: function (e) { if (e.pointerType === 'mouse') { if (on) on.classList.remove('is-on'); on = null; read.textContent = rest; } } }, cells)
      ]),
      h('div', { class: 'cc-heat-foot' }, [
        read,
        h('div', { class: 'cc-heat-key', 'aria-hidden': 'true' }, ['Fewer', h('i', { class: 'l0' }), h('i', { class: 'l1' }), h('i', { class: 'l2' }), h('i', { class: 'l3' }), h('i', { class: 'l4' }), 'More'])
      ]),
      rh.top.length ? h('details', { class: 'cc-more', id: 'ccInsHeatTop', open: !!st.open.heat, ontoggle: function (e) { st.open.heat = e.target.open; } }, [
        h('summary', { text: rh.top.length > 1 ? 'The ' + ['', '', 'two', 'three', 'four', 'five'][rh.top.length] + ' busiest hours' : 'The busiest hour' }),
        h('table', { class: 'cc-ins-table' }, [
          h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Weekday and hour' }), h('th', { scope: 'col', text: 'Pets an hour' })])]),
          h('tbody', {}, rh.top.map(function (t) { return h('tr', {}, [h('th', { scope: 'row', text: C.WEEK[t.d] + 's, ' + hours(t.h) }), h('td', { text: rate(t.avg).replace(/ pets?$/, '') })]); }))
        ])
      ]) : null
    ];
  }

  /* ── the figures as a file: a CSV a spreadsheet opens. No patient is in it ── */
  function sheetRows(R) {
    var F = R.fig, per = R.per, v = F.visits, ch = F.charges, rl = F.relief, or = F.or, rh = F.rhythm, out = [], r2 = function (n) { return Math.round(n * 100) / 100; };
    var open = Math.max(0, r2(ch.total - ch.entered));
    out.push(['Pravix Insights', K.hospName()], ['Period', per.label, per.days[0], per.days[per.days.length - 1]], ['Counted', C.dayISO(R.at) + ' ' + ('0' + R.at.getHours()).slice(-2) + ':' + ('0' + R.at.getMinutes()).slice(-2)],
      ['Note', 'Management figures from Pravix’s own records, not accounting figures.'], [], ['Section', 'Item', 'Figure', 'Detail'],
      ['Summary', 'Pets through the door', v.total, nf(v.admitted) + ' admitted'], ['Summary', 'Total cases', F.cases.total, nf(F.cases.others) + ' more on treatment sheets'],
      ['Summary', 'Charges on treatment sheets', ch.total, plural(ch.sheets, 'closed sheet', 'closed sheets')], ['Summary', 'Charges entered in the medical record', ch.entered, ''],
      ['Summary', 'Charges not entered when the sheet closed', open, ''], ['Summary', 'Charges waived, not in the total', ch.waived, ''],
      ['Summary', 'Relief doctors', rl.total, plural(rl.shifts, 'shift', 'shifts') + ', ' + nf(rl.hours) + ' hours'],
      ['Summary', 'OR cases', or.total, nf(or.done) + ' finished, ' + nf(or.cancelled) + ' cancelled and not counted']);
    per.days.forEach(function (d) { out.push(['Pets through the door by day', d, v.byDay[d], '']); });
    C.ranked(v.types).forEach(function (r) { out.push(['How they arrived', r.name, r.n, '']); });
    for (var d = 0; d < 7; d++) for (var h = 0; h < 24; h++) if (rh.n[d][h]) out.push(['When they arrive', C.WEEK[d] + ' ' + C.hourName(h), r2(rh.avg[d][h]), 'average an hour; ' + plural(rh.n[d][h], 'pet', 'pets') + ' in ' + plural(rh.days[d], 'day', 'days')]);
    C.ranked(v.doctors).forEach(function (r) { out.push(['Doctors', r.name, r.n, 'cases as primary clinician']); });
    F.techs.forEach(function (r) { out.push(['Technicians', r.name, r.done, 'treatments marked done; ' + plural(r.patients, 'patient', 'patients') + ' on the care team']); });
    C.ranked(rl.doctors, 'cost').forEach(function (r) { out.push(['Relief doctors', r.name, r.cost, plural(r.n, 'shift', 'shifts') + ', ' + nf(r.hours) + ' hours']); });
    C.ranked(or.surgeons).forEach(function (r) { out.push(['OR cases by surgeon', r.name, r.n, '']); });
    C.ranked(or.services).forEach(function (r) { out.push(['OR cases by service', r.name, r.n, '']); });
    return out;
  }
  function fileName(R) { return 'Pravix Insights ' + R.per.days[0] + ' to ' + R.per.days[R.per.days.length - 1] + '.csv'; }
  function exportCsv(R) {
    if (window.ccNoDownloads) { K.toast(String(window.ccNoDownloads)); return; }      /* a place that can't save files says so */
    try {
      var url = URL.createObjectURL(new Blob(['﻿' + C.csv(sheetRows(R))], { type: 'text/csv;charset=utf-8' })), a = K.h('a', { href: url, download: fileName(R), hidden: true });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      K.toast('Exported ' + fileName(R) + '.');
    } catch (e) { K.toast('This browser couldn’t save the file.'); }
  }

  function view(kit) {
    K = kit; if (window.ccMore) window.ccMore.use(K);      /* cc15: his notes, the scorecards switch, the beds he counts */
    var h = K.h, id = st.per, R = st.got[id], busy = st.busy === id, per = R ? R.per : C.period(id, new Date());
    if (!R && !st.busy && !st.fail) { load(id); busy = st.busy === id; }
    var key = K.peopleKey();
    if (R && (!R.fig || R.figKey !== key)) { R.fig = figures(R); R.figKey = key; }
    var F = R ? R.fig : null, rise = !!(R && R.rise) && !still(); if (R) R.rise = false;

    var head = [
      h('header', { class: 'cc-head' }, [
        h('div', {}, [h('h1', { text: 'Insights' }), h('p', { class: 'cc-sub', id: 'ccInsSub', text: K.hospName() + ' · ' + per.label })]),
        h('div', { class: 'cc-ins-tools' }, [
          h('label', { class: 'cc-pill is-select' }, [icon('calendar'), h('span', { class: 'cc-sr', text: 'Period' }),
            h('select', { id: 'ccInsPer', disabled: !!st.busy, onchange: function (e) { st.per = e.target.value; st.fail = ''; K.draw(); } },
              C.PERIODS.map(function (p) { return h('option', { value: p[0], selected: p[0] === id, text: p[1] }); })), icon('chevron')]),
          h('button', { type: 'button', class: 'cc-pill', id: 'ccInsAgain', disabled: !!st.busy, onclick: function () { load(st.per, true); } }, [icon('again'), h('span', { text: busy ? 'Counting…' : 'Count again' })]),
          window.ccMore ? window.ccMore.button('ccInsNotes') : null,
          h('button', { type: 'button', class: 'cc-pill', id: 'ccInsExport', disabled: !F, onclick: function () { if (st.got[st.per]) exportCsv(st.got[st.per]); } }, [icon('share'), h('span', { text: 'Export CSV' })])
        ])
      ]),
      h('p', { class: 'cc-note', id: 'ccInsNote', text: 'Management figures from Pravix’s own records, not accounting figures.' +
        (R ? ' Counted ' + K.when(R.at) + ' from about ' + plural(R.reads, 'record', 'records') + '.' : '') })
    ];
    var now = window.ccNow ? window.ccNow.row(K) : null;      /* cc9: today's charges so far and tonight, above the period's figures */
    function page(kids) { return [h('div', { class: 'cc-ins' + (rise ? ' is-rising' : ''), id: 'ccIns' }, head.concat([now], kids))]; }
    if (st.fail && !R) return page([h('div', { class: 'cc-banner', id: 'ccInsFail', role: 'alert' }, [
      h('div', { text: st.fail }), h('button', { type: 'button', class: 'cc-btn', id: 'ccInsRetry', onclick: function () { st.fail = ''; load(st.per, true); }, text: 'Try again' })])]);
    if (!F) return page([h('div', { class: 'cc-card cc-empty', id: 'ccInsLoading', role: 'status', text: 'Counting ' + per.label.replace(/^The /, 'the ') + '…' })]);

    var v = F.visits, cs = F.cases, ch = F.charges, rl = F.relief, or = F.or, M = C.money;
    var doctors = C.ranked(v.doctors), types = C.ranked(v.types), relDocs = C.ranked(rl.doctors, 'cost'), surgeons = C.ranked(or.surgeons), services = C.ranked(or.services);
    var techBy = F.techs.some(function (t) { return t.done > 0; }) ? 'done' : 'patients';
    var notEntered = Math.max(0, Math.round((ch.total - ch.entered) * 100) / 100);

    return page([
      st.fail ? h('div', { class: 'cc-banner', id: 'ccInsFail', role: 'alert' }, [h('div', { text: st.fail + ' These are the figures from ' + K.when(R.at) + '.' })]) : null,
      R.notes.index ? h('div', { class: 'cc-banner', id: 'ccInsIndex' }, [
        h('div', {}, [h('b', { text: 'Every visit was read to count these. ' }), 'The database has no index for recent visits yet (visits: tenant_id, then last_at). Flow asks for the same one; with it, this page and Flow read only what they need.']),
        /^https:/.test(R.notes.index) ? h('a', { class: 'cc-btn', href: R.notes.index, target: '_blank', rel: 'noopener', text: 'Create the index' }) : null
      ]) : null,

      h('div', { class: 'cc-ins-tiles', id: 'ccInsTiles' }, [
        tile('ccInsCharges', 'ccInsMoney', 'Charges on treatment sheets', M(ch.total), ch.sheets ? plural(ch.sheets, 'closed sheet', 'closed sheets') + (notEntered ? ' · ' + M(notEntered) + ' not entered' : ' · all entered') : 'No sheets closed',
             ch.total > 0 ? ch.entered / ch.total : null, true),
        tile('ccInsDoor', 'ccInsArrivals', 'Pets through the door', nf(v.total), v.total ? v.perDay + ' a day · ' + nf(v.admitted) + ' admitted' : 'No arrivals in Flow', v.total ? v.admitted / v.total : null),
        tile('ccInsCases', 'ccInsArrivals', 'Total cases', nf(cs.total), cs.others ? nf(cs.arrived) + ' arrived · ' + nf(cs.others) + ' more on treatment sheets' : cs.total ? 'Every one arrived in this period' : 'No patients in this period',
             cs.total ? cs.arrived / cs.total : null),
        tile('ccInsRelief', 'ccInsReliefCard', 'Relief doctors', M(rl.total), rl.shifts ? plural(rl.shifts, 'shift', 'shifts') + ' · ' + nf(rl.hours) + ' hours' + (rl.budget ? ' · ' + pct(rl.total, rl.budget) + '% of budget' : '') : 'No relief shifts',
             rl.budget ? rl.total / rl.budget : null),
        tile('ccInsOR', 'ccInsORCard', 'OR cases', nf(or.total), or.total || or.cancelled ? nf(or.done) + ' finished' + (or.upcoming ? ' · ' + nf(or.upcoming) + ' still to come' : '') + (or.cancelled ? ' · ' + nf(or.cancelled) + ' cancelled, not counted' : '') : 'None booked',
             or.total ? or.done / or.total : null)
      ]),
      window.ccNow ? window.ccNow.checks(K) : null,      /* cc10: the safety checks, week by week */
      window.ccMore ? window.ccMore.ahead() : null,      /* cc15: the next 14 days of staffing */

      h('div', { class: 'cc-ins-row is-wide' }, [
        card('ccInsArrivals', 'Through the door', 'From Flow, by arrival time', [h('div', { class: 'cc-ins-body' }, dayChart(v, per, rise).concat([
          types.length ? h('ul', { class: 'cc-chips', id: 'ccInsTypes', 'aria-label': 'How they arrived' }, types.map(function (r) {
            return h('li', {}, [h('b', { text: nf(r.n) }), r.name, h('small', { text: pct(r.n, v.total) + '%' })]);
          })) : null,
          v.waits ? note('Average wait for an exam: ' + plural(v.waitMin, 'minute', 'minutes') + ', from the ' + plural(v.waits, 'visit', 'visits') + ' where Flow recorded it.') : null,
          dayTable(v, per)
        ]))]),
        card('ccInsWhen', 'When they arrive', 'An average hour, by weekday', [h('div', { class: 'cc-ins-body' }, heat(F.rhythm, per, rise))])
      ]),

      h('div', { class: 'cc-ins-row is-3' }, [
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
            h('div', { class: 'cc-bars-track is-budget' + (rl.total > rl.budget ? ' is-over' : ''), 'aria-hidden': 'true' }, [h('i', { style: 'width:' + Math.min(100, pct(rl.total, rl.budget)) + '%' })])
          ]) : null,
          relDocs.length ? bars(relDocs, { size: function (r) { return r.cost; }, value: function (r) { return M(r.cost); }, sub: function (r) { return plural(r.n, 'shift', 'shifts') + ' · ' + nf(r.hours) + ' hours'; } })
            : empty(R.notes.sched ? 'The doctor schedule couldn’t be read.' : 'No relief shifts on the published schedule in this period.'),
          rl.bonus ? note('Includes ' + M(rl.bonus) + ' in approved bonuses.') : null,
          R.unpublished.length ? note('Not published, so not counted: ' + R.unpublished.map(function (m) { return new Date(m.year, m.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); }).join(', ') + '.', true) : null,
          rl.unpriced || R.notes.fin ? note('The schedule’s rates couldn’t be read' + (rl.unpriced ? ', so ' + plural(rl.unpriced, 'shift has', 'shifts have') + ' hours but no cost' : '') + '.', true) : null
        ])]),
        card('ccInsORCard', 'Operating room', 'From OR, by the day of surgery', [h('div', { class: 'cc-ins-body' }, [
          surgeons.length ? bars(surgeons, { size: function (r) { return r.n; }, value: function (r) { return nf(r.n); }, sub: function (r) { return pct(r.n, or.total) + '% of cases'; } }) : empty('No surgery on these days.'),
          services.length > 1 ? h('h4', { class: 'cc-ins-h', text: 'By service' }) : null,
          services.length > 1 ? bars(services, { plain: true, size: function (r) { return r.n; }, value: function (r) { return nf(r.n); } }) : null
        ])])
      ]),

      h('div', { class: 'cc-ins-row is-2' }, [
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
        ])])
      ]),

      window.ccMore ? window.ccMore.stays(R) : null,      /* cc15: length of stay and census */
      window.ccMore ? window.ccMore.score(R) : null,      /* cc15: doctor scorecards, off until he turns them on */
      h('section', { class: 'cc-card cc-pad cc-ins-how', id: 'ccInsHow', 'aria-labelledby': 'ccInsHowH' }, [
        h('h3', { id: 'ccInsHowH', text: 'What these figures are' }),
        h('ul', { class: 'cc-plain-list' }, [
          h('li', {}, [h('b', { text: 'Charges ' }), 'are the items on each closed treatment sheet, priced by their codes. They aren’t invoices or payments.']),
          h('li', {}, [h('b', { text: 'Total cases ' }), 'adds the patients who were on a treatment sheet in the period without arriving in it.']),
          h('li', {}, [h('b', { text: 'Relief cost ' }), 'is each published relief shift’s hours at the schedule’s rate, with approved bonuses.']),
          h('li', {}, [h('b', { text: 'People ' }), 'are named as each app recorded them. Someone known by initials on a sheet has a row of their own.'])
        ])
      ])
    ]);
  }

  /* cc11: the same pieces for another section of Insights' kind (Money), drawn with the same tools */
  window.ccInsightsUI = function (kit) { if (!K) K = kit; return { tile: tile, card: card, bars: bars, note: note, empty: empty, icon: icon, nf: nf, plural: plural, pct: pct, still: still }; };

  window.ccViews = window.ccViews || {};
  window.ccViews.insights = { label: 'Insights', view: view, reset: function () { fresh(); if (window.ccNow) window.ccNow.reset(); if (window.ccMore) window.ccMore.reset(); }, lock: function () { if (window.ccMore) window.ccMore.closeEditor(true); } };
  window.ccInsights = {
    state: function () { var R = st.got[st.per]; return JSON.parse(JSON.stringify({ per: st.per, busy: st.busy, fail: st.fail, loaded: Object.keys(st.got), reads: R ? R.reads : 0, notes: R ? R.notes : {}, fig: R && R.fig ? R.fig : null })); },
    csv: function () { var R = st.got[st.per]; return R && R.fig ? C.csv(sheetRows(R)) : ''; }
  };
})();
