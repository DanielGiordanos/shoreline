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
   not that someone is watching) and nothing in it can be pressed or typed; see the first block of anesia/app.js. */
(function () {
  'use strict';
  var A = window.Anesia, K = null, NS = 'http://www.w3.org/2000/svg', MIN = 60000, LATE = 10;      /* LATE: minutes without vitals before the line says so */
  var st = blank();
  function blank() { return { recs: null, off: null, tick: 0, fail: '', at: null, was: {}, flash: {} }; }
  function stop() { shut(true); if (st.off) { try { st.off(); } catch (e) {} } clearInterval(st.tick); st = blank(); badge(0); }

  function start(kit) {
    K = kit; if (st.off || !A) return;
    st.off = K.db.collection('anesia_records').where('tenant_id', '==', K.hospital.id).where('status', 'in', ['planned', 'active', 'ended']).onSnapshot(got, lost);
    clearInterval(st.tick); st.tick = setInterval(function () { clock(Date.now()); }, 1000);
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
      if (r.status === 'active' && (!w || w.status !== 'active')) K.toast('Anesthesia started: ' + name(r) + '.');
      else if (r.status === 'ended' && w && w.status === 'active') K.toast('Anesthesia ended: ' + name(r) + '.');
      if (w && next[r.id].v && w.v !== next[r.id].v) st.flash[r.id] = now;      /* a reading just arrived: its card shows it */
    });
    st.was = next; st.recs = list; st.at = new Date(); st.fail = '';
    badge(list.filter(function (r) { return r.status === 'active'; }).length); redraw();
  }
  function redraw() { if (K && K.view() === 'pulse') K.draw(); }      /* another section isn't redrawn for a reading */
  function badge(n) { var b = document.getElementById('ccPulseCount'); if (!b) return; b.textContent = n ? String(n) : ''; b.hidden = !n; if (n) b.setAttribute('aria-label', n + ' under anesthesia'); }

  /* ── reading a record ── */
  function live(list) { return (list || []).filter(function (x) { return x && !x.void; }); }
  function lastOf(list) { var a = live(list).sort(function (x, y) { return x.at - y.at; }); return a[a.length - 1] || null; }
  function name(r) { return String((r.patient && r.patient.name) || '').trim() || 'Unnamed patient'; }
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
  /* Dec 9: the lead tile carries today's cases on one clock: anesthesia, then recovery, with now marked */
  var TODAY_ROWS = 5;
  function today(all, now) {
    var h = K.h, list = all.filter(function (r) { return r.start && r.status !== 'planned' && (sameDay(r.start, now) || (r.status === 'active') || (A.inRecovery(r))); })
      .sort(function (a, b) { return a.start - b.start; });
    if (!list.length) return null;
    var HR = 60 * MIN, from = Math.floor(Math.min(list[0].start, now - 3 * HR) / HR) * HR, to = Math.ceil((now + 20 * MIN) / HR) * HR, w = to - from;
    function pc(t) { return Math.max(0, Math.min(100, (t - from) / w * 100)); }
    function seg(cls, a, b, live) { return h('i', { class: 'cc-tl-seg ' + cls, style: 'left:' + pc(a).toFixed(2) + '%;width:' + Math.max(0.6, pc(b) - pc(a)).toFixed(2) + '%', 'data-a': String(a), 'data-live': live ? '1' : null }); }
    var shown = list.slice(-TODAY_ROWS), more = list.length - shown.length, said = [];
    var rows = shown.map(function (r) {
      var rc = r.recovery, end = r.end || now, segs = [seg(r.status === 'active' ? 'is-an' : 'is-was', r.start, end, r.status === 'active')];
      var sayOne = name(r) + ': anesthesia ' + clockTime(r.start) + (r.status === 'active' ? ', still under' : ' to ' + clockTime(r.end));
      if (rc && rc.start) { var live = !rc.end; segs.push(seg(live ? 'is-rec' : 'is-was', rc.start, rc.end || now, live)); sayOne += live ? ', in recovery since ' + clockTime(rc.start) : ', recovered by ' + clockTime(rc.end); }
      said.push(sayOne);
      return h('li', { class: 'cc-tl-row' }, [h('span', { class: 'cc-tl-name', text: name(r) }), h('span', { class: 'cc-tl-track' }, segs)]);
    });
    var ticks = [], step = (w / HR) > 8 ? 2 : 1;
    for (var t = from; t <= to; t += step * HR) if (Math.abs(pc(t) - pc(now)) > 7) ticks.push(h('span', { style: 'left:' + pc(t).toFixed(2) + '%', text: new Date(t).toLocaleTimeString('en-US', { hour: 'numeric' }) }));
    return h('div', { class: 'cc-tl', id: 'ccPulseToday', 'data-from': String(from), 'data-to': String(to), role: 'img', 'aria-label': 'Today: ' + said.join('; ') + (more ? '; and ' + more + ' earlier' : '') + '.' }, [
      h('ul', { class: 'cc-tl-rows', 'aria-hidden': 'true' }, rows),
      h('div', { class: 'cc-tl-axis', 'aria-hidden': 'true' }, [h('span', { class: 'cc-tl-name' }), h('span', { class: 'cc-tl-ticks' }, ticks.concat([h('b', { class: 'cc-tl-now', style: 'left:' + pc(now).toFixed(2) + '%', text: 'Now' })]))]),
      h('p', { class: 'cc-tl-key', 'aria-hidden': 'true' }, [h('span', {}, [h('i', { class: 'is-an' }), 'Anesthesia']), h('span', {}, [h('i', { class: 'is-rec' }), 'Recovery']), h('span', {}, [h('i', { class: 'is-was' }), 'Finished']),
        more ? h('span', { text: '+' + more + ' earlier today' }) : null])
    ]);
  }
  function caseCard(r, now) {
    var h = K.h, v = lastOf(r.vitals), from = r.start || now, ev = lastOf((r.events || []).filter(function (e) { return e.kind !== 'note'; })), who = team(r, now), run = running(r, now);
    var abx = A.abxStatus(r, now).filter(function (a) { return a.minsLeft !== null; }), fresh = st.flash[r.id] && now - st.flash[r.id] < 2600;
    return h('article', { class: 'cc-card cc-case' + (fresh ? ' is-new' : ''), id: 'ccCase-' + r.id, 'aria-labelledby': 'ccCase-' + r.id + 'H' }, [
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
          h('a', { class: 'cc-btn is-quiet', href: '/anesia/#r=' + encodeURIComponent(r.id), target: '_blank', rel: 'noopener', text: 'Open in Anesia' })])
      ])
    ]);
  }
  function agoText(ms) { var m = Math.floor(ms / MIN); return m < 1 ? 'just now' : m + ' min ago'; }
  function recoveryCard(r, now) {
    var h = K.h, rc = r.recovery, chk = lastOf(rc.checks), marks = rc.marks || {};
    return h('article', { class: 'cc-card cc-case is-recovery', id: 'ccCase-' + r.id, 'aria-labelledby': 'ccCase-' + r.id + 'H' }, [
      h('header', { class: 'cc-case-head' }, [
        h('div', { class: 'cc-case-who' }, [h('h3', { id: 'ccCase-' + r.id + 'H' }, [name(r), r.kind === 'training' ? h('span', { class: 'cc-tag', text: 'Training' }) : null]), h('p', { class: 'cc-note', text: about(r, now) }), r.procedure ? h('p', { class: 'cc-case-proc', text: r.procedure }) : null]),
        h('div', { class: 'cc-case-time' }, [h('span', { class: 'cc-live is-calm' }, [h('i', { 'aria-hidden': 'true' }), 'In recovery']), h('b', { 'data-since': String(rc.start), text: span(now - rc.start) }), h('span', { class: 'cc-note', text: 'anesthesia ' + span((r.end || rc.start) - (r.start || rc.start)) })])
      ]),
      h('ul', { class: 'cc-chips', 'aria-label': 'Recovery milestones' }, Object.keys(A.RMARKS).map(function (k) {
        var m = marks[k]; return h('li', { class: m && m.at ? 'is-done' : 'is-todo' }, [A.RMARKS[k], m && m.at ? h('small', { text: clockTime(m.at) }) : null]);
      })),
      h('p', { class: 'cc-note', text: chk ? 'Checked ' + clockTime(chk.at) + ': ' + ['temp', 'hr', 'rr', 'spo2'].filter(function (k) { return typeof chk[k] === 'number'; }).map(function (k) { return A.VITALS[k].short + ' ' + chk[k] + ' ' + A.VITALS[k].unit; }).concat(chk.mentation && A.MENTATION[chk.mentation] ? [A.MENTATION[chk.mentation].toLowerCase()] : []).join(', ') + '.' : 'No recovery check yet.' }),
      h('footer', { class: 'cc-case-foot' }, [h('p', { class: 'cc-note', text: team(r, r.end || now).join(' · ') }), h('div', { class: 'cc-case-acts' }, [h('button', { type: 'button', class: 'cc-btn cc-watch', 'data-watch': r.id, onclick: function (e) { watch(r.id, e.currentTarget); } }, [eye(), 'Watch live']),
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
  function eye() { return svg(['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z', 'M12 9.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6z']); }
  function cross() { return svg(['M6 6l12 12', 'M18 6L6 18'], 2.2); }
  function themeOf() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
  function watch(id, from) {
    var r = (st.recs || []).filter(function (x) { return x.id === id; })[0]; if (!r || !K) return;
    shut(true);
    var h = K.h, back = from || null;
    var frame = h('iframe', { id: 'ccMirrorFrame', src: '/anesia/?embed=1&watch=1&theme=' + themeOf() + '#r=' + encodeURIComponent(id), title: 'Anesia: ' + name(r) + ', view only' });
    var x = h('button', { type: 'button', class: 'cc-btn cc-mirror-x', id: 'ccMirrorClose', 'aria-label': 'Close', title: 'Close (Esc)', onclick: function () { shut(); } }, [cross()]);
    var open = h('a', { class: 'cc-btn is-quiet cc-mirror-open', id: 'ccMirrorAnesia', href: '/anesia/#r=' + encodeURIComponent(id), target: '_blank', rel: 'noopener', text: 'Open in Anesia' });
    /* a window over the Command Center, which stays in view behind it, blurred; on a phone, a sheet from the top edge */
    var win = h('div', { class: 'cc-mirror-win', id: 'ccMirrorWin', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ccMirrorH', 'aria-describedby': 'ccMirrorSub' }, [
      h('header', { class: 'cc-mirror-bar' }, [
        h('p', { class: 'cc-live is-pill', id: 'ccMirrorLive' }, [h('i', { 'aria-hidden': 'true' }), 'Live', h('small', { text: 'view only' })]),
        h('div', { class: 'cc-mirror-who' }, [h('h2', { id: 'ccMirrorH' }, [name(r), r.kind === 'training' ? h('span', { class: 'cc-tag', text: 'Training' }) : null]),
          h('p', { class: 'cc-note', id: 'ccMirrorSub', text: 'What the team sees in Anesia, as they chart it. Nothing can be changed here.' })]),
        open, x
      ]),
      h('div', { class: 'cc-mirror-body' }, [frame])
    ]);
    var root = h('div', { class: 'cc-mirror', id: 'ccMirror', 'data-rec': id, onclick: function (e) { if (e.target === root) shut(); } }, [win]);   /* a press beside the window closes it */
    function onMsg(e) {
      if (e.origin !== location.origin || !frame.contentWindow || e.source !== frame.contentWindow || !e.data) return;
      var m = e.data.anesia;
      if (m === 'watch-close') shut();
      else if (m === 'watch-awake') { if (K.awake) K.awake(); }
      else if (m === 'watch-tab') (e.data.back ? x : open).focus();
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); shut(); return; }
      if (e.key !== 'Tab') return;      /* focus stays in the sheet: Open in Anesia, Close, the record */
      var list = [open, x, frame], i = list.indexOf(document.activeElement);
      e.preventDefault(); list[(i + (e.shiftKey ? list.length - 1 : 1)) % list.length].focus();
    }
    var mo = null; try { mo = new MutationObserver(function () {      /* the appearance switch reaches the record too, without saving anything there */
      try { frame.contentDocument.body.classList.toggle('dark', themeOf() === 'dark'); } catch (e) {} });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) {}
    mir = { root: root, frame: frame, back: back, id: id, onMsg: onMsg, onKey: onKey, mo: mo };
    addEventListener('message', onMsg); root.addEventListener('keydown', onKey);
    document.body.appendChild(root); document.documentElement.classList.add('cc-mirror-on');
    mir.under = ['ccBar', 'ccTabs', 'ccMain', 'ccFoot'].map(function (i) { return document.getElementById(i); }).filter(Boolean);
    mir.under.forEach(function (el) { el.inert = true; });   /* behind the window: seen, not reached */
    x.focus();
  }
  function shut(quiet) {
    if (!mir) return; var m = mir; mir = null;
    removeEventListener('message', m.onMsg); if (m.mo) m.mo.disconnect();
    (m.under || []).forEach(function (el) { el.inert = false; }); m.root.remove(); document.documentElement.classList.remove('cc-mirror-on');      /* the frame unloads, and its listener stops */
    if (quiet) return;
    var b = m.back && m.back.isConnected ? m.back : document.querySelector('[data-watch="' + m.id + '"]') || document.getElementById('ccMain');
    try { b.focus({ preventScroll: true }); } catch (e) {}
  }
  /* the minutes move without a redraw: how long each case has run, and how long since its last vitals */
  function clock(now) {
    var root = document.getElementById('ccPulse'); if (!root) return;
    [].forEach.call(root.querySelectorAll('[data-since]'), function (e) { var t = span(now - +e.getAttribute('data-since')); if (e.textContent !== t) e.textContent = t; });
    [].forEach.call(root.querySelectorAll('[data-ago]'), function (e) {
      var at = +e.getAttribute('data-ago'); if (!at) return;
      var t = 'Last vitals ' + agoText(now - at); if (e.textContent !== t) e.textContent = t;
      e.classList.toggle('is-late', now - at > LATE * MIN);
    });
    var tl = document.getElementById('ccPulseToday'); if (!tl) return;      /* the day's clock: now moves, and so do the live ends */
    var from = +tl.getAttribute('data-from'), to = +tl.getAttribute('data-to'), pc = function (t) { return Math.max(0, Math.min(100, (t - from) / (to - from) * 100)); };
    var nw = tl.querySelector('.cc-tl-now'); if (nw) nw.style.left = pc(now).toFixed(2) + '%';
    [].forEach.call(tl.querySelectorAll('[data-live]'), function (e) { e.style.width = Math.max(0.6, pc(now) - pc(+e.getAttribute('data-a'))).toFixed(2) + '%'; });
  }

  function view(kit) {
    K = kit; if (!st.fail) start(kit);      /* after a refusal it waits for Try again */
    var h = K.h, now = Date.now(), all = st.recs || [];
    var active = all.filter(function (r) { return r.status === 'active'; }).sort(function (a, b) { return (a.start || 0) - (b.start || 0); });
    var recov = all.filter(function (r) { return A && A.inRecovery(r); }).sort(function (a, b) { return a.recovery.start - b.recovery.start; });
    var planned = all.filter(function (r) { return r.status === 'planned' && sameDay(r.updated_at || r.created_at, now); });
    var done = all.filter(function (r) { return r.status === 'ended' && !A.inRecovery(r) && r.end && sameDay(r.end, now); }).sort(function (a, b) { return b.end - a.end; });
    Object.keys(st.flash).forEach(function (k) { if (now - st.flash[k] > 3000) delete st.flash[k]; });
    var head = [h('header', { class: 'cc-head' }, [
      h('div', {}, [h('h1', { text: 'Pulse' }), h('p', { class: 'cc-sub', id: 'ccPulseSub', text: K.hospName() + ' · anesthesia, as it happens' })]),
      st.recs && !st.fail ? h('p', { class: 'cc-live is-pill', id: 'ccPulseLive' }, [h('i', { 'aria-hidden': 'true' }), 'Live', h('small', { text: 'updated ' + st.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' }) })]) : null
    ])];
    function page(kids) { return [h('div', { class: 'cc-ins cc-pulse', id: 'ccPulse' }, head.concat(kids))]; }
    if (!A) return page([h('div', { class: 'cc-banner', id: 'ccPulseFail', role: 'alert' }, [h('div', { text: 'Anesia’s engine didn’t load, so its records can’t be read here. Reload the page.' })])]);
    if (st.fail) return page([h('div', { class: 'cc-banner', id: 'ccPulseFail', role: 'alert' }, [h('div', { text: st.fail }),
      h('button', { type: 'button', class: 'cc-btn', id: 'ccPulseRetry', onclick: function () { st.fail = ''; st.recs = null; start(K); K.draw(); }, text: 'Try again' })])]);
    if (!st.recs) return page([h('div', { class: 'cc-card cc-empty', id: 'ccPulseLoading', role: 'status', text: 'Connecting to Anesia…' })]);

    var longest = active.length ? span(now - (active[0].start || now)) : '';
    return page([
      h('div', { class: 'cc-ins-tiles is-four', id: 'ccPulseTiles' }, [
        tile('ccPulseNow', 'Under anesthesia now', String(active.length), active.length ? 'Longest running ' + longest : 'No one right now', true, today(all, now)),
        tile('ccPulseRecov', 'In recovery', String(recov.length), recov.length ? 'Since anesthesia ended' : 'No one right now'),
        tile('ccPulsePlan', 'Planned today', String(planned.length), planned.length ? 'Set up in Anesia, not started' : 'Nothing set up'),
        tile('ccPulseDone', 'Finished today', String(done.length), done.length ? 'Ended, waiting to be signed' : 'None waiting to be signed')
      ]),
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
      h('p', { class: 'cc-note', id: 'ccPulseNote', text: 'These are Anesia’s own records, shown as each entry is saved. Nothing here judges a reading; a card only says when vitals haven’t been written down for ' + LATE + ' minutes. Training records are marked.' })
    ]);
  }

  window.ccViews = window.ccViews || {};
  window.ccViews.pulse = { label: 'Pulse', view: view, open: start, reset: stop, lock: function () { shut(true); } };
  window.ccPulse = { state: function () { return { on: !!st.off, fail: st.fail, n: st.recs ? st.recs.length : null, watching: mir ? mir.id : null }; }, tick: clock, watch: function (id) { watch(id, null); }, shut: shut };
})();
