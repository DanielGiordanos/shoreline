/* Pravix Command Center · Now, the arithmetic (cc9, Dec 9 2026).
   Daniel: "Live revenue. Charges add up on open treatment sheets as the codes are entered: 'today so far', not only after a
   sheet closes." and "Forecast. Insights already has a heatmap of arrivals by hour. Compare that with tonight's schedule:
   'Tonight usually runs 30% busier than staffed.'"
   Records in, figures out; nothing here touches the page or the database (command/now.js does both).

   Today so far   charge_live/{sheet}: Treatment Sheets prices today's lines of a sheet exactly as its Charges tab does and
                  keeps the figures there whenever the sheet is open on a screen. Summed over today's documents.
   Tonight        5 PM to 7 AM. For each hour, the pets that usually arrive: the average of the same hour on the same
                  weekday over the last eight weeks (visits in Flow, by arrival time). Against it, the doctors on the
                  published schedule (dsched_pub) at the middle of the hour. A usual night is every night of the same eight
                  weeks: its arrivals over its doctor-hours, pets per doctor-hour. Tonight's pets per doctor-hour against that
                  is the headline. Doctors only: technicians aren't on a schedule in Pravix. */
(function (root) {
  'use strict';
  var HOUR = 3600000, WEEKS = 8, CRUNCH = 1.25;
  function num(x) { var n = typeof x === 'number' ? x : parseFloat(x); return isFinite(n) ? n : 0; }
  function cents(n) { return Math.round(n * 100) / 100; }
  function toDate(x) { if (!x) return null; if (typeof x.toDate === 'function') return x.toDate(); var d = new Date(x); return isNaN(d) ? null : d; }
  function pad(n) { return ('0' + n).slice(-2); }
  function dayKey(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }      /* as Treatment Sheets names a day */
  function monthKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }                  /* as the schedule names a month */
  function words(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  /* ── today so far: today's documents, one a sheet ── */
  function today(docs, dk) {
    var o = { total: 0, entered: 0, sheets: 0, open: 0, closed: 0, lines: 0, unpriced: 0, latest: null, oldest: null };
    (docs || []).forEach(function (d) {
      if (!d || d.dk !== dk) return;
      o.sheets++; o[d.status === 'closed' ? 'closed' : 'open']++;
      o.total += num(d.today); o.entered += Math.min(num(d.entered), num(d.today));
      o.lines += num(d.lines); o.unpriced += num(d.unpriced);
      var at = toDate(d.at); if (!at) return;
      if (!o.latest || at > o.latest) o.latest = at;
      if (d.status !== 'closed' && (!o.oldest || at < o.oldest)) o.oldest = at;      /* how stale the least recent open sheet is */
    });
    o.total = cents(o.total); o.entered = cents(o.entered); o.left = cents(Math.max(0, o.total - o.entered));
    return o;
  }

  /* ── the schedule: when a shift runs, on this device's clock ── */
  var START = { day: '7:00 AM', swing: '12:00 PM', night: '7:00 PM' };      /* a shift published without its times */
  function clock(s) {
    var m = /^(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]\.?$/.exec(words(s)); if (!m) return null;
    var h = +m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0), mi = +(m[2] || 0);
    return h < 24 && mi < 60 ? [h, mi] : null;
  }
  function span(s) {
    if (!s || typeof s !== 'object' || s.open || !words(s.name)) return null;          /* an open shift has no doctor */
    var d = String(s.date || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
    var y = +d.slice(0, 4), mo = +d.slice(5, 7) - 1, da = +d.slice(8, 10), a = clock(s.start) || clock(START[s.type]); if (!a) return null;
    var from = new Date(y, mo, da, a[0], a[1]).getTime(), b = clock(s.end), to;
    if (b) { to = new Date(y, mo, da, b[0], b[1]).getTime(); if (to <= from) to = new Date(y, mo, da + 1, b[0], b[1]).getTime(); }
    else if (num(s.hours) > 0) to = from + num(s.hours) * HOUR;
    else return null;
    return { from: from, to: to, who: words(s.name).toLowerCase(), name: words(s.name), type: s.type || '' };
  }
  function spans(shifts) { return (shifts || []).map(span).filter(Boolean); }
  /* the doctors on duty at a moment (one doctor on two overlapping shifts counts once) */
  function onDuty(S, t) { var o = {}; S.forEach(function (x) { if (t >= x.from && t < x.to) o[x.who] = x.name; }); return o; }
  function count(o) { return Object.keys(o).length; }

  /* ── the night: 5 PM to 7 AM. Before 7 AM it is the night that began yesterday ── */
  function night(now) {
    var d = new Date(now), y = d.getFullYear(), m = d.getMonth(), da = d.getDate() - (d.getHours() < 7 ? 1 : 0);
    var hours = []; for (var h = 0; h < 14; h++) hours.push(new Date(y, m, da, 17 + h).getTime());      /* 5 PM … 6 AM, each the start of an hour */
    return { from: hours[0], to: new Date(y, m, da + 1, 7).getTime(), hours: hours, weekday: new Date(y, m, da).getDay() };
  }
  /* the months a forecast reads: the eight weeks before tonight, and tonight's own */
  function months(now) {
    var n = night(now), out = {}, d = since(now);
    for (; d.getTime() <= n.to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) out[monthKey(d)] = 1;
    out[monthKey(new Date(n.to))] = 1;
    return Object.keys(out).sort();
  }
  function since(now) { var f = new Date(night(now).from); return new Date(f.getFullYear(), f.getMonth(), f.getDate() - WEEKS * 7, 16); }     /* how far back the visits are read: on the wall clock, so a change of clocks doesn't move it */

  /* visits: Flow's records (arrival_time); shifts: the published schedule of months(now); have: the months that were published */
  function forecast(visits, shifts, now, have) {
    var n = night(now), S = spans(shifts), t = [], earliest = since(now).getTime() + HOUR;
    (visits || []).forEach(function (v) { var a = toDate(v && v.arrival_time); if (a) t.push(a.getTime()); });
    t.sort(function (a, b) { return a - b; });
    function between(a, b) {      /* arrivals in [a, b) */
      var lo = 0, hi = t.length; while (lo < hi) { var mid = (lo + hi) >> 1; if (t[mid] < a) lo = mid + 1; else hi = mid; }
      var i = lo; while (i < t.length && t[i] < b) i++; return i - lo;
    }
    var seenWeeks = 0;
    var rows = n.hours.map(function (h0) {
      var sum = 0, weeks = 0;
      for (var k = 1; k <= WEEKS; k++) {
        var a = new Date(h0); a = new Date(a.getFullYear(), a.getMonth(), a.getDate() - 7 * k, a.getHours()).getTime();      /* the same hour, k weeks ago, on the wall clock */
        if (a < earliest) continue;
        sum += between(a, a + HOUR); weeks++;
      }
      seenWeeks = Math.max(seenWeeks, weeks);
      var docs = onDuty(S, h0 + HOUR / 2);
      return { at: h0, usual: weeks ? sum / weeks : 0, doctors: count(docs), names: Object.keys(docs).map(function (k) { return docs[k]; }) };
    });
    var usual = rows.reduce(function (a, r) { return a + r.usual; }, 0), dh = rows.reduce(function (a, r) { return a + r.doctors; }, 0);

    /* a usual night: every one of the last eight weeks' nights whose schedule is published */
    var bp = 0, bh = 0, nights = 0;
    for (var k = 1; k <= WEEKS * 7; k++) {
      var f = new Date(n.from); f = new Date(f.getFullYear(), f.getMonth(), f.getDate() - k, 17).getTime();
      if (f < earliest) continue;
      var mk = monthKey(new Date(f)); if (have && have.indexOf(mk) < 0) continue;
      var hrs = 0, pets = 0;
      for (var hh = 0; hh < 14; hh++) {
        var s0 = new Date(f); s0 = new Date(s0.getFullYear(), s0.getMonth(), s0.getDate(), 17 + hh).getTime();
        hrs += count(onDuty(S, s0 + HOUR / 2)); pets += between(s0, s0 + HOUR);
      }
      if (!hrs) continue;
      bp += pets; bh += hrs; nights++;
    }
    var base = bh ? bp / bh : null, load = dh ? usual / dh : null;
    rows.forEach(function (r) {
      r.perDoc = r.doctors ? r.usual / r.doctors : null;
      r.crunch = !!(base && r.usual > 0 && (r.doctors ? r.perDoc > base * CRUNCH : r.usual >= 0.25));
      r.none = !r.doctors && r.usual >= 0.25;
    });
    var all = {}; rows.forEach(function (r) { r.names.forEach(function (x) { all[x.toLowerCase()] = x; }); });
    return {
      from: n.from, to: n.to, weekday: n.weekday, rows: rows, weeks: seenWeeks,
      usual: Math.round(usual * 10) / 10, doctorHours: dh, doctors: Object.keys(all).map(function (k) { return all[k]; }),
      published: !have || have.indexOf(monthKey(new Date(n.from))) > -1,
      base: base, nights: nights, load: load,
      pct: base && load != null ? Math.round((load / base - 1) * 100) : null,
      crunch: rows.filter(function (r) { return r.crunch; }).map(function (r) { return r.at; })
    };
  }
  /* the hours a run of crunch hours covers, in words: "7 PM to 10 PM" */
  function runs(at) {
    var out = [], i = 0;
    while (i < at.length) { var j = i; while (j + 1 < at.length && at[j + 1] - at[j] === HOUR) j++; out.push([at[i], at[j] + HOUR]); i = j + 1; }
    return out;
  }
  function hourName(t) { var h = new Date(t).getHours(); return (h % 12 || 12) + (h < 12 ? ' AM' : ' PM'); }
  /* the headline, in Daniel's words */
  function headline(F) {
    if (F.pct == null) return '';
    if (F.pct >= 10) return 'Tonight usually runs ' + F.pct + '% busier than staffed.';
    if (F.pct <= -10) return 'Tonight is staffed ' + Math.abs(F.pct) + '% above its usual load.';
    return 'Tonight’s staffing matches its usual load.';
  }

  /* ── cc10 · compliance: the three checks Anesia records, per week (Daniel, Dec 9: "The share of cases with the patient
     confirmed, the time-out done, and the record signed on time, tracked over weeks").
     A case: an anesthesia record that isn't training, whose anesthesia has ended. Its week is the Monday-to-Sunday week it started.
     - Patient confirmed: confirmed before the incision (before anesthesia ended when no incision was charted).
     - Time-out done: the latest time-out has all eight items and was done by the same moment.
     - Signed on time: signed within 24 hours of the end of recovery (of anesthesia when there was no recovery). A record not
       signed whose 24 hours haven't passed is waiting: it isn't counted for this check yet. ── */
  var DAY = 86400000, SIGN_MS = 24 * HOUR, CHECKS = [['confirm', 'Patient confirmed'], ['timeout', 'Time-out done'], ['signed', 'Signed on time']];
  function monday(t) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7).getTime(); }
  function caseChecks(r, now) {
    if (!r || r.kind === 'training' || typeof r.start !== 'number' || typeof r.end !== 'number') return null;
    var inc = (r.events || []).filter(function (e) { return e && !e.void && e.kind === 'incision' && typeof e.at === 'number'; }).sort(function (a, b) { return a.at - b.at; })[0];
    var by = inc ? inc.at : r.end, c = r.confirmed && typeof r.confirmed.at === 'number' ? r.confirmed.at : null;
    var to = (r.timeouts || []).filter(function (x) { return x && !x.void && typeof x.at === 'number' && x.at <= by; }).sort(function (a, b) { return b.at - a.at; })[0];
    var items = to && Array.isArray(to.items) ? to.items : [], list = root.Anesia && root.Anesia.TIMEOUT ? root.Anesia.TIMEOUT.map(function (i) { return i[0]; })      /* Anesia's own eight items */
      : ['identity', 'procedure', 'code', 'allergies', 'abx', 'machine', 'emergency', 'plan'];
    var full = !!to && list.every(function (k) { return items.indexOf(k) > -1; });
    var done = r.recovery && typeof r.recovery.end === 'number' ? r.recovery.end : r.end, sa = r.signed && typeof r.signed.at === 'number' ? r.signed.at : null;
    var signed = sa != null ? sa - done <= SIGN_MS : now - done > SIGN_MS ? false : null;      /* null: still within its 24 hours */
    return { confirm: c != null && c <= by, timeout: !!full, signed: signed, week: monday(r.start), start: r.start };
  }
  function compliance(recs, now, weeks) {
    weeks = weeks || 12;
    var w0 = monday(now), W = [];
    for (var i = weeks - 1; i >= 0; i--) { var a = new Date(w0); W.push({ from: new Date(a.getFullYear(), a.getMonth(), a.getDate() - 7 * i).getTime(), cases: 0, confirm: 0, timeout: 0, signed: 0, signedOf: 0, all: 0, allOf: 0 }); }
    var first = W[0].from, by = {}; W.forEach(function (w) { by[w.from] = w; });
    var seen = {};
    (recs || []).forEach(function (r) {
      if (!r || seen[r.id]) return; seen[r.id] = 1;
      var c = caseChecks(r, now); if (!c || c.start < first) return;
      var w = by[c.week]; if (!w) return;
      w.cases++; if (c.confirm) w.confirm++; if (c.timeout) w.timeout++;
      if (c.signed !== null) { w.signedOf++; if (c.signed) w.signed++; w.allOf++; if (c.confirm && c.timeout && c.signed) w.all++; }
    });
    function pct(n, d) { return d ? Math.round(n / d * 100) : null; }
    function sum(list) { var o = { cases: 0, confirm: 0, timeout: 0, signed: 0, signedOf: 0, all: 0, allOf: 0 }; list.forEach(function (w) { Object.keys(o).forEach(function (k) { o[k] += w[k]; }); }); return o; }
    function rates(o) { return { cases: o.cases, confirm: pct(o.confirm, o.cases), timeout: pct(o.timeout, o.cases), signed: pct(o.signed, o.signedOf), all: pct(o.all, o.allOf), waiting: o.cases - o.signedOf }; }
    W.forEach(function (w) { var r = rates(w); w.p = r; });
    var last = rates(sum(W.slice(-4))), before = rates(sum(W.slice(-8, -4)));
    return { weeks: W, last: last, before: before, total: W.reduce(function (a, w) { return a + w.cases; }, 0) };
  }

  root.ccNowCore = { HOUR: HOUR, WEEKS: WEEKS, CRUNCH: CRUNCH, today: today, clock: clock, span: span, spans: spans, onDuty: onDuty, night: night, months: months,
    since: since, forecast: forecast, runs: runs, hourName: hourName, headline: headline, dayKey: dayKey, monthKey: monthKey,
    CHECKS: CHECKS, monday: monday, caseChecks: caseChecks, compliance: compliance };
})(typeof window !== 'undefined' ? window : globalThis);
