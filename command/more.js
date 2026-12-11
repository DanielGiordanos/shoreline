/* Pravix Command Center · More for Insights (cc15, Dec 10 2026): length of stay and census, staffing ahead, doctor scorecards,
   and notes on the charts. The arithmetic is command/more-core.js; this file reads, saves his own preferences, and draws.

   What it reads and writes:
   - pvx_config/{hospital}/owner/insights   his alone (see firestore.rules): { notes: [{id, date, text}], scorecards, beds }.
                                            Listened to from the first look at Insights or Money; saved as he edits.
   - Stays, census, scorecards              nothing new: the period's sheets Insights already read, and the anesthesia records the
                                            safety checks already read.
   - Staffing ahead                         the eight weeks of visits Tonight already reads (command/now.js), the published
                                            schedule of the months the next 14 days touch, and the schedule's rates. Once a day.
   Scorecards are off until he turns them on, never on the wall, never in an export. No patient is named here. */
(function () {
  'use strict';
  var C = window.ccMoreCore, K = null, MAX_NOTES = 200;
  var st = blank();
  function blank() { return { prefs: null, off: null, err: '', saving: '', saveT: 0, ah: null, ahDay: '', ahBusy: false, ahFail: '', open: {}, beds: null }; }
  function code(e) { return String((e && e.code) || ''); }
  function redraw() { if (K && (K.view() === 'insights' || K.view() === 'money')) K.draw(); }
  function U() { return window.ccInsightsUI(K); }
  var money = function (n) { return '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); };
  function days(n) { return n == null ? '—' : (n === 1 ? '1 day' : n + ' days'); }
  function clock(t) { return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  function dateOf(t, long) { return new Date(t).toLocaleDateString('en-US', long ? { weekday: 'long', month: 'short', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' }); }
  function svg(d, w) { var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'cc-ico'); s.setAttribute('aria-hidden', 'true');
    d.forEach(function (x) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', x); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', String(w || 1.8)); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.appendChild(p); }); return s; }
  function flagIco() { return svg(['M6 21V4', 'M6 4.5h11l-2.2 3.6L17 11.7H6']); }
  function cross() { return svg(['M6 6l12 12', 'M18 6L6 18'], 2.2); }

  /* ── his preferences: notes, the scorecards switch, the beds he counts ── */
  function ref() { return K.db.collection('pvx_config').doc(K.hospital.id).collection('owner').doc('insights'); }
  function clean(x) {
    x = x && typeof x === 'object' ? x : {};
    return { notes: (Array.isArray(x.notes) ? x.notes : []).filter(C.noteOk).slice(0, MAX_NOTES).map(function (n) { return { id: n.id, date: n.date, text: n.text }; }),
      scorecards: x.scorecards === true, beds: typeof x.beds === 'number' && x.beds > 0 && x.beds <= 500 ? Math.round(x.beds) : 0 };
  }
  function use(kit) {
    K = kit; if (st.off || st.err) return;
    try {
      st.off = ref().onSnapshot(function (d) {
        if (st.saveT) return;      /* his own edit is on its way; it wins */
        var next = clean(d.exists ? d.data() : null), same = st.prefs && JSON.stringify(next) === JSON.stringify(st.prefs);
        st.err = ''; if (same) return;
        st.prefs = next; redraw(); if (ed) ed.paint();
      }, function (e) {
        st.err = /permission-denied/.test(code(e)) ? 'refused' : 'offline'; st.off = null;
        if (!st.prefs) st.prefs = clean(null); redraw(); if (ed) ed.paint();
      });
    } catch (e) { st.err = 'offline'; if (!st.prefs) st.prefs = clean(null); }
  }
  function prefs() { return st.prefs || clean(null); }
  function save() {
    clearTimeout(st.saveT); st.saving = 'Saving…'; if (ed) ed.status();
    st.saveT = setTimeout(function () {
      var fb = window.firebase, u = fb && fb.auth && fb.auth().currentUser, p = prefs();
      ref().set({ notes: p.notes, scorecards: p.scorecards, beds: p.beds, updated_at: fb.firestore.FieldValue.serverTimestamp(), updated_by_uid: u ? u.uid : '' }).then(function () {
        st.saveT = 0; st.saving = 'Saved'; st.err = ''; if (ed) ed.status();
      }, function (e) {
        st.saveT = 0; st.saving = /permission-denied/.test(code(e)) ? 'Pravix refused to save this. It stays on this screen until you sign out.' : 'Not saved: no connection. It stays on this screen; try again later.';
        if (ed) ed.status(); else K.toast(st.saving);
      });
    }, 400);
  }
  function change(patch) { st.prefs = Object.assign({}, prefs(), patch); save(); redraw(); }

  /* ── 4 · notes on charts ── */
  function notesIn(from, to) { return C.notesIn(prefs().notes, from, to); }
  /* a mark on a chart: a dashed line through the plot at a note's day, with a small flag. `left` is a percentage of the plot's
     width; without it the mark sits in the middle of its own column */
  function mark(notes, left) {
    notes = [].concat(notes); if (!notes.length) return null;
    var said = notes.map(function (n) { return C.dayName(n.date) + ': ' + n.text; }).join(' · ');
    return K.h('b', { class: 'cc-mark', 'data-note': notes.map(function (n) { return n.id; }).join(' '), title: said, 'aria-hidden': 'true', style: left == null ? null : 'left:' + (+left).toFixed(2) + '%' }, [K.h('i')]);
  }
  /* the notes of a chart, in words under it: marks alone would be colour and position only */
  function legend(notes, id) {
    if (!notes.length) return null;
    return K.h('ul', { class: 'cc-marks-list', id: id || null, 'aria-label': 'Notes on this chart' }, notes.map(function (n) {
      return K.h('li', { 'data-note': n.id }, [flagIco(), K.h('b', { text: C.dayName(n.date) }), K.h('span', { text: n.text })]);
    }));
  }
  /* marks for a chart of equal columns: each column is one stretch of days [from, to] */
  function marksFor(cols) {
    var n = cols.length, out = [], all = [];
    cols.forEach(function (c, i) { var list = notesIn(c[0], c[1]); if (list.length) { out.push(mark(list, (i + 0.5) / n * 100)); all = all.concat(list); } });
    return { marks: out, notes: all };
  }
  function button(id) {
    var n = prefs().notes.length;
    return K.h('button', { type: 'button', class: 'cc-pill', id: id, 'aria-haspopup': 'dialog', onclick: function (e) { openEditor(e.currentTarget); } }, [flagIco(), K.h('span', { text: n ? 'Notes (' + n + ')' : 'Notes' })]);
  }
  var ed = null;
  function nid() { return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function openEditor(back) {
    if (ed || !K) return;
    var h = K.h, list = h('ul', { class: 'cc-nt-list', id: 'ccNotesList' }), state = h('p', { class: 'cc-note cc-al-state', id: 'ccNotesState', role: 'status' }), err = h('p', { class: 'cc-al-err', id: 'ccNotesErr', role: 'status' });
    var x = h('button', { type: 'button', class: 'cc-btn cc-mirror-x', id: 'ccNotesClose', 'aria-label': 'Close', title: 'Close (Esc)', onclick: function () { closeEditor(); } }, [cross()]);
    var date = h('input', { class: 'cc-input', id: 'ccNotesDate', type: 'date', value: C.iso(new Date()), 'aria-label': 'Date' });
    var text = h('input', { class: 'cc-input', id: 'ccNotesText', type: 'text', maxlength: '60', placeholder: 'Exam fee raised to $95', 'aria-label': 'What happened', autocomplete: 'off',
      onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } } });
    function add() {
      var d = date.value, t = text.value.replace(/\s+/g, ' ').trim(), p = prefs();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { err.textContent = 'Pick the date it happened.'; date.focus(); return; }
      if (!t) { err.textContent = 'Write a few words: what changed that day.'; text.focus(); return; }
      if (p.notes.length >= MAX_NOTES) { err.textContent = 'Two hundred notes at most. Remove one first.'; return; }
      err.textContent = ''; change({ notes: p.notes.concat([{ id: nid(), date: d, text: t }]) }); text.value = ''; ed.paint(); text.focus(); K.say('Note added for ' + C.dayName(d, true) + '.');
    }
    var win = h('div', { class: 'cc-mirror-win is-form', id: 'ccNotesWin', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ccNotesH', 'aria-describedby': 'ccNotesSub' }, [
      h('header', { class: 'cc-mirror-bar' }, [h('div', { class: 'cc-mirror-who' }, [h('h2', { id: 'ccNotesH', text: 'Notes on charts' }),
        h('p', { class: 'cc-note', id: 'ccNotesSub', text: 'A date and a line: a price change, a new hire. Each shows as a mark on every chart that covers its day, so a jump explains itself later. They’re yours: nobody else sees them.' })]), x]),
      h('div', { class: 'cc-al-body-scroll' }, [
        h('div', { class: 'cc-nt-add', id: 'ccNotesAdd' }, [date, text, h('button', { type: 'button', class: 'cc-btn is-primary', id: 'ccNotesAddBtn', onclick: add, text: 'Add note' })]),
        err, list, state])
    ]);
    var root = h('div', { class: 'cc-mirror is-form', id: 'ccNotes', onclick: function (e) { if (e.target === root) closeEditor(); } }, [win]);
    ed = { root: root, back: back || null,
      paint: function () {
        var notes = prefs().notes.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
        list.textContent = '';
        if (!notes.length) list.appendChild(h('li', { class: 'cc-al-none', text: 'No notes yet.' }));
        notes.forEach(function (n) {
          list.appendChild(h('li', { class: 'cc-nt-note', 'data-note': n.id }, [h('b', { text: C.dayName(n.date, true) }), h('span', { text: n.text }),
            h('button', { type: 'button', class: 'cc-icon cc-al-del', id: 'ccNotesDel-' + n.id, 'aria-label': 'Remove: ' + C.dayName(n.date, true) + ', ' + n.text, title: 'Remove', onclick: function (e) {
              var all = [].slice.call(list.querySelectorAll('.cc-al-del')), i = all.indexOf(e.currentTarget), nx = all[i + 1] || all[i - 1], nxId = nx ? nx.id : '';
              change({ notes: prefs().notes.filter(function (y) { return y.id !== n.id; }) }); ed.paint(); K.say('Note removed.');
              var f = (nxId && document.getElementById(nxId)) || text; f.focus(); } }, [cross()])]));
        });
        ed.status();
      },
      status: function () { state.textContent = st.saving || (st.err === 'refused' ? 'Not available until the database rules are published. Notes added now stay on this screen until you sign out.' : st.err ? 'Your saved notes couldn’t be read: no connection.' : ''); }
    };
    ed.onKey = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeEditor(); return; }
      if (e.key !== 'Tab' || !root.contains(e.target)) return;
      var f = [].filter.call(win.querySelectorAll('button, input'), function (n) { return !n.disabled && n.offsetParent !== null; }), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener('keydown', ed.onKey);
    document.body.appendChild(root); document.documentElement.classList.add('cc-mirror-on');
    ed.under = ['ccBar', 'ccTabs', 'ccMain', 'ccFoot'].map(function (i) { return document.getElementById(i); }).filter(Boolean);
    ed.under.forEach(function (el) { el.inert = true; });
    ed.paint(); text.focus();
  }
  function closeEditor(quiet) {
    if (!ed) return; var m = ed; ed = null; document.removeEventListener('keydown', m.onKey);
    (m.under || []).forEach(function (el) { el.inert = false; }); m.root.remove(); document.documentElement.classList.remove('cc-mirror-on');
    redraw(); if (quiet) return;
    requestAnimationFrame(function () { var b = (m.back && m.back.id && document.getElementById(m.back.id)) || m.back; try { b.focus({ preventScroll: true }); } catch (e) {} });
  }

  /* a chart of equal columns with a pointer's tip, used by the census and the nights ahead.
     o: { id, cols: [{ v, cls, tip: [title, line], from, to }], max, said, line: {v, text}, labels: [text|''], y: [top, bottom] } */
  function colChart(o) {
    var h = K.h, n = o.cols.length, max = o.max || 1, on = null, tip = h('div', { class: 'cc-ck-tip cc-mo-tip', hidden: true });
    var cols = o.cols.map(function (c, i) {
      return h('span', { class: 'cc-mo-col' + (c.cls ? ' ' + c.cls : ''), 'data-i': String(i) }, [h('i', { style: 'height:' + Math.max(c.v > 0 ? 3 : 0, Math.round(c.v / max * 100)) + '%' })]);
    });
    function show(e) {
      var r = plot.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n))), c = o.cols[i];
      if (on) on.classList.remove('is-on'); on = cols[i]; on.classList.add('is-on');
      tip.hidden = false; tip.replaceChildren.apply(tip, [h('b', { text: c.tip[0] })].concat(c.tip.slice(1).filter(Boolean).map(function (t) { return h('span', { text: t }); })));
      var x = (i + 0.5) / n * 100, right = x < 55; tip.style.left = right ? 'calc(' + x + '% + 10px)' : ''; tip.style.right = right ? '' : 'calc(' + (100 - x) + '% + 10px)';
    }
    function hide() { if (on) on.classList.remove('is-on'); on = null; tip.hidden = true; }
    var M = o.cols[0] && o.cols[0].from ? marksFor(o.cols.map(function (c) { return [c.from, c.to || c.from]; })) : { marks: [], notes: [] };
    var plot = h('div', { class: 'cc-mo-plot', role: 'img', 'aria-label': o.said, style: '--mo-cols:' + n, onpointermove: show, onpointerdown: show, onpointerleave: hide }, [
      h('div', { class: 'cc-mo-cols', 'aria-hidden': 'true' }, cols),
      o.line ? h('b', { class: 'cc-mx-line', style: 'top:' + (100 - Math.min(100, o.line.v / max * 100)).toFixed(2) + '%' }, [h('span', { text: o.line.text })]) : null
    ].concat(M.marks, [tip]));
    return h('figure', { class: 'cc-mo-fig cc-mx-fig', id: o.id }, [
      h('div', { class: 'cc-mo-area' }, [h('div', { class: 'cc-ck-y', 'aria-hidden': 'true' }, [h('span', { style: 'top:0%', text: o.y[0] }), h('span', { style: 'top:100%', text: o.y[1] })]), plot]),
      h('div', { class: 'cc-mo-x', style: '--mo-cols:' + n, 'aria-hidden': 'true' }, o.labels.map(function (t) { return h('span', { text: t }); })),
      o.key ? h('figcaption', { class: 'cc-tn-key cc-mx-key' }, o.key) : null,
      legend(M.notes, o.id + 'Notes')
    ]);
  }
  function stat(id, label, value, sub) { var h = K.h; return h('div', { class: 'cc-mx-stat', id: id }, [h('span', { class: 'cc-stat-label', text: label }), h('b', { class: 'cc-mo-big', text: value }), sub ? h('small', { text: sub }) : null]); }
  function more(id, key, summary, head, rows) {
    var h = K.h;
    return h('details', { class: 'cc-more', id: id, open: !!st.open[key], ontoggle: function (e) { st.open[key] = e.target.open; } }, [h('summary', { text: summary }),
      h('table', { class: 'cc-ins-table' }, [h('thead', {}, [h('tr', {}, head.map(function (t) { return h('th', { scope: 'col', text: t }); }))]),
        h('tbody', {}, rows.map(function (r) { return h('tr', { class: r.cls || null }, r.cells.map(function (t, i) { return h(i ? 'td' : 'th', i ? { text: t } : { scope: 'row', text: t }); })); }))])]);
  }

  /* ── 1 · length of stay and census ── */
  function staysCard(R) {
    var h = K.h, u = U(), per = R.per, beds = prefs().beds;
    if (!R.stays) R.stays = C.stays(R.sheets, per, R.at.getTime());
    var S = R.stays, n = S.census.length, top = Math.max(S.peak ? S.peak.n : 0, beds) || 1, dense = n > 45, step = Math.max(1, Math.ceil(n / (dense ? 6 : 8))), month = '';
    var full = beds && S.today != null ? Math.round(S.today / beds * 100) : null;
    var bedsIn = h('input', { class: 'cc-input cc-mx-beds', id: 'ccStayBeds', type: 'number', inputmode: 'numeric', min: '0', max: '500', step: '1', value: st.beds != null ? st.beds : (beds ? String(beds) : ''), placeholder: 'Not set', 'aria-describedby': 'ccStayBedsE',
      oninput: function (e) {
        st.beds = e.target.value; var v = e.target.value === '' ? 0 : +e.target.value, okv = isFinite(v) && v >= 0 && v <= 500 && Math.round(v) === v;
        e.target.setAttribute('aria-invalid', okv ? 'false' : 'true'); document.getElementById('ccStayBedsE').textContent = okv ? '' : 'Beds: a whole number from 0 to 500.';
        if (okv && v !== prefs().beds) change({ beds: v });
      }, onblur: function () { st.beds = null; } });
    var chart = n ? colChart({ id: 'ccStayCensus', max: top, y: [String(top), '0'],
      cols: S.census.map(function (c, i) { return { v: c.n, cls: (i === n - 1 ? 'is-now' : '') + (beds && c.n > beds ? ' is-over' : ''), from: c.day, tip: [C.dayName(c.day, true) + (i === n - 1 ? ', so far' : ''), u.plural(c.n, 'inpatient', 'inpatients') + (beds ? ' · ' + Math.round(c.n / beds * 100) + '% of ' + beds + ' beds' : '')] }; }),
      labels: S.census.map(function (c, i) { if (i % step) return ''; var dt = new Date(+c.day.slice(0, 4), +c.day.slice(5, 7) - 1, +c.day.slice(8, 10)), m = dt.toLocaleDateString('en-US', { month: 'short' }), t = (m !== month ? m + ' ' : '') + dt.getDate(); month = m; return t; }),
      line: beds ? { v: beds, text: beds + ' beds' } : null,
      said: 'Inpatients in the hospital each day, ' + per.label + '. ' + (S.peak ? 'Most: ' + S.peak.n + ', on ' + C.dayName(S.peak.day, true) + '. On average ' + S.mean + ' a day.' : '') + (beds ? ' Against ' + beds + ' beds.' : '') + ' The same figures are in the table Day by day.' }) : u.empty('No inpatient treatment sheet was open in this period.');
    var kids = [
      h('div', { class: 'cc-mx-stats', id: 'ccStayStats' }, [
        stat('ccStayNow', 'In hospital now', String(S.inNow), full != null ? full + '% of ' + beds + ' beds' : 'Inpatient treatment sheets open'),
        stat('ccStayAvg', 'Average stay', S.avg == null ? '—' : days(S.avg), S.n ? u.plural(S.n, 'stay', 'stays') + ' ended · half were within ' + days(S.median) : 'No stay ended in this period'),
        stat('ccStayPeak', 'Fullest day', S.peak ? String(S.peak.n) : '—', S.peak ? C.dayName(S.peak.day, true) + ' · ' + S.mean + ' a day on average' : ''),
        stat('ccStayPastN', 'Past the usual stay', String(S.past.length), S.usual == null && !S.services.some(function (x) { return x.usual != null; }) ? 'Needs ' + C.MIN_STAYS + ' ended stays to know what is usual' : 'Of ' + u.plural(S.inNow, 'patient', 'patients') + ' in hospital now')
      ]),
      h('div', { class: 'cc-mx-bedsrow' }, [h('label', { for: 'ccStayBeds', text: 'Inpatient beds you count' }), bedsIn, h('span', { class: 'cc-al-err', id: 'ccStayBedsE', role: 'status' })]),
      chart,
      n ? more('ccStayDays', 'census', 'Day by day', ['Day', 'Inpatients'].concat(beds ? ['Of ' + beds + ' beds'] : []), S.census.slice().reverse().map(function (c) { return { cells: [C.dayName(c.day, true), String(c.n)].concat(beds ? [Math.round(c.n / beds * 100) + '%'] : []) }; })) : null,
      h('div', { class: 'cc-mo-2 cc-mx-2' }, [
        h('div', { id: 'ccStaySvc' }, [h('h4', { class: 'cc-ins-h', text: 'Average stay by service' }),
          S.services.length ? u.bars(S.services, { plain: true, size: function (r) { return r.avg; }, value: function (r) { return days(r.avg); },
            sub: function (r) { return u.plural(r.n, 'stay', 'stays') + ' · half within ' + days(r.median) + (r.usual != null ? ' · usual up to ' + days(r.usual) : '') + ' · longest ' + days(r.longest); } }) : u.empty('No stay ended in this period.')]),
        h('div', { id: 'ccStayPast' }, [h('h4', { class: 'cc-ins-h', text: 'In hospital past the usual stay' }),
          S.past.length ? h('ul', { class: 'cc-mx-list' }, S.past.map(function (p) {
            return h('li', { 'data-sheet': p.id }, [h('span', {}, [h('b', { text: [p.service, p.doctor || 'No doctor on the sheet'].join(' · ') }), h('small', { text: p.ward + ' · admitted ' + C.dayName(C.iso(p.since)) })]),
              h('span', { class: 'cc-mx-val' }, [h('b', { text: 'Day ' + Math.max(1, Math.ceil(p.days)) }), h('small', { text: 'usual up to ' + days(p.usual) + (p.own ? '' : ', all services') })])]);
          })) : u.empty(S.inNow ? 'No one in hospital is past the usual stay for their service.' : 'No inpatient sheet is open.'),
          S.past.length ? u.note('No patient is named on this page. The wards on Pulse show who is where.') : null])
      ]),
      u.note('A stay runs from a treatment sheet’s admission to its closing; outpatient sheets aren’t counted. The usual stay of a service is the length three of four of its stays were within, when it has at least ' + C.MIN_STAYS + ' in the period; otherwise the hospital’s. A day’s census is every inpatient sheet open at any time that day.')
    ];
    return u.card('ccStay', 'Length of stay and census', per.label, [h('div', { class: 'cc-ins-body' }, kids)]);
  }

  /* ── 2 · staffing ahead ── */
  function loadAhead(again) {
    var day = C.iso(new Date()); if (!window.ccNow || !window.ccNow.history || st.ahBusy || (st.ahDay === day && !again)) return;
    st.ahBusy = true; st.ahFail = '';
    var db = K.db, now = Date.now(), ms = C.aheadMonths(now), years = {}, fresh = {}, fins = {}, have = [];
    ms.forEach(function (m) { years[m.slice(0, 4)] = 1; });
    var pS = Promise.all(ms.map(function (m) { return db.collection('dsched_pub').doc(m).get().then(function (s) {
      var list = null; try { list = s.exists ? JSON.parse((s.data() || {}).shifts) : null; } catch (e) { list = null; }
      if (Array.isArray(list)) { fresh[m] = list.filter(function (x) { return x && typeof x === 'object'; }); have.push(m); }
    }); }));
    var pF = Promise.all(Object.keys(years).map(function (y) { return db.collection('dsched_private').doc(y).get().then(function (s) {
      try { var f = s.exists ? JSON.parse((s.data() || {}).finance) : null; if (f && typeof f === 'object') fins[y] = f; } catch (e) {} }).catch(function () {}); }));
    Promise.all([window.ccNow.history(K), pS, pF]).then(function (r) {
      var H = r[0], shifts = H.shifts.filter(function (x) { return ms.indexOf(String(x.date).slice(0, 7)) < 0; });
      ms.forEach(function (m) { if (fresh[m]) shifts = shifts.concat(fresh[m]); });
      H.have.forEach(function (m) { if (ms.indexOf(m) < 0) have.push(m); });
      st.ah = C.ahead(H.visits, shifts, fins, Date.now(), have); st.ah.noRates = !Object.keys(fins).length; st.ahDay = day; st.ahBusy = false; redraw();
    }).catch(function (e) {
      st.ahBusy = false; st.ahDay = day; st.ahFail = /permission-denied/.test(code(e)) ? 'Pravix refused to show the visits or the schedule to this account.' : 'Couldn’t reach Pravix for the schedule ahead.'; redraw();
    });
  }
  var SHIFT = { day: 'Day shift', swing: 'Swing shift', night: 'Overnight' };
  function aheadCard() {
    var h = K.h, u = U(), A = st.ah; loadAhead();
    function wrap(kids) { return u.card('ccAhead', 'Staffing ahead', 'The next ' + C.DAYS_AHEAD + ' days', [h('div', { class: 'cc-ins-body' }, kids)]); }
    if (st.ahFail) return wrap([h('p', { class: 'cc-empty', id: 'ccAheadFail', text: st.ahFail })]);
    if (!A) return wrap([h('p', { class: 'cc-empty', role: 'status', text: 'Reading the schedule ahead…' })]);
    var max = A.nights.reduce(function (a, n) { return Math.max(a, n.usual); }, 0) || 1, R = A.relief, docs = Object.keys(R.doctors).map(function (k) { return R.doctors[k]; }).sort(function (a, b) { return b.cost - a.cost; });
    function nightSay(n) {
      return !n.published ? 'schedule not published' : !n.doctorHours ? 'no doctor scheduled' : u.plural(n.doctors.length, 'doctor', 'doctors') + ', ' + n.doctorHours + ' doctor-hours' + (n.pct == null ? '' : n.pct >= C.OVER ? ', ' + n.pct + '% busier than a usual night' : n.pct <= -C.OVER ? ', ' + Math.abs(n.pct) + '% under a usual night' : ', about a usual night');
    }
    var chart = colChart({ id: 'ccAheadNights', max: max, y: [String(Math.round(max)), '0'],
      cols: A.nights.map(function (n, i) { return { v: n.usual, cls: n.flag === 'over' || n.flag === 'none' ? 'is-over' : n.flag === 'unpublished' ? 'is-unknown' : '', from: C.iso(n.from), tip: [dateOf(n.from, true) + ' night' + (i === 0 ? ' (tonight)' : ''), 'About ' + u.plural(Math.round(n.usual), 'pet', 'pets') + ' usually arrive', nightSay(n).replace(/^./, function (c) { return c.toUpperCase(); })] }; }),
      labels: A.nights.map(function (n, i) { var d = new Date(n.from); return i % 2 ? '' : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][d.getDay()] + ' ' + d.getDate(); }),
      key: [h('span', {}, [h('i', { class: 'cc-mx-sw' }), 'Pets usually arriving, 5 PM to 7 AM']), h('span', {}, [h('i', { class: 'cc-mx-sw is-over' }), 'More per doctor than a usual night']), h('span', {}, [h('i', { class: 'cc-mx-sw is-unknown' }), 'Schedule not published'])],
      said: 'The next ' + A.days + ' nights. ' + A.nights.map(function (n) { return dateOf(n.from) + ': about ' + Math.round(n.usual) + ' pets, ' + nightSay(n); }).join('; ') + '.' });
    return wrap([
      h('div', { class: 'cc-mx-stats', id: 'ccAheadStats' }, [
        stat('ccAheadOpenN', 'Open shifts', String(A.open.length), A.open.length ? 'No doctor on ' + (A.open.length === 1 ? 'it' : 'them') + ' yet' : 'Every published shift has a doctor'),
        stat('ccAheadRelief', 'Relief on the books', A.noRates && R.shifts ? '—' : money(R.total), R.shifts ? u.plural(R.shifts, 'relief shift', 'relief shifts') + ' · ' + u.nf(R.hours) + ' hours' + (R.unpriced ? ' · ' + R.unpriced + ' without a rate' : '') : 'No relief shift scheduled'),
        stat('ccAheadOverN', 'Nights above staffing', String(A.over.length), 'Of ' + A.days + ', at least ' + C.OVER + '% busier per doctor than a usual night')
      ]),
      chart,
      A.unpublished.length ? u.note('Not published yet, so those nights aren’t judged: ' + A.unpublished.map(function (m) { return new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); }).join(', ') + '.', true) : null,
      h('div', { class: 'cc-mo-3 cc-mx-3' }, [
        h('div', { id: 'ccAheadOver' }, [h('h4', { class: 'cc-ins-h', text: 'Nights above staffing' }),
          A.over.length ? h('ul', { class: 'cc-mx-list' }, A.over.map(function (n) {
            return h('li', {}, [h('span', {}, [h('b', { text: dateOf(n.from, true) }), h('small', { text: n.doctorHours ? n.doctors.map(function (x) { return 'Dr. ' + x; }).join(', ') : 'No doctor scheduled' })]),
              h('span', { class: 'cc-mx-val' }, [h('b', { text: n.doctorHours ? n.pct + '% busier' : 'Unstaffed' }), h('small', { text: 'about ' + u.plural(Math.round(n.usual), 'pet', 'pets') })])]);
          })) : u.empty(A.base == null ? 'Not enough published schedule in the last eight weeks to know a usual night.' : 'No night is above its usual load.')]),
        h('div', { id: 'ccAheadOpen' }, [h('h4', { class: 'cc-ins-h', text: 'Open shifts' }),
          A.open.length ? h('ul', { class: 'cc-mx-list' }, A.open.slice(0, 8).map(function (o) {
            return h('li', {}, [h('span', {}, [h('b', { text: o.from ? dateOf(o.from, true) : C.dayName(o.date) }), h('small', { text: SHIFT[o.type] || o.label || 'Shift' })]),
              h('span', { class: 'cc-mx-val' }, [h('b', { text: o.from ? clock(o.from) + ' to ' + clock(o.to) : (o.hours ? o.hours + ' hours' : '') })])]);
          })) : u.empty('No open shift on the published schedule.'),
          A.open.length > 8 ? u.note(u.plural(A.open.length - 8, 'more open shift', 'more open shifts') + ' in Scheduling.') : null]),
        h('div', { id: 'ccAheadDocs' }, [h('h4', { class: 'cc-ins-h', text: 'Relief already scheduled' }),
          docs.length ? u.bars(docs, { size: function (r) { return r.cost; }, value: function (r) { return money(r.cost); }, sub: function (r) { return u.plural(r.n, 'shift', 'shifts') + ' · ' + u.nf(r.hours) + ' hours'; } })
            : u.empty(R.shifts ? 'The schedule’s rates couldn’t be read, so these shifts have no cost here.' : 'No relief shift in the next ' + A.days + ' days.')])
      ]),
      more('ccAheadTable', 'ahead', 'Night by night', ['Night', 'Pets usually', 'Doctors', 'Against a usual night'], A.nights.map(function (n) {
        return { cls: n.flag === 'over' || n.flag === 'none' ? 'is-crunch' : null, cells: [dateOf(n.from), String(n.usual), !n.published ? 'Not published' : n.doctorHours ? n.doctors.map(function (x) { return 'Dr. ' + x; }).join(', ') : 'None scheduled',
          !n.published || n.pct == null ? '—' : (n.pct > 0 ? '+' : n.pct < 0 ? '−' : '') + Math.abs(n.pct) + '%'] }; })),
      u.note('Each night, 5 PM to 7 AM, is worked out as Tonight is: the pets that usually arrive on that weekday over the last ' + (A.weeks || 8) + ' weeks in Flow, against the doctors on the published schedule. Relief is priced with the schedule’s own rates. Doctors only.')
    ]);
  }

  /* ── 3 · doctor scorecards: off until he turns them on ── */
  function scoreCard(R) {
    var h = K.h, u = U(), on = prefs().scorecards, wall = K.wall ? K.wall() : null; if (wall) return null;
    var sw = h('button', { type: 'button', class: 'cc-wall-switch cc-mx-switch', id: 'ccScoreSwitch', role: 'switch', 'aria-checked': on ? 'true' : 'false', onclick: function () { change({ scorecards: !on }); K.say(on ? 'Scorecards are off.' : 'Scorecards are on.'); } },
      [h('span', { class: 'cc-wall-knob', 'aria-hidden': 'true' }), h('span', { text: 'Show scorecards' })]);
    var head = h('div', { class: 'cc-mx-swrow' }, [h('p', { class: 'cc-note', id: 'ccScoreSub', text: on ? 'Only you see these. They aren’t on the wall or in any export.' : 'Each doctor’s cases, charges, missed charges, discounts and safety checks beside the hospital’s. Sensitive, so they stay off until you turn them on. Only you would see them.' }), sw]);
    if (!on) return u.card('ccScore', 'Doctor scorecards', 'Off', [h('div', { class: 'cc-ins-body' }, [head])]);
    var recs = window.ccNow && window.ccNow.records ? window.ccNow.records() : null, per = R.per;
    var X = C.scorecards(R.sheets, recs || [], per, R.at.getTime()), H = X.hospital, M = window.ccInsightsCore.money;
    function pc(v) { return v == null ? '—' : v + '%'; }
    function item(label, value, hosp, sub) { return h('div', {}, [h('dt', {}, [label, sub ? h('small', { text: sub }) : null]), h('dd', {}, [h('b', { text: value }), h('small', { text: 'Hospital ' + hosp })])]); }
    function cardOf(r) {
      var ini = String(r.name).replace(/^Dr\.?\s+/i, '').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
      return h('article', { class: 'cc-sc' + (r.few ? ' is-few' : ''), 'data-doctor': r.key, 'aria-label': r.name }, [
        h('header', {}, [h('span', { class: 'cc-bars-av', 'aria-hidden': 'true', text: r.key === '~' ? '—' : ini }), h('span', {}, [h('b', { text: r.name }), h('small', { text: u.plural(r.cases, 'case', 'cases') + (r.few ? ' · too few to compare fairly' : '') })])]),
        h('dl', {}, [
          item('Charges per case', r.perCase == null ? '—' : M(r.perCase), H.perCase == null ? '—' : M(H.perCase)),
          item('Left off the invoice', pc(r.leftPct), pc(H.leftPct), r.left ? M(r.left) : ''),
          item('Discounts and waivers', pc(r.gavePct), pc(H.gavePct), r.gave ? M(r.gave) : ''),
          item('Safety checks before incision', r.an ? pc(r.checks) : '—', H.an ? pc(H.checks) : '—', r.an ? u.plural(r.an, 'anesthesia case', 'anesthesia cases') : 'no anesthesia case'),
          item('Records signed on time', r.signedOf ? pc(r.signed) : '—', H.signedOf ? pc(H.signed) : '—', r.signedOf ? 'of ' + r.signedOf : '')
        ])
      ]);
    }
    return u.card('ccScore', 'Doctor scorecards', per.label, [h('div', { class: 'cc-ins-body' }, [
      head,
      X.doctors.length ? h('div', { class: 'cc-sc-grid', id: 'ccScoreGrid' }, X.doctors.map(cardOf)) : u.empty('No treatment sheet with a charge check closed in this period.'),
      h('p', { class: 'cc-ins-note', id: 'ccScoreHosp', text: 'The hospital in this period: ' + u.plural(H.cases, 'case', 'cases') + ', ' + (H.perCase == null ? 'no charges' : M(H.perCase) + ' a case') + '; ' + pc(H.leftPct) + ' left off the invoice; ' + pc(H.gavePct) + ' given away' + (H.an ? '; ' + pc(H.checks) + ' of ' + u.plural(H.an, 'anesthesia case', 'anesthesia cases') + ' with both checks' : '') + '.' }),
      recs === null ? u.note('Reading anesthesia records for the safety checks…') : null,
      u.note('A case is a closed treatment sheet with a charge check, under the doctor on the sheet. Left off and discounts are a share of what was chartable: charged plus that amount. Safety checks are the patient confirmed and the time-out done before incision, on anesthesia records linked to that doctor’s sheets, over at most the last 12 weeks; signed on time is within 24 hours. A doctor with fewer than ' + X.min + ' cases is shown, and marked: a few cases say little.')
    ])]);
  }

  function reset() { if (st.off) { try { st.off(); } catch (e) {} } clearTimeout(st.saveT); closeEditor(true); st = blank(); }
  window.ccMore = { use: use, prefs: prefs, reset: reset, notesIn: notesIn, mark: mark, marksFor: marksFor, legend: legend, button: button, openEditor: openEditor, closeEditor: closeEditor,
    stays: staysCard, ahead: aheadCard, score: scoreCard,
    state: function () { return JSON.parse(JSON.stringify({ prefs: st.prefs, err: st.err, saving: st.saving, ah: st.ah, ahFail: st.ahFail })); } };
})();
