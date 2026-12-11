/* Pravix Command Center · Pulse: anesthesia, live (cc5, Dec 8 2026).
   Daniel: "I also want the ability to see live anesthesia cases as they happen."
   Every record in Anesia that is planned, under anesthesia or just ended, as Anesia saves it. Anesia saves each entry the
   moment it is made, so a new reading is here within a second or two. The first part of Pulse (step 4 of the build
   order); the rest of the hospital's live view joins this section later.

   What it reads: one listener on anesia_records (tenant_id ==, status in planned / active / ended) from the moment the
   owner signs in until sign-out. Signed records aren't read. Nothing is written, and no rule changed: the owner's account
   may already read these records. Every figure on a card is the record's own, worked out by Anesia's engine
   (/anesia/engine.js): the weight in force, the gas setting, who is on the case, what is running. Nothing here judges a
   reading: the only cue is how long ago the last vitals were written down.

   cc6, the live mirror (Dec 9). Daniel: "Remember this is to display on my command center. It's view only. Imagine I can
   see what the techs see in real time." Watch live opens Anesia's own screen for one case in a window over the blurred page (a sheet on a phone), in a frame:
   /anesia/?embed=1&watch=1#r=<id>. Anesia then listens to that one record, writes nothing (not the record, not the sheet,
   not that someone is watching) and nothing in it can be pressed or typed; see the first block of anesia/app.js.

   Dec 9, two more. Daniel: "Today board. One shared clock across the top, and every case as a bar: planned, anesthesia,
   surgery, recovery, done." and "Your own alerts. You set the rules [...] Pulse stays quiet until one of your rules is met,
   then it surfaces at the top. Nothing is judged unless you've told it what to judge."
   - The board: every case of the day from Anesia's records. Surgery is incision to procedure end (or closure). A case
     signed while Pulse is open is kept from memory; one signed earlier today is asked for once at sign-in
     (tenant_id ==, end >=), which needs the index anesia_records: tenant_id ↑, end ↑; without it the board says so.
   - Alerts: his rules, in pvx_config/{hospital}/owner/alerts (his alone; see firestore.rules), worked out here every
     few seconds against the records. Nothing else in Pravix reads them or acts on them. */
