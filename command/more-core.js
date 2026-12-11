/* Pravix Command Center · More for Insights, the arithmetic (cc15, Dec 10 2026).
   Daniel: "Length of stay and census. Average days in hospital by service, how full the hospital is each day, and patients past the
   usual stay for their service." · "Staffing ahead. Open shifts over the next 14 days, relief cost already on the books, and nights
   where expected load is above what's staffed. Tonight's forecast, extended two weeks out." · "Doctor scorecards, turned on by you.
   Cases, charges per case, missed charges, discounts, safety checks and records signed on time, each next to the hospital average."
   · "Notes on charts. Mark the date of a price change or a new hire on the charts."
   Records in, figures out; nothing here reads the database or draws (command/more.js does both).

   - Stays       Treatment Sheets' inpatient sheets (off the outpatient board). A stay runs from the sheet's admission to its
                 closing. The usual stay of a service is the length three of four of its stays were within (the 75th percentile)
                 over the period, when it has at least four; a patient is past it once their stay so far is longer.
   - Census      for each day of the period, the inpatient sheets that were open at any time that day.
   - Ahead       the next 14 nights, 5 PM to 7 AM, each worked out as Tonight is (command/now-core.js): the pets that usually
                 arrive each hour on that weekday over the last eight past weeks, against the doctors on the published schedule;
                 a usual night is the last eight weeks' nights. Open shifts and relief shifts are the schedule's own, priced with
                 the schedule's own arithmetic (command/insights-core.js).
   - Scorecards  per doctor on the case (the treatment sheet's doctor): closed sheets with a charge check, their charges, the
                 lines left off the invoice, what was given away; and for anesthesia records on their sheets, the three safety
                 checks (command/now-core.js). Each beside the hospital's own figure. */
(function (root) {
  'use strict';
  var I = root.ccInsightsCore, M = root.ccMoneyCore, N = root.ccNowCore;
  var DAY = 86400000, HOUR = 3600000, MIN_STAYS = 4, MIN_CASES = 5, DAYS_AHEAD = 14, OVER = 10;      /* OVER: per cent above a usual night, as Tonight's headline */
  function isMap(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function words(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function num(x) { var n = typeof x === 'number' ? x : parseFloat(x); return isFinite(n) ? n : 0; }
  function cents(n) { return Math.round(n * 100) / 100; }
  function r1(n) { return Math.round(n * 10) / 10; }
  function keyOf(s) { return words(s).toLowerCase().replace(/^dr\.?\s+/, ''); }
  function pad(n) { return ('0' + n).slice(-2); }
  function iso(d) { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function monthKey(d) { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function quantile(a, q) {      /* of a sorted list, between its two nearest values */
    if (!a.length) return null; var p = (a.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
    return a[lo] + (a[hi] - a[lo]) * (p - lo);
  }
  function inpatient(s) { return !!s && s.board !== 'OP'; }
  function startOf(s) { return I.toDate(s.admitted_at) || I.toDate(s.created_at); }

  /* ── 1 · length of stay and census ── */
  function stays(sheets, per, now) {
    now = now || Date.now();
    var by = {}, all = [], open = [], seen = {}, list = [];
    (sheets || []).forEach(function (s) {
      if (!s || seen[s._id] || !inpatient(s)) return; seen[s._id] = 1;
      var a = startOf(s); if (!a) return;
      var p = isMap(s.patient) ? s.patient : {}, svc = M.service(p), z = s.status === 'closed' ? I.toDate(s.closed_at) : null;
      if (s.status === 'closed' && !z) return;
      list.push({ a: a.getTime(), z: z ? z.getTime() : null });
      if (z && z >= per.start && z < per.end) {
        var d = Math.max(0, (z - a) / DAY), g = by[svc.toLowerCase()] || (by[svc.toLowerCase()] = { name: svc, stays: [] });
        g.stays.push(d); all.push(d);
      } else if (s.status === 'active') open.push({ id: s._id, service: svc, doctor: words(p.doctor), ward: words(p.location) || 'Treatment Area', days: Math.max(0, (now - a) / DAY), since: a.getTime() });
    });
    all.sort(function (x, y) { return x - y; });
    var hospUsual = all.length >= MIN_STAYS ? quantile(all, 0.75) : null;
    var services = Object.keys(by).map(function (k) {
      var st = by[k].stays.sort(function (x, y) { return x - y; }), sum = st.reduce(function (t, x) { return t + x; }, 0);
      return { key: k, name: by[k].name, n: st.length, avg: r1(sum / st.length), median: r1(quantile(st, 0.5)), usual: st.length >= MIN_STAYS ? r1(quantile(st, 0.75)) : null, longest: r1(st[st.length - 1]) };
    }).sort(function (a, b) { return b.n - a.n || (a.name < b.name ? -1 : 1); });
    var usualOf = {}; services.forEach(function (s) { usualOf[s.key] = s.usual; });
    var past = open.map(function (o) {
      var own = usualOf[o.service.toLowerCase()], u = own != null ? own : hospUsual;
      return u != null && o.days > u ? { id: o.id, service: o.service, doctor: o.doctor, ward: o.ward, days: r1(o.days), usual: r1(u), own: own != null, since: o.since } : null;
    }).filter(Boolean).sort(function (a, b) { return (b.days - b.usual) - (a.days - a.usual); });
    /* the census: who was in on each day of the period */
    var census = per.days.map(function (d) {
      var d0 = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)).getTime(), d1 = d0 + DAY, n = 0;
      if (d0 > now) return { day: d, n: null };
      list.forEach(function (x) { if (x.a < d1 && (x.z == null || x.z >= d0)) n++; });
      return { day: d, n: n };
    }).filter(function (c) { return c.n != null; });
    var peak = census.reduce(function (a, c) { return !a || c.n > a.n ? c : a; }, null), tot = census.reduce(function (t, c) { return t + c.n; }, 0);
    return { n: all.length, avg: all.length ? r1(all.reduce(function (t, x) { return t + x; }, 0) / all.length) : null, median: all.length ? r1(quantile(all, 0.5)) : null, usual: hospUsual != null ? r1(hospUsual) : null,
      services: services, inNow: open.length, past: past, census: census, peak: peak, mean: census.length ? r1(tot / census.length) : null, today: census.length ? census[census.length - 1].n : null };
  }

  /* ── 2 · staffing ahead: the next 14 nights, the open shifts, the relief already scheduled ── */
  function ahead(visits, shifts, fins, now, have, days) {
    days = days || DAYS_AHEAD; fins = isMap(fins) ? fins : {};
    var S = N.spans(shifts), t = [];
    (visits || []).forEach(function (v) { var a = I.toDate(v && v.arrival_time); if (a) t.push(a.getTime()); });
    t.sort(function (a, b) { return a - b; });
    function between(a, b) { var lo = 0, hi = t.length; while (lo < hi) { var mid = (lo + hi) >> 1; if (t[mid] < a) lo = mid + 1; else hi = mid; } var i = lo; while (i < t.length && t[i] < b) i++; return i - lo; }
    var n0 = N.night(now), earliest = t.length ? t[0] : Infinity, base0 = new Date(n0.from);
    function at(day, hour) { return new Date(base0.getFullYear(), base0.getMonth(), base0.getDate() + day, 17 + hour).getTime(); }
    /* a usual night: every night of the last eight weeks whose schedule is published, its arrivals over its doctor-hours */
    var bp = 0, bh = 0;
    for (var k = 1; k <= 56; k++) {
      if (at(-k, 0) < earliest) continue; if (have && have.indexOf(monthKey(at(-k, 0))) < 0) continue;
      var hrs = 0, pets = 0; for (var hh = 0; hh < 14; hh++) { var s0 = at(-k, hh); hrs += Object.keys(N.onDuty(S, s0 + HOUR / 2)).length; pets += between(s0, s0 + HOUR); }
      if (hrs) { bp += pets; bh += hrs; }
    }
    var base = bh ? bp / bh : null, nights = [];
    for (var d = 0; d < days; d++) {
      var usual = 0, dh = 0, weeksSeen = 0, names = {};
      for (var h = 0; h < 14; h++) {
        var h0 = at(d, h), sum = 0, wk = 0;
        for (var j = 1; wk < 8 && j <= 12; j++) {      /* the last eight of this weekday's hour that have already passed */
          var a = new Date(h0); a = new Date(a.getFullYear(), a.getMonth(), a.getDate() - 7 * j, a.getHours()).getTime();
          if (a + HOUR > now) continue; if (a < earliest) break;
          sum += between(a, a + HOUR); wk++;
        }
        weeksSeen = Math.max(weeksSeen, wk); usual += wk ? sum / wk : 0;
        var on = N.onDuty(S, h0 + HOUR / 2); dh += Object.keys(on).length; Object.keys(on).forEach(function (kk) { names[kk] = on[kk]; });
      }
      var from = at(d, 0), pub = !have || (have.indexOf(monthKey(from)) > -1 && have.indexOf(monthKey(at(d, 13))) > -1);
      var load = dh ? usual / dh : null, pct = pub && base && load != null ? Math.round((load / base - 1) * 100) : null;
      nights.push({ from: from, to: at(d, 14), weekday: new Date(from).getDay(), usual: r1(usual), weeks: weeksSeen, doctorHours: dh, doctors: Object.keys(names).map(function (kk) { return names[kk]; }).sort(), published: pub, pct: pct,
        flag: !pub ? 'unpublished' : !dh && usual >= 0.5 ? 'none' : pct != null && pct >= OVER ? 'over' : '' });
    }
    /* open shifts and relief shifts on the days from today through the last of these nights */
    var d0 = new Date(now), first = iso(d0), last = iso(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + days - 1)), open = [], relief = { shifts: 0, hours: 0, total: 0, unpriced: 0, doctors: {} };
    (shifts || []).forEach(function (s) {
      if (!isMap(s) || !(s.date >= first && s.date <= last)) return;
      if (s.open || !words(s.name)) { var sp = root.ccFloorCore ? root.ccFloorCore.shiftSpan(s) : null; if (!sp || sp.to > now) open.push({ date: s.date, from: sp ? sp.from : null, to: sp ? sp.to : null, type: words(s.type), label: words(s.label), hours: num(s.hours) }); return; }
      if (!s.relief) return;
      var fin = fins[String(s.date).slice(0, 4)];
      relief.shifts++; relief.hours += num(s.hours);
      if (!isMap(fin)) { relief.unpriced++; return; }
      var cost = I.rateFor(fin, s) * num(s.hours) + I.bonusFor(fin, s); relief.total += cost;
      var k2 = keyOf(s.name), r = relief.doctors[k2] || (relief.doctors[k2] = { name: /^dr\.?\s/i.test(words(s.name)) ? words(s.name) : 'Dr. ' + words(s.name), n: 0, hours: 0, cost: 0 });
      r.n++; r.hours += num(s.hours); r.cost = cents(r.cost + cost);
    });
    open.sort(function (a, b) { return (a.from || 0) - (b.from || 0) || (a.date < b.date ? -1 : 1); });
    relief.total = cents(relief.total);
    var unpub = {}; nights.forEach(function (n) { if (!n.published) unpub[monthKey(n.from)] = 1; });
    return { days: days, first: first, last: last, base: base, nights: nights, over: nights.filter(function (n) { return n.flag === 'over' || n.flag === 'none'; }), open: open, relief: relief, unpublished: Object.keys(unpub).sort(),
      weeks: nights.reduce(function (a, n) { return Math.max(a, n.weeks); }, 0) };
  }
  /* the months whose published schedule the next nights touch */
  function aheadMonths(now, days) {
    var o = {}, d = new Date(now); for (var k = -1; k <= (days || DAYS_AHEAD); k++) o[monthKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + k))] = 1;
    return Object.keys(o).sort();
  }

  /* ── 3 · doctor scorecards ── */
  function scorecards(sheets, recs, per, now) {
    now = now || Date.now();
    var win = { start: per.start, end: per.end, weeks: [] }, L = M.leaks(sheets, win), G = M.giveaways(sheets, win), by = {}, byId = {};
    function row(k, name) { return by[k] || (by[k] = { key: k, name: name, cases: 0, charged: 0, left: 0, gave: 0, an: 0, confirm: 0, timeout: 0, signed: 0, signedOf: 0, all: 0 }); }
    var H = row('*', 'Hospital');
    (sheets || []).forEach(function (s) {
      if (!s) return; var p = isMap(s.patient) ? s.patient : {}, dr = M.doctor ? M.doctor(p) : words(p.doctor); byId[s._id] = { k: keyOf(dr) || '~', name: dr };
      if (s.status !== 'closed' || !isMap(s.charge_check)) return;
      var z = I.toDate(s.closed_at); if (!z || z < per.start || z >= per.end) return;
      var k = keyOf(dr) || '~', c = s.charge_check, open = (Array.isArray(c.open) ? c.open : []).reduce(function (t, l) { return t + num(l && l.amt); }, 0);
      [H, row(k, dr || 'Not recorded')].forEach(function (r) { r.cases++; r.charged += num(c.total); r.left += open; });
    });
    Object.keys(G.doctors).forEach(function (k) { if (by[k]) by[k].gave = num(G.doctors[k].amt); });
    H.gave = num(G.discount);
    var seen = {};
    (recs || []).forEach(function (r) {
      if (!r || seen[r.id]) return; seen[r.id] = 1;
      var c = N.caseChecks(r, now); if (!c || c.start < per.start.getTime() || c.start >= per.end.getTime()) return;
      var who = r.sheet_id != null && byId[r.sheet_id] ? byId[r.sheet_id] : { k: '~', name: '' };
      [H, row(who.k, who.name || 'Not recorded')].forEach(function (x) {
        x.an++; if (c.confirm) x.confirm++; if (c.timeout) x.timeout++;
        if (c.signed !== null) { x.signedOf++; if (c.signed) x.signed++; }
        if (c.confirm && c.timeout) x.all++;
      });
    });
    var named = {}; Object.keys(by).forEach(function (k) { if (k !== '*' && k !== '~') named[k] = by[k]; });
    if (I.doctorNames) I.doctorNames(named);
    function pc(a, b) { return b > 0 ? Math.round(a / b * 100) : null; }
    function fig(r) {
      return { key: r.key, name: r.name, cases: r.cases, charged: cents(r.charged), perCase: r.cases ? cents(r.charged / r.cases) : null, left: cents(r.left), leftPct: pc(r.left, r.charged + r.left), gave: cents(r.gave), gavePct: pc(r.gave, r.charged + r.gave),
        an: r.an, checks: pc(r.all, r.an), signed: pc(r.signed, r.signedOf), signedOf: r.signedOf, few: r.cases < MIN_CASES };
    }
    var rows = Object.keys(by).filter(function (k) { return k !== '*'; }).map(function (k) { return fig(by[k]); }).filter(function (r) { return r.cases || r.an; })
      .sort(function (a, b) { return (a.key === '~') - (b.key === '~') || b.cases - a.cases || (a.name < b.name ? -1 : 1); });
    rows.forEach(function (r) { if (r.key === '~') { r.name = r.cases ? 'No doctor on the sheet' : 'Not linked to a doctor’s sheet'; r.few = false; } });
    return { hospital: fig(H), doctors: rows, min: MIN_CASES };
  }

  /* ── 4 · notes on charts: the notes of a stretch of days, oldest first ── */
  function noteOk(n) { return isMap(n) && typeof n.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(String(n.date)) && typeof n.text === 'string' && !!words(n.text) && n.text.length <= 80; }
  function notesIn(notes, from, to) {      /* from, to: yyyy-mm-dd, both counted */
    return (notes || []).filter(function (n) { return noteOk(n) && n.date >= from && n.date <= to; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function dayName(d, year) { var x = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); return x.toLocaleDateString('en-US', year && x.getFullYear() !== new Date().getFullYear() ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' }); }      /* the year only when it isn't this one */

  root.ccMoreCore = { MIN_STAYS: MIN_STAYS, MIN_CASES: MIN_CASES, DAYS_AHEAD: DAYS_AHEAD, OVER: OVER, stays: stays, ahead: ahead, aheadMonths: aheadMonths, scorecards: scorecards,
    noteOk: noteOk, notesIn: notesIn, dayName: dayName, iso: iso, monthKey: monthKey, quantile: quantile };
})(typeof window !== 'undefined' ? window : globalThis);