(function () {
  'use strict';
  var A = window.Anesia, K = null, NS = 'http://www.w3.org/2000/svg', MIN = 60000, LATE = 10;      /* LATE: minutes without vitals before the line says so */
  var st = blank();
  function blank() { return { recs: null, off: null, tick: 0, fail: '', at: null, was: {}, flash: {}, gone: {}, signed: {}, signedNote: '',
    rules: null, training: false, rulesOff: null, rulesErr: '', saving: '', seen: {}, alerts: [], keys: null, evalAt: 0, attn: [], attnSig: '' }; }
  function stop() { if (window.ccFloor) window.ccFloor.stop(); shut(true); closeEditor(true); if (st.off) { try { st.off(); } catch (e) {} } if (st.rulesOff) { try { st.rulesOff(); } catch (e) {} }
    clearInterval(st.tick); clearTimeout(saveT); st = blank(); badge(0); }

  function start(kit) {
    K = kit; if (st.off || !A) return;
    st.off = K.db.collection('anesia_records').where('tenant_id', '==', K.hospital.id).where('status', 'in', ['planned', 'active', 'ended']).onSnapshot(got, lost);
    clearInterval(st.tick); st.tick = setInterval(function () { clock(Date.now()); }, 1000);
    signedToday(); listenRules();
    if (window.ccFloor) window.ccFloor.start(kit, function () { if (st.recs) judge(Date.now()); redraw(); });      /* cc14: his alerts and the attention list look again whenever the hospital changes */
         /* cc13: the rest of the hospital, from the same moment */
  }
  /* the board: records signed earlier today, once (the listener above never sees a signed record) */
  function signedToday() {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    K.db.collection('anesia_records').where('tenant_id', '==', K.hospital.id).where('end', '>=', d.getTime()).get().then(function (q) {
      var m = {}; q.forEach(function (x) { var r = x.data(); if (r && r.patient && r.status === 'signed') { r.id = r.id || x.id; m[r.id] = r; } });
      st.signed = m; st.signedNote = ''; redraw();
    }, function (e) {
      st.signedNote = /failed-precondition/.test(String(e && e.code)) ? 'Cases signed before you opened Pulse need an index in the database to show here (anesia_records: tenant_id, end).'
        : 'Cases signed before you opened Pulse couldn’t be read.';
      redraw();
    });
  }
  function lost(e) {
    st.fail = /permission-denied/.test(String((e && e.code) || '')) ? 'Pravix refused to show anesthesia records to this account.' : 'The live connection dropped. Check the connection, then try again.';
    if (st.off) { try { st.off(); } catch (x) {} } st.off = null; redraw();
  }
  function got(snap) {
    var list = [], first = st.recs === null, was = st.was, now = Date.now(), next = {};
    snap.forEach(function (d) { var r = d.data(); if (r && typeof r === 'object' && r.patient) { r.id = r.id || d.id; list.push(r); } });
    list.forEach(function (r) {
      var v = lastOf(r.vitals), w = was[r.id];
      next[r.id] = { status: r.status, v: v ? v.id : '' };
      if (first) return;
      if (r.status === 'active' && (!w || w.status !== 'active')) K.toast(stop_('Anesthesia started: ' + name(r)));
      else if (r.status === 'ended' && w && w.status === 'active') K.toast(stop_('Anesthesia ended: ' + name(r)));
      if (w && next[r.id].v && w.v !== next[r.id].v) st.flash[r.id] = now;      /* a reading just arrived: its card shows it */
    });
    if (!first) (st.recs || []).forEach(function (r) {      /* gone from the listener: signed (or deleted); the board keeps today's */
      if (!next[r.id] && r.status !== 'planned' && r.start && sameDay(r.end || r.start, now)) st.gone[r.id] = Object.assign({}, r, { status: 'signed' });
    });
    st.was = next; st.recs = list; st.at = new Date(); st.fail = '';
    judge(now);
    badge(list.filter(function (r) { return r.status === 'active'; }).length); redraw();
  }
  function redraw() { if (K && K.view() === 'pulse') K.draw(); }      /* another section isn't redrawn for a reading */
  function badge(n) {
    var b = document.getElementById('ccPulseCount'); if (!b) return; var a = st.alerts.length;
    b.textContent = n ? String(n) : a ? String(a) : ''; b.hidden = !n && !a; b.classList.toggle('is-alert', !!a);      /* amber while one of his alerts is met */
    if (window.ccNum) window.ccNum.one(b);
    b.setAttribute('aria-label', [n ? n + ' under anesthesia' : '', a ? a + (a > 1 ? ' alerts' : ' alert') : ''].filter(Boolean).join(', '));
  }

  /* ── reading a record ── */
  function live(list) { return (list || []).filter(function (x) { return x && !x.void; }); }
  function lastOf(list) { var a = live(list).sort(function (x, y) { return x.at - y.at; }); return a[a.length - 1] || null; }
  function stop_(t) { return /\.$/.test(t) ? t : t + '.'; }      /* "B." ends its own sentence */
  function name(r) { var n = String((r.patient && r.patient.name) || '').trim(); return !n ? 'Unnamed patient' : hush() ? initials(n) : n; }
  /* cc8 · on the office TV, with others in the room: "Biscuit" is B., "Mr Whiskers" is M. W. */
  function hush() { var w = K && K.wall ? K.wall() : null; return !!(w && w.initials); }
  function initials(n) { return n.split(/\s+/).filter(function (x) { return /[\p{L}\p{N}]/u.test(x); }).slice(0, 3).map(function (x) { return Array.from(x.replace(/^[^\p{L}\p{N}]+/u, ''))[0].toUpperCase() + '.'; }).join(' ') || '·'; }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function clockTime(t) { return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  function span(ms) { var m = Math.max(0, Math.floor(ms / MIN)), h = Math.floor(m / 60); return h ? h + ' h ' + (m % 60) + ' min' : m + ' min'; }
  function sameDay(t, now) { var a = new Date(t), b = new Date(now); return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function about(r, now) {
    var p = r.patient || {}, w = A.weightAt(r, now), bits = [cap(p.species), String(p.breed || '').trim(), w ? A.sig(w, 3) + ' kg' : '', p.asa ? 'ASA ' + p.asa + (p.emergency ? 'E' : '') : ''];
    return bits.filter(Boolean).join(' · ');
  }
  function team(r, now) {
    var on = A.staffOn(r, now).map(function (s) { return (A.ROLES[s.role] || 'Staff') + ' ' + s.name; });
    if (!on.length && r.team) { if (r.team.resident) on.push('Intern ' + r.team.resident); if (r.team.supervisor) on.push('Supervisor ' + r.team.supervisor); }
    return on;
  }
  var SHOWN = ['hr', 'rr', 'spo2', 'etco2', 'map', 'temp'], TREND = 15;
  /* Dec 9: which way a reading is moving, never whether that is good: the last figure against the last one written
     down at least TREND minutes before it. A case younger than that shows no arrow. */
  function trend(pts) {
    if (pts.length < 2) return null;
    var last = pts[pts.length - 1], cut = last[0] - TREND * MIN, then = null;
    pts.forEach(function (p) { if (p[0] <= cut) then = p; });
    if (!then) return null;
    var dec = Math.min(1, Math.max(places(last[1]), places(then[1]))), d = +(last[1] - then[1]).toFixed(dec), n = Math.abs(d).toFixed(dec);
    return { d: d, text: (d > 0 ? '↑ ' : d < 0 ? '↓ ' : '→ ') + n, say: d > 0 ? 'up ' + n + ' in ' + TREND + ' minutes' : d < 0 ? 'down ' + n + ' in ' + TREND + ' minutes' : 'no change in ' + TREND + ' minutes' };
  }
  function places(n) { var t = String(n).split('.')[1]; return t ? t.length : 0; }
  /* Dec 9: the two checks Anesia asks for before incision, as the record holds them */
  function checks(r) {
    var to = A.timeoutStatus(r), c = r.confirmed;
    return [
      A.isConfirmed(r) ? { done: true, id: 'confirm', text: 'Patient confirmed', at: c && c.at ? c.at : null } : { done: false, id: 'confirm', text: 'Patient not confirmed' },
      !to ? { done: false, id: 'timeout', text: 'No time-out yet' } : to.complete ? { done: true, id: 'timeout', text: 'Time-out done', at: to.at }
        : { done: false, id: 'timeout', text: 'Time-out: ' + to.open.length + ' of ' + A.TIMEOUT.length + ' not done', at: to.at }
    ];
  }
  function series(r, key) { return live(r.vitals).filter(function (v) { return typeof v[key] === 'number'; }).sort(function (a, b) { return a.at - b.at; }).map(function (v) { return [v.at, v[key]]; }); }
  function running(r, now) {
    var out = [], iso = A.gasAt(r, 'iso', now), sevo = A.gasAt(r, 'sevo', now), o2 = A.gasAt(r, 'o2', now), vent = A.ventAt(r, now);
    if (iso) out.push('Isoflurane ' + iso + '%'); if (sevo) out.push('Sevoflurane ' + sevo + '%'); if (o2) out.push('O₂ ' + o2 + ' L/min');
    if (vent && A.VENT[vent.mode]) out.push(A.VENT[vent.mode]);
    live(r.infusions).forEach(function (i) { var x = A.rateAt(i, now), d = A.drug(r, i.drugId); if (x !== null && d) out.push(d.name + ' ' + x + ' ' + i.unit); });
    return out;
  }

  /* ── drawing ── */
  function spark(points, from, to) {
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 100 26'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'cc-spark'); s.setAttribute('aria-hidden', 'true');
    if (points.length < 2) return s;
    var lo = Infinity, hi = -Infinity; points.forEach(function (p) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
    var pad = (hi - lo) * 0.15 || 1, w = Math.max(1, to - from), d = points.map(function (p, i) {
      return (i ? 'L' : 'M') + (Math.round((p[0] - from) / w * 1000) / 10) + ' ' + (Math.round((1 - (p[1] - (lo - pad)) / (hi - lo + 2 * pad)) * 240) / 10 + 1);
    }).join(' ');
    var path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); path.setAttribute('vector-effect', 'non-scaling-stroke'); s.appendChild(path);
    return s;
  }
  function tile(id, label, value, sub, lead, extra) {
    var h = K.h;
    return h('div', { class: 'cc-card cc-stat cc-tile is-still' + (lead ? ' is-lead' : ''), id: id }, [
      h('span', { class: 'cc-tile-top' }, [h('span', { class: 'cc-stat-label', text: label })]), h('span', { class: 'cc-stat-value', text: value }), h('span', { class: 'cc-stat-sub', text: sub }), extra || null
    ]);
  }
  /* ── the Today board (Dec 9): every case of the day on one clock ── */
  function firstEvent(r, kinds, after) {
    var a = live(r.events).filter(function (e) { return kinds.indexOf(e.kind) >= 0 && (!after || e.at >= after); }).sort(function (x, y) { return x.at - y.at; });
    return a[0] || null;
  }
  function phases(r, now) {
    var out = { planned: null, an: null, surg: null, rec: null, done: null }, rc = r.recovery;
    if (r.status === 'planned') { out.planned = [r.created_at || now, now]; return out; }
    if (!r.start) return out;
    out.an = [r.start, r.end || now, r.status === 'active'];
    var inc = firstEvent(r, ['incision']);
    if (inc) { var fin = firstEvent(r, ['procedure_end'], inc.at) || firstEvent(r, ['closure'], inc.at); out.surg = [inc.at, fin ? fin.at : (r.end || now), !fin && r.status === 'active']; }
    if (rc && rc.start) out.rec = [rc.start, rc.end || now, !rc.end && r.status !== 'signed'];
    if (r.status === 'signed' || (r.status === 'ended' && !(rc && rc.start && !rc.end))) out.done = (rc && rc.end) || r.end;
    return out;
  }
  function stateOf(r, ph) {
    if (r.status === 'planned') return { k: 'plan', t: 'Planned', s: 'set up ' + clockTime(ph.planned[0]) };
    if (r.status === 'active') return ph.surg && ph.surg[2] ? { k: 'surg', t: 'In surgery', s: 'since ' + clockTime(ph.surg[0]) } : { k: 'an', t: 'Under anesthesia', s: 'since ' + clockTime(r.start) };
    if (ph.rec && ph.rec[2]) return { k: 'rec', t: 'In recovery', s: 'since ' + clockTime(ph.rec[0]) };
    return { k: 'done', t: r.status === 'signed' ? 'Done, signed' : 'Done, not signed', s: ph.done ? 'at ' + clockTime(ph.done) : '' };
  }
  function dayCases(all, now) {
    var m = {};
    Object.keys(st.signed).forEach(function (k) { m[k] = st.signed[k]; });
    Object.keys(st.gone).forEach(function (k) { m[k] = st.gone[k]; });
    all.forEach(function (r) { m[r.id] = r; });
    return Object.keys(m).map(function (k) { return m[k]; }).filter(function (r) {
      if (r.status === 'planned') return sameDay(r.updated_at || r.created_at, now);
      if (!r.start) return false;
      return r.status === 'active' || A.inRecovery(r) || sameDay(r.start, now) || sameDay(r.end || r.start, now);
    }).sort(function (a, b) { return (a.start || a.created_at || now) - (b.start || b.created_at || now); });
  }
  function board(all, now) {
    var h = K.h, list = dayCases(all, now);
    var HR = 60 * MIN, lo = now - 2 * HR, hi = now + HR;
    list.forEach(function (r) { var t = r.start || r.created_at; if (t && t < lo) lo = t; });
    var from = Math.floor(lo / HR) * HR, to = Math.ceil(hi / HR) * HR, w = to - from;
    function pc(t) { return Math.max(0, Math.min(100, (t - from) / w * 100)); }
    function seg(cls, p) { return h('i', { class: 'cc-tb-seg ' + cls, style: 'left:' + pc(p[0]).toFixed(2) + '%;width:' + Math.max(0.5, pc(p[1]) - pc(p[0])).toFixed(2) + '%', 'data-a': String(p[0]), 'data-live': p[2] ? '1' : null }); }
    var step = (w / HR) > 12 ? 3 : (w / HR) > 7 ? 2 : 1, ticks = [], grid = [];
    for (var t = from; t <= to; t += step * HR) {
      grid.push(h('i', { style: 'left:' + pc(t).toFixed(2) + '%' }));
      if (Math.abs(pc(t) - pc(now)) > 6) ticks.push(h('span', { class: ((t - from) / HR / step) % 3 ? 'is-minor' : null, style: 'left:' + pc(t).toFixed(2) + '%', text: new Date(t).toLocaleTimeString('en-US', { hour: 'numeric' }) }));      /* a phone shows every third */
    }
    var rows = list.map(function (r) {
      var ph = phases(r, now), sx = stateOf(r, ph), segs = [], said = [name(r) + (r.procedure ? ', ' + r.procedure : '') + (r.kind === 'training' ? ', training' : '') + ': ' + sx.t.toLowerCase() + (sx.s ? ' ' + sx.s : '')];
      if (ph.planned) segs.push(seg('is-plan', [ph.planned[0], ph.planned[1], true]));
      if (ph.an) { segs.push(seg('is-an', ph.an)); said.push('anesthesia ' + clockTime(ph.an[0]) + (ph.an[2] ? ' on' : ' to ' + clockTime(ph.an[1]))); }
      if (ph.surg) { segs.push(seg('is-surg', ph.surg)); said.push('surgery ' + clockTime(ph.surg[0]) + (ph.surg[2] ? ' on' : ' to ' + clockTime(ph.surg[1]))); }
      if (ph.rec) { segs.push(seg('is-rec', ph.rec)); said.push('recovery ' + clockTime(ph.rec[0]) + (ph.rec[2] ? ' on' : ' to ' + clockTime(ph.rec[1]))); }
      if (ph.done) segs.push(h('b', { class: 'cc-tb-done', style: 'left:' + pc(ph.done).toFixed(2) + '%' }, [tick()]));
      var card = r.status === 'active' || A.inRecovery(r), past = !card && r.status !== 'planned';
      return h('li', { class: 'cc-tb-row is-' + sx.k, 'data-rec': r.id }, [
        h('span', { class: 'cc-sr', text: said.join('; ') + '.' }),
        h(card || past ? 'button' : 'span', card ? { type: 'button', class: 'cc-tb-who is-link', tabindex: '-1', 'aria-hidden': 'true', onclick: function () { toCase(r.id); } }
          : past ? { type: 'button', class: 'cc-tb-who is-link is-rw', 'data-rewind': r.id, 'aria-label': 'Rewind ' + name(r), title: 'Rewind this case', onclick: function (e) { watch(r.id, e.currentTarget, { rewind: true }); } } : { class: 'cc-tb-who', 'aria-hidden': 'true' }, [
          past ? h('span', { class: 'cc-tb-name' }, [rwIco(), name(r)]) : h('span', { class: 'cc-tb-name', text: name(r) }),
          h('small', { text: [r.procedure, r.kind === 'training' ? 'Training' : ''].filter(Boolean).join(' · ') })]),      /* a pointer's way to the case; the card itself is in the reading order */
        h('span', { class: 'cc-tb-track', 'aria-hidden': 'true' }, segs),
        h('span', { class: 'cc-tb-state', 'aria-hidden': 'true' }, [h('b', { text: sx.t }), sx.s ? h('small', { text: sx.s }) : null])
      ]);
    });
    var KEY = [['is-plan', 'Planned'], ['is-an', 'Anesthesia'], ['is-surg', 'Surgery'], ['is-rec', 'Recovery'], ['is-done', 'Done']];
    return h('section', { class: 'cc-card cc-tb', id: 'ccPulseToday', 'aria-labelledby': 'ccPulseTodayH', 'data-from': String(from), 'data-to': String(to) }, [
      h('header', { class: 'cc-tb-head' }, [
        h('div', {}, [h('h2', { id: 'ccPulseTodayH', text: 'Today' }), h('p', { class: 'cc-note', text: list.length ? list.length + (list.length > 1 ? ' cases' : ' case') + ' on one clock' : 'No cases yet today' })]),
        h('ul', { class: 'cc-tb-key', 'aria-label': 'Key' }, KEY.map(function (k) { return h('li', {}, [k[0] === 'is-done' ? h('i', { class: 'is-done' }, [tick()]) : h('i', { class: k[0] }), k[1]]); }))
      ]),
      list.length ? h('div', { class: 'cc-tb-body' }, [
        h('div', { class: 'cc-tb-axis', 'aria-hidden': 'true' }, [h('span'), h('span', { class: 'cc-tb-ticks' }, ticks.concat([h('b', { class: 'cc-tb-nowlbl', style: 'left:' + pc(now).toFixed(2) + '%', text: 'Now' })])), h('span')]),
        h('div', { class: 'cc-tb-plot' }, [
          h('div', { class: 'cc-tb-grid', 'aria-hidden': 'true' }, grid.concat([h('b', { class: 'cc-tb-now', style: 'left:' + pc(now).toFixed(2) + '%' })])),
          h('ol', { class: 'cc-tb-rows' }, rows)
        ])
      ]) : h('p', { class: 'cc-empty', text: 'A case shows here once it is set up in Anesia.' }),
      st.signedNote ? h('p', { class: 'cc-note cc-tb-note', id: 'ccPulseTodayNote', text: st.signedNote }) : null
    ]);
  }
  function toCase(id) {
    var c = document.getElementById('ccCase-' + id); if (!c) return;
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    c.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    var hd = document.getElementById('ccCase-' + id + 'H'); if (hd) { hd.setAttribute('tabindex', '-1'); try { hd.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* ── your alerts (Dec 9): Daniel's own rules; nothing is raised that he hasn't asked for ── */
  var KINDS = {
    vital: { add: 'A vital past a number', mins: [0, 120] }, novitals: { add: 'No vitals written down', mins: [1, 120] },
    redose: { add: 'Antibiotic redose overdue', mins: [0, 120] }, long: { add: 'Anesthesia running long', mins: [10, 1440] },
    recovery: { add: 'Recovery running long', mins: [10, 1440] }, checks: { add: 'Incision before the checks' },
    /* cc14 · the hospital: Flow's waiting room, Pravix OR's bookings, the published doctor schedule */
    wait: { add: 'A patient waiting too long', mins: [1, 720], hospital: true }, room: { add: 'A full waiting room', count: [1, 60], hospital: true },
    orlate: { add: 'An OR case not started on time', mins: [5, 480], hospital: true }, docs: { add: 'Too few doctors on', count: [1, 12], hospital: true }
  };
  var WAIT_PRIO = [[1, 'P1'], [2, 'P1–2'], [3, 'P1–3'], [5, 'Anyone']];
  var RULE_VITALS = ['map', 'sap', 'hr', 'rr', 'spo2', 'etco2', 'temp'];
  function ruleOk(x) {
    if (!x || typeof x !== 'object' || !KINDS[x.kind] || typeof x.id !== 'string') return false;
    var K2 = KINDS[x.kind];
    if (K2.mins && !(typeof x.mins === 'number' && x.mins >= K2.mins[0] && x.mins <= K2.mins[1])) return false;
    if (K2.count && !(typeof x.count === 'number' && x.count >= K2.count[0] && x.count <= K2.count[1])) return false;
    if (x.kind === 'wait' && !WAIT_PRIO.some(function (p) { return p[0] === x.prio; })) return false;
    if (x.kind === 'vital') { var V = A.VITALS[x.key]; if (RULE_VITALS.indexOf(x.key) < 0 || (x.op !== 'below' && x.op !== 'above') || typeof x.value !== 'number' || x.value < V.min || x.value > V.max) return false; }
    return true;
  }
  function hm(m) { var h2 = Math.floor(m / 60); return h2 ? h2 + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'; }
  function ruleText(x) {
    if (x.kind === 'vital') { var V = A.VITALS[x.key]; return V.short + (x.op === 'below' ? ' under ' : ' over ') + x.value + ' ' + V.unit + (x.mins ? ' for ' + x.mins + ' min' : ''); }
    if (x.kind === 'novitals') return 'No vitals for ' + x.mins + ' min';
    if (x.kind === 'redose') return x.mins ? 'Redose overdue by ' + x.mins + ' min' : 'Redose overdue';
    if (x.kind === 'long') return 'Anesthesia over ' + hm(x.mins);
    if (x.kind === 'recovery') return 'Recovery over ' + hm(x.mins);
    if (x.kind === 'wait') return WAIT_PRIO.filter(function (p) { return p[0] === x.prio; })[0][1] + ' waiting over ' + hm(x.mins);
    if (x.kind === 'room') return 'More than ' + x.count + ' in the waiting room';
    if (x.kind === 'orlate') return 'OR case not started ' + hm(x.mins) + ' after its booked time';
    if (x.kind === 'docs') return x.count === 1 ? 'No doctor on' : 'Fewer than ' + x.count + ' doctors on';
    return 'Incision before the checks';
  }
  /* a rule against one record: null, or { since, detail } */
  function meets(x, r, now) {
    var on = r.status === 'active';
    if (x.kind === 'recovery') { if (!A.inRecovery(r)) return null; var rs = r.recovery.start; return now - rs >= x.mins * MIN ? { since: rs + x.mins * MIN, detail: 'in recovery since ' + clockTime(rs) } : null; }
    if (!on) return null;
    if (x.kind === 'vital') {
      var pts = series(r, x.key), n = pts.length, hit = function (v) { return x.op === 'below' ? v < x.value : v > x.value; };
      if (!n || !hit(pts[n - 1][1])) return null;
      var j = n - 1; while (j > 0 && hit(pts[j - 1][1])) j--;
      var from = pts[j][0]; if (now - from < x.mins * MIN) return null;      /* as charted: the run of readings past the number began at least that long ago */
      return { since: from, detail: 'now ' + pts[n - 1][1] + ' ' + A.VITALS[x.key].unit + ', since ' + clockTime(from) };
    }
    if (x.kind === 'novitals') { var v = lastOf(r.vitals), ref = v ? v.at : r.start; return ref && now - ref >= x.mins * MIN ? { since: ref + x.mins * MIN, detail: v ? 'last written down ' + clockTime(v.at) : 'none since anesthesia began at ' + clockTime(r.start) } : null; }
    if (x.kind === 'redose') {
      var late = A.abxStatus(r, now).filter(function (a) { return a.dueAt && now - a.dueAt >= x.mins * MIN; })[0];
      return late ? { since: late.dueAt + x.mins * MIN, detail: late.name + ' was due ' + clockTime(late.dueAt) } : null;
    }
    if (x.kind === 'long') return r.start && now - r.start >= x.mins * MIN ? { since: r.start + x.mins * MIN, detail: 'under anesthesia since ' + clockTime(r.start) } : null;
    if (x.kind === 'checks') {
      var inc = firstEvent(r, ['incision']); if (!inc) return null;
      var to = A.timeoutStatus(r), miss = [!A.isConfirmed(r) ? 'patient not confirmed' : '', !to || !to.complete ? 'time-out not done' : ''].filter(Boolean);
      return miss.length ? { since: inc.at, detail: 'incision ' + clockTime(inc.at) + ', ' + miss.join(' and ') } : null;
    }
    return null;
  }
  function whoOf(a) { return a.rec ? name(a.rec) : a.who ? floorKit().who(a.who) : ''; }
  function judge(now) {
    st.evalAt = now;
    var out = [], keys = {}, recs = (st.recs || []).filter(function (r) { return st.training || r.kind !== 'training'; }), FL = window.ccFloor;
    (st.rules || []).filter(function (x) { return x.on !== false; }).forEach(function (x) {
      if (KINDS[x.kind].hospital) { (FL ? FL.hits(x, now) : []).forEach(function (m) { var k = x.id + ':' + m.id; keys[k] = 1; out.push({ key: k, rule: x, rec: null, who: m.who, subject: m.id, since: m.since, detail: m.detail, go: m.go }); }); return; }
      recs.forEach(function (r) { var m = meets(x, r, now); if (m) { var k = x.id + ':' + r.id; keys[k] = 1; out.push({ key: k, rule: x, rec: r, since: m.since, detail: m.detail }); } });
    });
    /* cc14 · what the page already marks, with no rule of his: Flow's two-hour line, an OR case past its booking, an open shift, and
       on an anesthesia case no vitals for LATE minutes or a redose due. One of his alerts on the same thing stands in for it. */
    var marks = FL ? FL.marked(now).filter(function (m) { return !out.some(function (a) { return !a.rec && a.rule.kind === m.kind && (m.kind === 'docs' ? m.key === 'm:nodoc' : a.subject === m.subject); }); }) : [];
    recs.filter(function (r) { return r.status === 'active'; }).forEach(function (r) {
      var v = lastOf(r.vitals), ref = v ? v.at : r.start, mine = function (kind) { return out.some(function (a) { return a.rec && a.rec.id === r.id && a.rule.kind === kind; }); };
      if (ref && now - ref > LATE * MIN && !mine('novitals')) marks.push({ key: 'm:vit:' + r.id, rec: r, text: 'No vitals written down for ' + LATE + ' min', detail: v ? 'last written down ' + clockTime(v.at) : 'none since anesthesia began at ' + clockTime(r.start), since: ref + LATE * MIN, from: 'Anesia' });
      var due = A.abxStatus(r, now).filter(function (a) { return a.minsLeft !== null && a.minsLeft <= 0; })[0];
      if (due && !mine('redose')) marks.push({ key: 'm:abx:' + r.id, rec: r, text: 'Antibiotic redose due', detail: due.name + (due.dueAt ? ' was due ' + clockTime(due.dueAt) : ' is due now'), since: due.dueAt || now, from: 'Anesia' });
    });
    marks.forEach(function (m) { keys[m.key] = 1; });
    Object.keys(st.seen).forEach(function (k) { if (!keys[k]) delete st.seen[k]; });      /* once it clears, it can be raised again */
    out = out.filter(function (a) { return !st.seen[a.key]; }).sort(function (a, b) { return a.since - b.since; });
    marks = marks.filter(function (m) { return !st.seen[m.key]; }).sort(function (a, b) { return a.since - b.since; });
    var was = st.keys, fresh = was ? out.filter(function (a) { return !was[a.key]; }) : [];
    var sig = marks.map(function (m) { return m.key + '|' + m.text + '|' + m.detail; }).join('\n');
    var changed = !was || out.length !== st.alerts.length || fresh.length || st.alerts.some(function (a) { return !keys[a.key] || st.seen[a.key]; }) || sig !== st.attnSig
      || out.some(function (a, i) { return st.alerts[i] && st.alerts[i].detail !== a.detail; });
    st.alerts = out; st.keys = keys; st.attn = marks; st.attnSig = sig;
    if (fresh.length) K.toast(fresh.length > 1 ? fresh.length + ' alerts in Pulse.' : 'Alert: ' + [whoOf(fresh[0]), ruleText(fresh[0].rule)].filter(Boolean).join(' · ') + '.');      /* not on the first look: that is what the list is for */
    if (changed) { badge((st.recs || []).filter(function (r) { return r.status === 'active'; }).length); return true; }
    return false;
  }
  /* cc14 · the attention list (Daniel, Dec 10: "One short list at the top that pulls together everything already on the page that's
     off: a wait past 2 hours, an OR case past its booked time, vitals not written down, an alert you set"). His alerts first, then
     what the page marks anyway; each says where it comes from, goes to the thing itself, and can be put away until it clears. */
  var FROM = { wait: 'Flow', room: 'Flow', orlate: 'Pravix OR', docs: 'Schedule' };
  function attnList() {
    var h = K.h, wall = K.wall ? K.wall() : null, FL = window.ccFloor;
    var items = st.alerts.map(function (a) { return { key: a.key, rule: true, who: whoOf(a), training: !!(a.rec && a.rec.kind === 'training'), text: ruleText(a.rule), detail: a.detail, from: 'Your alert',
        go: a.rec ? (a.rec.status === 'active' || A.inRecovery(a.rec) ? function () { toCase(a.rec.id); } : null) : a.go && FL ? function () { FL.go(a.go); } : null, goText: a.rec ? 'Go to case' : 'Show' }; })
      .concat(st.attn.map(function (m) { return { key: m.key, rule: false, who: m.rec ? name(m.rec) : m.who ? floorKit().who(m.who) : '', training: !!(m.rec && m.rec.kind === 'training'), text: m.text, detail: m.detail, from: m.from || FROM[m.kind] || 'Pulse',
        go: m.rec ? function () { toCase(m.rec.id); } : m.go && FL ? function () { FL.go(m.go); } : null, goText: m.rec ? 'Go to case' : 'Show' }; }));
    var MAX = 4, more = items.length - MAX, shown = more > 0 && (wall || !st.attnAll) ? items.slice(0, MAX) : items;      /* a short list: the oldest four, the rest a press away */
    if (!items.length) return st.recs && (!FL || FL.ready()) ? h('p', { class: 'cc-attn-none', id: 'ccPulseAttnNone' }, [tick(), 'Nothing is marked for attention right now.']) : null;
    return h('section', { class: 'cc-alerts cc-attn', id: 'ccPulseAttn', 'aria-labelledby': 'ccPulseAttnH' }, [
      h('header', { class: 'cc-attn-head' }, [h('h2', { id: 'ccPulseAttnH', text: 'Needs attention' }), h('span', { class: 'cc-attn-n', id: 'ccPulseAttnN', 'aria-label': items.length + (items.length === 1 ? ' item' : ' items'), text: String(items.length) })]),
      h('ul', {}, shown.map(function (it) {
        return h('li', { class: 'cc-alert ' + (it.rule ? 'is-rule' : 'is-mark'), 'data-key': it.key }, [
          it.rule ? warnIco() : ring(),
          h('div', { class: 'cc-alert-text' }, [h('b', {}, it.who ? [it.who, it.training ? h('span', { class: 'cc-tag', text: 'Training' }) : null, h('span', { class: 'cc-sr', text: ': ' }), h('span', { class: 'cc-alert-rule', text: it.text })] : [h('span', { class: 'cc-alert-rule is-alone', text: it.text })]), h('small', { text: it.detail })]),
          h('div', { class: 'cc-alert-acts' }, [
            h('span', { class: 'cc-attn-from' + (it.rule ? ' is-rule' : ''), text: it.from }),
            it.go && !wall ? h('button', { type: 'button', class: 'cc-btn is-quiet', 'aria-label': it.goText + ': ' + [it.who, it.text].filter(Boolean).join(', '), onclick: it.go, text: it.goText }) : null,
            wall ? null : h('button', { type: 'button', class: 'cc-btn', id: 'ccSeen-' + it.key.replace(/[^\w-]/g, '_'), 'data-seen': it.key, 'aria-label': 'Seen: ' + [it.who, it.text].filter(Boolean).join(', '), onclick: function (e) {
              var all = [].slice.call(document.querySelectorAll('#ccPulseAttn [data-seen]')), i = all.indexOf(e.currentTarget), n2 = all[i + 1] || all[i - 1] || document.getElementById('ccPulseRules');      /* the next one keeps the focus through the redraw */
              st.seen[it.key] = 1; judge(Date.now()); K.say('Hidden until it clears.'); if (n2) n2.focus(); redraw(); }, text: 'Seen' })
          ])
        ]);
      })),
      more > 0 ? (wall ? h('p', { class: 'cc-note cc-attn-more', id: 'ccPulseAttnMore', text: 'and ' + more + ' more' })
        : h('button', { type: 'button', class: 'cc-btn is-quiet cc-attn-more', id: 'ccPulseAttnMore', 'aria-expanded': st.attnAll ? 'true' : 'false', onclick: function () { st.attnAll = !st.attnAll; redraw(); }, text: st.attnAll ? 'Show fewer' : 'Show ' + more + ' more' })) : null
    ]);
  }
  function warnIco() { return svg(['M12 3.5l9.2 16H2.8z', 'M12 9.6v4.6', 'M12 17.2v.1'], 2); }

  /* ── saving his rules: pvx_config/{hospital}/owner/alerts ── */
  var saveT = 0;
  function rulesRef() { return K.db.collection('pvx_config').doc(K.hospital.id).collection('owner').doc('alerts'); }
  function listenRules() {
    if (st.rulesOff) return;
    st.rulesOff = rulesRef().onSnapshot(function (d) {
      if (saveT) return;      /* his own edit is on its way; it wins */
      var x = d.exists ? d.data() : null;
      var next = x && Array.isArray(x.rules) ? x.rules.filter(ruleOk).slice(0, 20) : [], same = st.rules !== null && JSON.stringify(next) === JSON.stringify(st.rules) && !!(x && x.training) === !!st.training;
      st.rulesErr = '';
      if (same) { if (ed) ed.status(); return; }      /* his own save coming back: nothing to redraw, and the field he is in keeps the focus */
      st.rules = next; st.training = !!(x && x.training); st.keys = null;      /* a new set of rules: what is met now is shown, not announced */
      judge(Date.now()); redraw();
      if (ed) ed.paint();
    }, function (e) {
      st.rulesErr = /permission-denied/.test(String(e && e.code)) ? 'refused' : 'offline';
      if (st.rules === null) st.rules = [];
      if (st.rulesOff) { try { st.rulesOff(); } catch (x) {} } st.rulesOff = null; redraw(); if (ed) ed.paint();
    });
  }
  function save() {
    clearTimeout(saveT); st.saving = 'Saving…'; if (ed) ed.status();
    saveT = setTimeout(function () {
      var fb = window.firebase, u = fb && fb.auth && fb.auth().currentUser;
      rulesRef().set({ rules: st.rules, training: !!st.training, updated_at: fb.firestore.FieldValue.serverTimestamp(), updated_by_uid: u ? u.uid : '' }).then(function () {
        saveT = 0; st.saving = 'Saved'; st.rulesErr = ''; if (ed) ed.status();
      }, function (e) {
        saveT = 0; st.saving = /permission-denied/.test(String(e && e.code)) ? 'Pravix refused to save these. They work on this screen until you sign out.' : 'Not saved: no connection. They work on this screen; try again later.';
        if (ed) ed.status();
      });
    }, 500);
  }
  function changed() { save(); judge(Date.now()); redraw(); }

  /* ── the editor: a window over the page, like the mirror ── */
  var ed = null;
  function rid() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  var TEMPLATE = {
    vital: function () { return { id: rid(), kind: 'vital', key: 'map', op: 'below', value: 60, mins: 5, on: true }; },
    novitals: function () { return { id: rid(), kind: 'novitals', mins: 10, on: true }; },
    redose: function () { return { id: rid(), kind: 'redose', mins: 0, on: true }; },
    long: function () { return { id: rid(), kind: 'long', mins: 180, on: true }; },
    recovery: function () { return { id: rid(), kind: 'recovery', mins: 120, on: true }; },
    checks: function () { return { id: rid(), kind: 'checks', on: true }; },
    wait: function () { return { id: rid(), kind: 'wait', prio: 1, mins: 10, on: true }; },
    room: function () { return { id: rid(), kind: 'room', count: 8, on: true }; },
    orlate: function () { return { id: rid(), kind: 'orlate', mins: 30, on: true }; },
    docs: function () { return { id: rid(), kind: 'docs', count: 1, on: true }; }
  };
  function num(x, field, lo, hi, label, unit) {
    var h = K.h, id = 'ccAl-' + x.id + '-' + field;
    var inp = h('input', { class: 'cc-input cc-al-num', id: id, type: 'number', inputmode: field === 'value' && x.key === 'temp' ? 'decimal' : 'numeric', step: field === 'value' && x.key === 'temp' ? '0.1' : '1',
      min: String(lo), max: String(hi), value: String(x[field]), 'aria-label': label,
      oninput: function (e) {
        var v = parseFloat(e.target.value), okv = isFinite(v) && v >= lo && v <= hi;
        e.target.setAttribute('aria-invalid', okv ? 'false' : 'true');
        var msg = document.getElementById(id + 'E'); if (msg) msg.textContent = okv ? '' : label + ': ' + lo + ' to ' + hi + (unit ? ' ' + unit : '') + '.';
        if (okv) { x[field] = field === 'value' && x.key === 'temp' ? Math.round(v * 10) / 10 : Math.round(v); ed.sentence(x); changed(); }
      } });
    return inp;
  }
  function ruleRow(x) {
    var h = K.h, kids = [];
    if (x.kind === 'vital') {
      var V = A.VITALS[x.key];
      kids = [h('select', { class: 'cc-input cc-select', 'aria-label': 'Vital', onchange: function (e) {
          x.key = e.target.value; var V2 = A.VITALS[x.key]; x.value = Math.min(V2.max, Math.max(V2.min, x.value)); ed.paint(x.id); changed(); } },
          RULE_VITALS.map(function (k) { return h('option', { value: k, selected: k === x.key, text: A.VITALS[k].short }); })),
        h('select', { class: 'cc-input cc-select', 'aria-label': 'Under or over', onchange: function (e) { x.op = e.target.value; ed.sentence(x); changed(); } },
          [h('option', { value: 'below', selected: x.op === 'below', text: 'under' }), h('option', { value: 'above', selected: x.op === 'above', text: 'over' })]),
        num(x, 'value', V.min, V.max, V.short, V.unit), h('span', { class: 'cc-al-w', text: V.unit + ' for' }), num(x, 'mins', 0, 120, 'Minutes'), h('span', { class: 'cc-al-w', text: 'min' })];
    } else if (x.kind === 'novitals') kids = [h('span', { class: 'cc-al-w', text: 'No vitals written down for' }), num(x, 'mins', 1, 120, 'Minutes'), h('span', { class: 'cc-al-w', text: 'min' })];
    else if (x.kind === 'redose') kids = [h('span', { class: 'cc-al-w', text: 'Antibiotic redose overdue by' }), num(x, 'mins', 0, 120, 'Minutes'), h('span', { class: 'cc-al-w', text: 'min' })];
    else if (x.kind === 'long') kids = [h('span', { class: 'cc-al-w', text: 'Anesthesia running over' }), num(x, 'mins', 10, 1440, 'Minutes'), h('span', { class: 'cc-al-w', text: 'min' })];
    else if (x.kind === 'recovery') kids = [h('span', { class: 'cc-al-w', text: 'Recovery running over' }), num(x, 'mins', 10, 1440, 'Minutes'), h('span', { class: 'cc-al-w', text: 'min' })];
    else if (x.kind === 'wait') kids = [h('select', { class: 'cc-input cc-select', 'aria-label': 'Priority', onchange: function (e) { x.prio = +e.target.value; ed.sentence(x); changed(); } },
        WAIT_PRIO.map(function (p) { return h('option', { value: String(p[0]), selected: p[0] === x.prio, text: p[1] }); })),
      h('span', { class: 'cc-al-w', text: 'in the waiting room for over' }), num(x, 'mins', 1, 720, 'Minutes'), h('span', { class: 'cc-al-w', text: 'min' })];
    else if (x.kind === 'room') kids = [h('span', { class: 'cc-al-w', text: 'More than' }), num(x, 'count', 1, 60, 'Patients'), h('span', { class: 'cc-al-w', text: 'patients in the waiting room' })];
    else if (x.kind === 'orlate') kids = [h('span', { class: 'cc-al-w', text: 'An OR case not in the room' }), num(x, 'mins', 5, 480, 'Minutes'), h('span', { class: 'cc-al-w', text: 'min after its booked time' })];
    else if (x.kind === 'docs') kids = [h('span', { class: 'cc-al-w', text: 'Fewer than' }), num(x, 'count', 1, 12, 'Doctors'), h('span', { class: 'cc-al-w', text: 'doctors on the published schedule' })];
    else kids = [h('span', { class: 'cc-al-w', text: 'Incision written down before the patient is confirmed or the time-out is done' })];
    var onId = 'ccAl-' + x.id + '-on';
    return h('li', { class: 'cc-al-rule' + (x.on === false ? ' is-off' : ''), 'data-rule': x.id }, [
      h('label', { class: 'cc-check', title: 'On' }, [h('input', { type: 'checkbox', id: onId, checked: x.on !== false, 'aria-label': 'On: ' + ruleText(x), onchange: function (e) { x.on = e.target.checked; e.target.closest('li').classList.toggle('is-off', !x.on); changed(); } }), h('span', { class: 'cc-tick' })]),
      h('div', { class: 'cc-al-body' }, [h('div', { class: 'cc-al-line' }, kids),
        h('p', { class: 'cc-al-err', role: 'status' }, ['value', 'mins', 'count'].map(function (f) { return h('span', { id: 'ccAl-' + x.id + '-' + f + 'E' }); }))]),
      h('button', { type: 'button', class: 'cc-icon cc-al-del', 'aria-label': 'Remove: ' + ruleText(x), title: 'Remove', onclick: function () {
        st.rules = st.rules.filter(function (y) { return y !== x; }); ed.paint(); changed(); var f = document.querySelector('#ccAlertsAdd button'); if (f) f.focus(); } }, [cross()])
    ]);
  }
  function openEditor(back) {
    if (ed || !K) return;
    var h = K.h, list = h('ul', { class: 'cc-al-list', id: 'ccAlertsList' }), state = h('p', { class: 'cc-note cc-al-state', id: 'ccAlertsState', role: 'status' });
    var x = h('button', { type: 'button', class: 'cc-btn cc-mirror-x', id: 'ccAlertsClose', 'aria-label': 'Close', title: 'Close (Esc)', onclick: function () { closeEditor(); } }, [cross()]);
    function addBtn(k) {
      return h('button', { type: 'button', class: 'cc-btn', 'data-add': k, onclick: function () {
        if (st.rules.length >= 20) { K.say('Twenty alerts at most.'); return; }
        var r = TEMPLATE[k](); st.rules.push(r); ed.paint(); changed();
        var f = document.querySelector('[data-rule="' + r.id + '"] input:not([type=checkbox]), [data-rule="' + r.id + '"] select, [data-rule="' + r.id + '"] input'); if (f) f.focus(); }, text: KINDS[k].add });
    }
    var kinds = Object.keys(KINDS), adds = h('div', { id: 'ccAlertsAdd' }, [
      h('p', { class: 'cc-al-grp', id: 'ccAlertsAddA', text: 'Anesthesia' }), h('div', { class: 'cc-al-add', role: 'group', 'aria-labelledby': 'ccAlertsAddH ccAlertsAddA' }, kinds.filter(function (k) { return !KINDS[k].hospital; }).map(addBtn)),
      h('p', { class: 'cc-al-grp', id: 'ccAlertsAddB', text: 'The hospital' }), h('div', { class: 'cc-al-add', role: 'group', 'aria-labelledby': 'ccAlertsAddH ccAlertsAddB' }, kinds.filter(function (k) { return KINDS[k].hospital; }).map(addBtn))
    ]);
    var train = h('label', { class: 'cc-check cc-al-train' }, [h('input', { type: 'checkbox', id: 'ccAlertsTraining', checked: !!st.training, onchange: function (e) { st.training = e.target.checked; changed(); } }), h('span', { class: 'cc-tick' }), 'Anesthesia training records too']);
    var win = h('div', { class: 'cc-mirror-win is-form', id: 'ccAlertsWin', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ccAlertsH', 'aria-describedby': 'ccAlertsSub' }, [
      h('header', { class: 'cc-mirror-bar' }, [h('div', { class: 'cc-mirror-who' }, [h('h2', { id: 'ccAlertsH', text: 'Your alerts' }),
        h('p', { class: 'cc-note', id: 'ccAlertsSub', text: 'Pulse stays quiet until one of these is met. They’re yours: nobody else sees them, and they change nothing in any app.' })]), x]),
      h('div', { class: 'cc-al-body-scroll' }, [list,
        h('h3', { id: 'ccAlertsAddH', class: 'cc-al-h', text: 'Add an alert' }), adds, train,
        h('p', { class: 'cc-note', text: 'A vital is judged on the readings written down: “for 5 min” means every reading has been past the number for at least 5 minutes. A redose is due when Anesia says so. A wait is counted from arrival in Flow; an OR case is late against the time booked in Pravix OR; doctors on are those on the published schedule.' }), state])
    ]);
    var root = h('div', { class: 'cc-mirror is-form', id: 'ccAlerts', onclick: function (e) { if (e.target === root) closeEditor(); } }, [win]);
    ed = { root: root, back: back || null,
      paint: function (focusRule) {
        list.textContent = '';
        if (!st.rules || !st.rules.length) list.appendChild(h('li', { class: 'cc-al-none', text: 'No alerts yet. Pulse raises nothing until you add one.' }));
        else st.rules.forEach(function (r) { list.appendChild(ruleRow(r)); });
        if (focusRule) { var f = list.querySelector('[data-rule="' + focusRule + '"] select'); if (f) f.focus(); }
        ed.status();
      },
      sentence: function (r) { var b = list.querySelector('[data-rule="' + r.id + '"] .cc-al-del'); if (b) b.setAttribute('aria-label', 'Remove: ' + ruleText(r)); var c = list.querySelector('[data-rule="' + r.id + '"] input[type=checkbox]'); if (c) c.setAttribute('aria-label', 'On: ' + ruleText(r)); },
      status: function () { state.textContent = st.saving || (st.rulesErr === 'refused' ? 'Pravix refused to read your saved alerts. New ones work on this screen until you sign out.' : st.rulesErr ? 'Your saved alerts couldn’t be read: no connection.' : ''); }
    };
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeEditor(); return; }
      if (e.key !== 'Tab') return;
      var f = [].filter.call(win.querySelectorAll('button, input, select, a[href]'), function (n) { return !n.disabled && n.offsetParent !== null; });
      if (!f.length) return; var i = f.indexOf(document.activeElement);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    });
    ed.onDocKey = function (e) { if (e.key === 'Escape' && !root.contains(e.target)) { e.preventDefault(); closeEditor(); } };      /* Escape closes it even when the focus has fallen to the page */
    document.addEventListener('keydown', ed.onDocKey);
    document.body.appendChild(root); document.documentElement.classList.add('cc-mirror-on');
    ed.under = ['ccBar', 'ccTabs', 'ccMain', 'ccFoot'].map(function (i) { return document.getElementById(i); }).filter(Boolean);
    ed.under.forEach(function (el) { el.inert = true; });
    ed.paint(); x.focus();
  }
  function closeEditor(quiet) {
    if (!ed) return; var m = ed; ed = null; document.removeEventListener('keydown', m.onDocKey);
    (m.under || []).forEach(function (el) { el.inert = false; }); m.root.remove(); document.documentElement.classList.remove('cc-mirror-on');
    redraw();
    if (quiet) return; var b = document.getElementById('ccPulseRules'); try { (b || m.back).focus({ preventScroll: true }); } catch (e) {}
  }
  function caseCard(r, now) {
    var h = K.h, v = lastOf(r.vitals), from = r.start || now, ev = lastOf((r.events || []).filter(function (e) { return e.kind !== 'note'; })), who = team(r, now), run = running(r, now);
    var abx = A.abxStatus(r, now).filter(function (a) { return a.minsLeft !== null; }), fresh = st.flash[r.id] && now - st.flash[r.id] < 2600;
    var mine = st.alerts.filter(function (a) { return a.rec && a.rec.id === r.id; });
    return h('article', { class: 'cc-card cc-case' + (fresh ? ' is-new' : '') + (mine.length ? ' is-alert' : ''), id: 'ccCase-' + r.id, 'aria-labelledby': 'ccCase-' + r.id + 'H' }, [
      h('header', { class: 'cc-case-head' }, [
        h('div', { class: 'cc-case-who' }, [
          h('h3', { id: 'ccCase-' + r.id + 'H' }, [name(r), r.kind === 'training' ? h('span', { class: 'cc-tag', text: 'Training' }) : null]),
          h('p', { class: 'cc-note', text: about(r, now) }),
          r.procedure ? h('p', { class: 'cc-case-proc', text: r.procedure }) : null,
          h('ul', { class: 'cc-checks', 'aria-label': 'Before incision' }, checks(r).map(function (c) {
            return h('li', { class: c.done ? 'is-done' : 'is-open', 'data-check': c.id }, [c.done ? tick() : ring(), c.text, c.at ? h('small', { text: clockTime(c.at) }) : null]);
          }))
        ]),
        h('div', { class: 'cc-case-time' }, [
          h('span', { class: 'cc-live' }, [h('i', { 'aria-hidden': 'true' }), 'Under anesthesia']),
          h('b', { 'data-since': String(from), text: span(now - from) }),
          h('span', { class: 'cc-note', text: 'since ' + clockTime(from) })
        ])
      ]),
      h('dl', { class: 'cc-vitals' }, SHOWN.map(function (k) {
        var key = k === 'map' && !series(r, 'map').length && series(r, 'sap').length ? 'sap' : k, pts = series(r, key), V = A.VITALS[key], last = pts[pts.length - 1];
        var tr = trend(pts);
        return h('div', { class: 'cc-vital', 'data-k': key }, [
          h('dt', { text: V.short }), h('dd', {}, [h('b', { text: last ? String(last[1]) : '–' }), h('small', { text: V.unit }),
            tr ? h('span', { class: 'cc-trend', 'data-d': String(tr.d), 'aria-label': tr.say }, [h('span', { 'aria-hidden': 'true', text: tr.text })]) : null]),
          spark(pts, from, Math.max(now, last ? last[0] : now))
        ]);
      })),
      h('div', { class: 'cc-case-meta' }, [
        h('p', { class: 'cc-case-ago' + (v && now - v.at > LATE * MIN ? ' is-late' : ''), 'data-ago': v ? String(v.at) : '', text: v ? 'Last vitals ' + agoText(now - v.at) : 'No vitals written down yet' }),
        h('p', { class: 'cc-note cc-trend-key', text: 'Arrows: change over the last ' + TREND + ' min' })]),
      run.length ? h('ul', { class: 'cc-chips', 'aria-label': 'Running now' }, run.map(function (x) { return h('li', { text: x }); })) : null,
      abx.length ? h('p', { class: 'cc-ins-note' + (abx.some(function (a) { return a.minsLeft <= 0; }) ? ' is-warn' : ''), text: abx.map(function (a) { return a.name + (a.minsLeft > 0 ? ' redose in ' + a.minsLeft + ' min' : ' redose due'); }).join(' · ') + '.' }) : null,
      h('footer', { class: 'cc-case-foot' }, [
        h('p', { class: 'cc-note' }, [ev ? (A.EVENTS[ev.kind] || 'Event') + ' ' + clockTime(ev.at) : 'No events yet', who.length ? ' · ' + who.join(' · ') : '']),
        h('div', { class: 'cc-case-acts' }, [h('button', { type: 'button', class: 'cc-btn cc-watch', 'data-watch': r.id, onclick: function (e) { watch(r.id, e.currentTarget); } }, [eye(), 'Watch live']),
          h('button', { type: 'button', class: 'cc-btn is-quiet', 'data-rewind': r.id, 'aria-label': 'Rewind ' + name(r), onclick: function (e) { watch(r.id, e.currentTarget, { rewind: true }); } }, [rwIco(), 'Rewind']),
          h('a', { class: 'cc-btn is-quiet', href: '/anesia/#r=' + encodeURIComponent(r.id), target: '_blank', rel: 'noopener', text: 'Open in Anesia' })])
      ])
    ]);
  }
  function agoText(ms) { var m = Math.floor(ms / MIN); return m < 1 ? 'just now' : m + ' min ago'; }
  function recoveryCard(r, now) {
    var h = K.h, rc = r.recovery, chk = lastOf(rc.checks), marks = rc.marks || {};
    return h('article', { class: 'cc-card cc-case is-recovery' + (st.alerts.some(function (a) { return a.rec && a.rec.id === r.id; }) ? ' is-alert' : ''), id: 'ccCase-' + r.id, 'aria-labelledby': 'ccCase-' + r.id + 'H' }, [
      h('header', { class: 'cc-case-head' }, [
        h('div', { class: 'cc-case-who' }, [h('h3', { id: 'ccCase-' + r.id + 'H' }, [name(r), r.kind === 'training' ? h('span', { class: 'cc-tag', text: 'Training' }) : null]), h('p', { class: 'cc-note', text: about(r, now) }), r.procedure ? h('p', { class: 'cc-case-proc', text: r.procedure }) : null]),
        h('div', { class: 'cc-case-time' }, [h('span', { class: 'cc-live is-calm' }, [h('i', { 'aria-hidden': 'true' }), 'In recovery']), h('b', { 'data-since': String(rc.start), text: span(now - rc.start) }), h('span', { class: 'cc-note', text: 'anesthesia ' + span((r.end || rc.start) - (r.start || rc.start)) })])
      ]),
      h('ul', { class: 'cc-chips', 'aria-label': 'Recovery milestones' }, Object.keys(A.RMARKS).map(function (k) {
        var m = marks[k]; return h('li', { class: m && m.at ? 'is-done' : 'is-todo' }, [A.RMARKS[k], m && m.at ? h('small', { text: clockTime(m.at) }) : null]);
      })),
      h('p', { class: 'cc-note', text: chk ? 'Checked ' + clockTime(chk.at) + ': ' + ['temp', 'hr', 'rr', 'spo2'].filter(function (k) { return typeof chk[k] === 'number'; }).map(function (k) { return A.VITALS[k].short + ' ' + chk[k] + ' ' + A.VITALS[k].unit; }).concat(chk.mentation && A.MENTATION[chk.mentation] ? [A.MENTATION[chk.mentation].toLowerCase()] : []).join(', ') + '.' : 'No recovery check yet.' }),
      h('footer', { class: 'cc-case-foot' }, [h('p', { class: 'cc-note', text: team(r, r.end || now).join(' · ') }), h('div', { class: 'cc-case-acts' }, [h('button', { type: 'button', class: 'cc-btn cc-watch', 'data-watch': r.id, onclick: function (e) { watch(r.id, e.currentTarget); } }, [eye(), 'Watch live']),
        h('button', { type: 'button', class: 'cc-btn is-quiet', 'data-rewind': r.id, 'aria-label': 'Rewind ' + name(r), onclick: function (e) { watch(r.id, e.currentTarget, { rewind: true }); } }, [rwIco(), 'Rewind']),
        h('a', { class: 'cc-btn is-quiet', href: '/anesia/#r=' + encodeURIComponent(r.id), target: '_blank', rel: 'noopener', text: 'Open in Anesia' })])])
    ]);
  }
  function row(r, text) {
    var h = K.h;
    return h('li', {}, [h('span', {}, [h('b', { text: name(r) }), r.kind === 'training' ? h('span', { class: 'cc-tag', text: 'Training' }) : null, h('small', { text: [r.procedure, text].filter(Boolean).join(' · ') })]),
      h('a', { class: 'cc-btn is-quiet', href: '/anesia/#r=' + encodeURIComponent(r.id), target: '_blank', rel: 'noopener', 'aria-label': 'Open ' + name(r) + ' in Anesia', text: 'Open' })]);
  }
  /* ── cc6: the live mirror ── */
  var mir = null;
  function svg(d, w) { var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'cc-ico'); s.setAttribute('aria-hidden', 'true');
    d.forEach(function (x) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', x); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', w || 2); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.appendChild(p); });
    return s; }
  function tick() { return svg(['M5 12.5l4.2 4.2L19 7'], 2.4); }
  function ring() { return svg(['M12 7.5v5.5', 'M12 16.6v.1', 'M12 3.2a8.8 8.8 0 1 1 0 17.6 8.8 8.8 0 0 1 0-17.6z'], 2); }
  function rwIco() { return svg(['M3.8 12a8.2 8.2 0 1 0 2.4-5.8', 'M3.8 3.8v4.6h4.6', 'M12 8v4.4l3 1.8'], 2); }
  function playIco() { return svg(['M8 5.5v13l10.5-6.5z'], 2); }
  function pauseIco() { return svg(['M9 5.5v13', 'M15 5.5v13'], 2.6); }
  function eye() { return svg(['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z', 'M12 9.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6z']); }
  function bell() { return svg(['M6.2 16.8V11a5.8 5.8 0 0 1 11.6 0v5.8l1.6 1.7H4.6z', 'M10 20.4a2.1 2.1 0 0 0 4 0']); }
  function cross() { return svg(['M6 6l12 12', 'M18 6L6 18'], 2.2); }
  function themeOf() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
  function findRec(id) { return (st.recs || []).filter(function (x) { return x.id === id; })[0] || st.gone[id] || st.signed[id] || null; }
  /* cc8 · Rewind: the span a record can be scrubbed over, from when it was set up to when it was signed (or now) */
  function spanOf(r, now) {
    var a = Math.min.apply(null, [r.created_at, r.start].filter(function (x) { return typeof x === 'number'; }).concat([now]));
    var live = r.status === 'active' || A.inRecovery(r);
    var b = live ? now : Math.max.apply(null, [r.signed && r.signed.at, r.recovery && r.recovery.end, r.end, r.start, a].filter(function (x) { return typeof x === 'number'; }));
    return [Math.floor(a / MIN) * MIN, Math.max(b, a + MIN), live];
  }
  function watch(id, from, opt) {
    var r = findRec(id); if (!r || !K || (K.wall && K.wall())) return;      /* not on the wall */
    shut(true);
    var h = K.h, back = from || null;
    var frame = h('iframe', { id: 'ccMirrorFrame', src: '/anesia/?embed=1&watch=1&theme=' + themeOf() + '#r=' + encodeURIComponent(id), title: 'Anesia: ' + name(r) + ', view only' });
    var live = h('p', { class: 'cc-live is-pill', id: 'ccMirrorLive' }, [h('i', { 'aria-hidden': 'true' }), 'Live', h('small', { text: 'view only' })]);
    var x = h('button', { type: 'button', class: 'cc-btn cc-mirror-x', id: 'ccMirrorClose', 'aria-label': 'Close', title: 'Close (Esc)', onclick: function () { shut(); } }, [cross()]);
    var open = h('a', { class: 'cc-btn is-quiet cc-mirror-open', id: 'ccMirrorAnesia', href: '/anesia/#r=' + encodeURIComponent(id), target: '_blank', rel: 'noopener', text: 'Open in Anesia' });
    /* a window over the Command Center, which stays in view behind it, blurred; on a phone, a sheet from the top edge */
    /* cc8 · the rewind bar under the record: Live or Rewind, play, the scrubber, the speed */
    var sp = spanOf(r, Date.now()), RW = { on: !sp[2] || !!(opt && opt.rewind), at: sp[0], play: 0, speed: 60 };
    var post = function (at) { try { frame.contentWindow.postMessage({ anesia: 'rewind', at: at }, location.origin && location.origin !== 'null' ? location.origin : '*'); } catch (e) {} };
    var segLive = h('button', { type: 'button', class: 'cc-rw-seg', id: 'ccRwLive', 'aria-pressed': 'false', onclick: function () { setMode(false); } }, [sp[2] ? 'Live' : 'Final']);
    var segRw = h('button', { type: 'button', class: 'cc-rw-seg', id: 'ccRwOn', 'aria-pressed': 'false', onclick: function () { setMode(true); } }, ['Rewind']);
    var playB = h('button', { type: 'button', class: 'cc-btn cc-rw-play', id: 'ccRwPlay', 'aria-label': 'Play', onclick: function () { toggle(); } }, [playIco()]);
    var slider = h('input', { type: 'range', class: 'cc-rw-range', id: 'ccRwRange', min: String(sp[0]), max: String(sp[1]), step: '1000', value: String(sp[0]), 'aria-label': 'Moment in the case',
      oninput: function (e) { stopPlay(); seek(+e.target.value); },
      onkeydown: function (e) {      /* a minute a key, ten with Page Up and Down: the slider's own step is a second, for smooth play */
        var d = { ArrowRight: MIN, ArrowUp: MIN, ArrowLeft: -MIN, ArrowDown: -MIN, PageUp: 10 * MIN, PageDown: -10 * MIN }[e.key];
        if (d === undefined && e.key !== 'Home' && e.key !== 'End') return;
        e.preventDefault(); stopPlay(); seek(e.key === 'Home' ? sp[0] : e.key === 'End' ? sp[1] : Math.round((RW.at + d) / MIN) * MIN); } });
    var stamp = h('output', { class: 'cc-rw-at', id: 'ccRwAt', for: 'ccRwRange' });
    var SPEEDS = [[60, '1 min a sec', '1 minute a second'], [300, '5 min a sec', '5 minutes a second'], [900, '15 min a sec', '15 minutes a second']];
    var speed = h('button', { type: 'button', class: 'cc-btn is-quiet cc-rw-speed', id: 'ccRwSpeed', 'aria-label': 'Speed, 1 minute a second', title: 'Playback speed',
      onclick: function () { var k = (SPEEDS.map(function (o) { return o[0]; }).indexOf(RW.speed) + 1) % SPEEDS.length; RW.speed = SPEEDS[k][0]; speed.textContent = SPEEDS[k][1]; speed.setAttribute('aria-label', 'Speed, ' + SPEEDS[k][2]); } }, ['1 min a sec']);
    var bar = h('div', { class: 'cc-rw', id: 'ccRw', role: 'group', 'aria-label': 'Rewind' }, [h('div', { class: 'cc-rw-mode' }, [segLive, segRw]), playB, stamp, slider, speed]);
    function label(t) { var into = r.start && t >= r.start ? ' · ' + span(t - r.start) + ' in' : r.start ? ' · before induction' : ''; return clockTime(t) + into; }
    function seek(t) {
      RW.at = Math.max(sp[0], Math.min(sp[1], t)); slider.value = String(RW.at); stamp.textContent = label(RW.at);
      slider.setAttribute('aria-valuetext', label(RW.at)); post(RW.at); live.lastChild.textContent = clockTime(RW.at);
    }
    function stopPlay() { if (RW.play) { clearInterval(RW.play); RW.play = 0; } playB.setAttribute('aria-label', 'Play'); playB.replaceChildren(playIco()); }
    function toggle() {
      if (RW.play) { stopPlay(); return; }
      if (RW.at >= sp[1]) seek(sp[0]);
      playB.setAttribute('aria-label', 'Pause'); playB.replaceChildren(pauseIco());
      RW.play = setInterval(function () { if (RW.at >= sp[1]) { stopPlay(); return; } seek(RW.at + RW.speed * 250); }, 250);      /* the scrubber moves a quarter-second at a time */
    }
    function setMode(on) {
      RW.on = on; stopPlay(); segLive.setAttribute('aria-pressed', String(!on)); segRw.setAttribute('aria-pressed', String(on));
      bar.classList.toggle('is-on', on); [playB, slider, speed].forEach(function (n) { n.disabled = !on; });
      live.classList.toggle('is-rewind', on); live.classList.toggle('is-calm', !on && !sp[2]); live.childNodes[1].textContent = on ? 'Rewind' : sp[2] ? 'Live' : 'Final'; live.lastChild.textContent = on ? clockTime(RW.at) : 'view only';
      if (on) seek(RW.at); else { stamp.textContent = ''; post(null); }
      if (K && bar.isConnected) K.say(on ? 'Rewind. Use the slider to move through the case.' : sp[2] ? 'Live.' : 'Final record.');
    }
    var win = h('div', { class: 'cc-mirror-win', id: 'ccMirrorWin', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ccMirrorH', 'aria-describedby': 'ccMirrorSub' }, [
      h('header', { class: 'cc-mirror-bar' }, [
        live,
        h('div', { class: 'cc-mirror-who' }, [h('h2', { id: 'ccMirrorH' }, [name(r), r.kind === 'training' ? h('span', { class: 'cc-tag', text: 'Training' }) : null]),
          h('p', { class: 'cc-note', id: 'ccMirrorSub', text: 'What the team sees in Anesia, as they chart it. Nothing can be changed here.' })]),
        open, x
      ]),
      h('div', { class: 'cc-mirror-body' }, [frame]),
      bar
    ]);
    var root = h('div', { class: 'cc-mirror', id: 'ccMirror', 'data-rec': id, onclick: function (e) { if (e.target === root) shut(); } }, [win]);   /* a press beside the window closes it */
    function onMsg(e) {
      if (e.origin !== location.origin || !frame.contentWindow || e.source !== frame.contentWindow || !e.data) return;
      var m = e.data.anesia;
      if (m === 'watch-close') shut();
      else if (m === 'watch-awake') { if (K.awake) K.awake(); }
      else if (m === 'watch-tab') (e.data.back ? x : (bar.querySelector('button:not([disabled])') || open)).focus();
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); shut(); return; }
      if (e.key !== 'Tab') return;      /* focus stays in the window: Open in Anesia, Close, the record, then the rewind bar */
      var list = [open, x, frame].concat([].filter.call(bar.querySelectorAll('button, input'), function (n) { return !n.disabled; })), i = list.indexOf(document.activeElement);
      e.preventDefault(); list[(i + (e.shiftKey ? list.length - 1 : 1)) % list.length].focus();
    }
    var mo = null; try { mo = new MutationObserver(function () {      /* the appearance switch reaches the record too, without saving anything there */
      try { frame.contentDocument.body.classList.toggle('dark', themeOf() === 'dark'); } catch (e) {} });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) {}
    mir = { root: root, frame: frame, back: back, id: id, onMsg: onMsg, onKey: onKey, mo: mo, stopPlay: stopPlay, rw: RW, seek: seek, setMode: setMode };
    frame.addEventListener('load', function () { if (RW.on) post(RW.at); });      /* a rewind chosen before the record loaded */
    setMode(RW.on);
    addEventListener('message', onMsg); root.addEventListener('keydown', onKey);
    document.body.appendChild(root); document.documentElement.classList.add('cc-mirror-on');
    mir.under = ['ccBar', 'ccTabs', 'ccMain', 'ccFoot'].map(function (i) { return document.getElementById(i); }).filter(Boolean);
    mir.under.forEach(function (el) { el.inert = true; });   /* behind the window: seen, not reached */
    x.focus();
  }
  function shut(quiet) {
    if (!mir) return; var m = mir; mir = null; m.stopPlay();
    removeEventListener('message', m.onMsg); if (m.mo) m.mo.disconnect();
    (m.under || []).forEach(function (el) { el.inert = false; }); m.root.remove(); document.documentElement.classList.remove('cc-mirror-on');      /* the frame unloads, and its listener stops */
    if (quiet) return;
    var b = m.back && m.back.isConnected ? m.back : document.querySelector('[data-watch="' + m.id + '"]') || document.getElementById('ccMain');
    try { b.focus({ preventScroll: true }); } catch (e) {}
  }
  /* the minutes move without a redraw: how long each case has run, and how long since its last vitals */
  function clock(now) {
    if (st.recs && now - st.evalAt >= 5000 && judge(now)) redraw();      /* his alerts and the attention list, every five seconds, on any tab; the minutes below move meanwhile */
    if (window.ccFloor) window.ccFloor.tick();
    var root = document.getElementById('ccPulse'); if (!root) return;
    var rwAt = window.ccFloor && window.ccFloor.at ? window.ccFloor.at() : 0; if (rwAt) now = rwAt;      /* cc16: while the day is rewound, the minutes are counted to that moment */
    [].forEach.call(root.querySelectorAll('[data-since]'), function (e) { var t = span(now - +e.getAttribute('data-since')); if (e.textContent !== t) e.textContent = t; });
    [].forEach.call(root.querySelectorAll('[data-ago]'), function (e) {
      var at = +e.getAttribute('data-ago'); if (!at) return;
      var t = 'Last vitals ' + agoText(now - at); if (e.textContent !== t) e.textContent = t;
      e.classList.toggle('is-late', now - at > LATE * MIN);
    });
    ['ccPulseToday', 'ccFloorOR'].forEach(function (id) {      /* the day's clocks (the Today board, and cc13's OR board): now moves, and so do the live ends */
      var tl = document.getElementById(id); if (!tl) return;
      var from = +tl.getAttribute('data-from'), to = +tl.getAttribute('data-to'), pc = function (t) { return Math.max(0, Math.min(100, (t - from) / (to - from) * 100)); };
      [].forEach.call(tl.querySelectorAll('.cc-tb-now, .cc-tb-nowlbl'), function (e) { e.style.left = pc(now).toFixed(2) + '%'; });
      [].forEach.call(tl.querySelectorAll('[data-live]'), function (e) { e.style.width = Math.max(0.5, pc(now) - pc(+e.getAttribute('data-a'))).toFixed(2) + '%'; });
    });
  }
  /* cc13: what the floor's drawing borrows from Pulse, so a patient is named, timed and initialled the same way everywhere */
  function floorKit() {
    return { tile: tile, span: span, clockTime: clockTime, tickIcon: tick, who: function (n) { n = String(n || '').trim(); return !n ? 'Unnamed patient' : hush() ? initials(n) : n; },
      note: function (t, warn) { return K.h('p', { class: 'cc-ins-note' + (warn ? ' is-warn' : ''), text: t }); } };
  }

  function view(kit) {
    K = kit; if (!st.fail) start(kit);      /* after a refusal it waits for Try again */
    var h = K.h, now = Date.now(), all = st.recs || [];
    var active = all.filter(function (r) { return r.status === 'active'; }).sort(function (a, b) { return (a.start || 0) - (b.start || 0); });
    var recov = all.filter(function (r) { return A && A.inRecovery(r); }).sort(function (a, b) { return a.recovery.start - b.recovery.start; });
    var planned = all.filter(function (r) { return r.status === 'planned' && sameDay(r.updated_at || r.created_at, now); });
    var done = all.filter(function (r) { return r.status === 'ended' && !A.inRecovery(r) && r.end && sameDay(r.end, now); }).sort(function (a, b) { return b.end - a.end; });
    Object.keys(st.flash).forEach(function (k) { if (now - st.flash[k] > 3000) delete st.flash[k]; });
    var on = (st.rules || []).filter(function (x) { return x.on !== false; }).length;
    var head = [h('header', { class: 'cc-head' }, [
      h('div', {}, [h('h1', { text: 'Pulse' }), h('p', { class: 'cc-sub', id: 'ccPulseSub', text: K.hospName() + ' · the hospital, as it happens' })]),
      h('div', { class: 'cc-pulse-tools' }, [
        st.recs && !st.fail ? h('p', { class: 'cc-live is-pill', id: 'ccPulseLive' }, [h('i', { 'aria-hidden': 'true' }), 'Live', h('small', { text: 'updated ' + st.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' }) })]) : null,
        st.recs && !st.fail && window.ccFloor && window.ccFloor.rewind && !(K.wall && K.wall()) ? h('button', { type: 'button', class: 'cc-btn cc-rules-btn cc-dayrw-btn', id: 'ccPulseDayRw', 'aria-pressed': window.ccFloor.at() ? 'true' : 'false',
          onclick: function () { window.ccFloor.rewind(!window.ccFloor.at()); } }, [rwIco(), window.ccFloor.at() ? 'Back to live' : 'Rewind the day']) : null,
        A && st.recs ? h('button', { type: 'button', class: 'cc-btn cc-rules-btn' + (st.alerts.length ? ' is-alert' : ''), id: 'ccPulseRules', 'aria-haspopup': 'dialog', onclick: function (e) { openEditor(e.currentTarget); } }, [bell(),
          st.rules === null ? 'Your alerts' : !on ? 'Set your alerts' : st.alerts.length ? st.alerts.length + (st.alerts.length > 1 ? ' alerts' : ' alert') + ' met' : on + ' alert' + (on > 1 ? 's' : '') + ' on, all quiet']) : null
      ])
    ])];
    function page(kids) { return [h('div', { class: 'cc-ins cc-pulse', id: 'ccPulse' }, head.concat(kids))]; }
    if (!A) return page([h('div', { class: 'cc-banner', id: 'ccPulseFail', role: 'alert' }, [h('div', { text: 'Anesia’s engine didn’t load, so its records can’t be read here. Reload the page.' })])]);
    if (st.fail) return page([h('div', { class: 'cc-banner', id: 'ccPulseFail', role: 'alert' }, [h('div', { text: st.fail }),
      h('button', { type: 'button', class: 'cc-btn', id: 'ccPulseRetry', onclick: function () { st.fail = ''; st.recs = null; start(K); K.draw(); }, text: 'Try again' })])]);
    if (!st.recs) return page([h('div', { class: 'cc-card cc-empty', id: 'ccPulseLoading', role: 'status', text: 'Connecting to Anesia…' })]);

    var longest = active.length ? span(now - (active[0].start || now)) : '';
    var wall = K.wall ? K.wall() : null;
    if (wall && wall.part === 'today') {      /* cc8 · the wall's second turn: the day on one clock, and nothing else */
      head[0].firstChild.replaceChildren(h('h1', { text: 'Today' }), h('p', { class: 'cc-sub', text: K.hospName() + ' · every case on one clock' }));
      return page([board(all, now)]);
    }
    var FL = window.ccFloor, FK = FL ? floorKit() : null;
    if (wall) return page([      /* the first: what is happening now */
      attnList(),
      FL ? FL.tiles(FK, now) : null,
      h('div', { class: 'cc-ins-tiles is-four', id: 'ccPulseTiles' }, [
        tile('ccPulseNow', 'Under anesthesia now', String(active.length), active.length ? 'Longest running ' + longest : 'No one right now', true),
        tile('ccPulseRecov', 'In recovery', String(recov.length), recov.length ? 'Since anesthesia ended' : 'No one right now'),
        tile('ccPulsePlan', 'Planned today', String(planned.length), planned.length ? 'Set up in Anesia, not started' : 'Nothing set up'),
        tile('ccPulseDone', 'Finished today', String(done.length), done.length ? 'Ended, waiting to be signed' : 'None waiting to be signed')
      ]),
      active.length ? h('div', { class: 'cc-ins-row ' + (active.length > 1 ? 'is-2' : 'is-1'), id: 'ccPulseCases' }, active.map(function (r) { return caseCard(r, now); }))
        : h('div', { class: 'cc-card cc-empty', id: 'ccPulseNone', text: 'No one is under anesthesia right now.' })
    ]);      /* recovery is on the Today turn */
    if (FL && FL.at()) return page([FL.tiles(FK, now)].concat(FL.body(FK, now)));      /* cc16: the day rewound; what needs attention and anesthesia stay live, off the page */
    return page([
      attnList(),
      FL ? FL.tiles(FK, now) : null
    ].concat(FL ? FL.body(FK, now) : [], [
      FL ? h('h2', { class: 'cc-pulse-h', id: 'ccPulseAnesH', text: 'Anesthesia' }) : null,
      h('div', { class: 'cc-ins-tiles is-four', id: 'ccPulseTiles' }, [
        tile('ccPulseNow', 'Under anesthesia now', String(active.length), active.length ? 'Longest running ' + longest : 'No one right now', true),
        tile('ccPulseRecov', 'In recovery', String(recov.length), recov.length ? 'Since anesthesia ended' : 'No one right now'),
        tile('ccPulsePlan', 'Planned today', String(planned.length), planned.length ? 'Set up in Anesia, not started' : 'Nothing set up'),
        tile('ccPulseDone', 'Finished today', String(done.length), done.length ? 'Ended, waiting to be signed' : 'None waiting to be signed')
      ]),
      board(all, now),
      active.length ? h('div', { class: 'cc-ins-row ' + (active.length > 1 ? 'is-2' : 'is-1'), id: 'ccPulseCases' }, active.map(function (r) { return caseCard(r, now); }))
        : h('div', { class: 'cc-card cc-empty', id: 'ccPulseNone', text: 'No one is under anesthesia right now. A case appears here the moment it starts in Anesia.' }),
      recov.length ? h('h2', { class: 'cc-pulse-h', text: 'In recovery' }) : null,
      recov.length ? h('div', { class: 'cc-ins-row ' + (recov.length > 1 ? 'is-2' : 'is-1'), id: 'ccPulseRecovery' }, recov.map(function (r) { return recoveryCard(r, now); })) : null,
      planned.length || done.length ? h('div', { class: 'cc-ins-row is-2' }, [
        planned.length ? h('section', { class: 'cc-card cc-pad', id: 'ccPulsePlanned', 'aria-labelledby': 'ccPulsePlannedH' }, [h('h3', { id: 'ccPulsePlannedH', text: 'Planned today' }),
          h('ul', { class: 'cc-pulse-list' }, planned.map(function (r) { return row(r, 'set up ' + clockTime(r.created_at)); }))]) : null,
        done.length ? h('section', { class: 'cc-card cc-pad', id: 'ccPulseFinished', 'aria-labelledby': 'ccPulseFinishedH' }, [h('h3', { id: 'ccPulseFinishedH', text: 'Finished today' }),
          h('ul', { class: 'cc-pulse-list' }, done.map(function (r) { return row(r, 'ended ' + clockTime(r.end) + ', ' + span(r.end - (r.start || r.end)) + ', not signed'); }))]) : null
      ]) : null,
      h('p', { class: 'cc-note', id: 'ccPulseNote', text: 'The anesthesia figures are Anesia’s own records, shown as each entry is saved. Nothing here judges a reading; a card only says when vitals haven’t been written down for ' + LATE + ' minutes. Training records are marked. The waiting room, the stages and code status in the building are Flow’s; the wards and their code status are Treatment Sheets’; the OR board is Pravix OR’s; who is on is the published schedule.' })
    ]));
  }

  window.ccViews = window.ccViews || {};
  window.ccViews.pulse = { label: 'Pulse', view: view, open: start, reset: stop, lock: function () { shut(true); closeEditor(true); if (window.ccFloor && window.ccFloor.rewind) window.ccFloor.rewind(false); } };
  window.ccPulse = { state: function () { return { on: !!st.off, fail: st.fail, n: st.recs ? st.recs.length : null, watching: mir ? mir.id : null, rewind: mir && mir.rw.on ? mir.rw.at : null }; }, tick: clock, watch: function (id) { watch(id, null); }, shut: shut,
    alerts: function () { return st.alerts.map(function (a) { return a.key; }); }, rules: function () { return st.rules; } };
})();
