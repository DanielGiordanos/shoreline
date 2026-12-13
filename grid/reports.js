/* Grid · Weekly reports (Oct 2026; HIG Accessibility in PVX-N600; Branding, Color, Dark Mode in PVX-N601; Icons, Layout, Materials in PVX-N602; Motion, Privacy, SF Symbols in PVX-N603; Typography, Writing, Charting data in PVX-N604; Collaboration and sharing, Drag and drop, Entering data in PVX-N605; Feedback, File management, Going full screen in PVX-N606; Launching, Loading, Managing accounts in PVX-N607)
   The Monday job (GitHub Actions) saves each week's leadership report in grid_reports/{monday}: the figures, the visits
   behind each number (pet name + visit ID only), the workbook and the PDF packets. This file is Grid's side of it:
     · the Reports panel: every week, its status, Open in Grid / Excel / PDF, and "Mark reviewed" (nothing is emailed
       until a week is reviewed; the job sends each director their copy within about 15 minutes after that);
     · who gets it (grid_config/recipients) and what was promised at the huddle (grid_config/commitments);
     · the links inside the workbook and the emails:  #report/<week>[/<service>]   #visits/<week>/<slug>   #trend/<slug>
   Only Grid's accounts can read any of it (Firestore rules). Owner names, phones and messages are never in it. */
(function () {
  'use strict';
  const SERVICES = ['ER', 'ICU', 'Surgery'];
  const SVC_NAME = { ER: 'Emergency & Critical Care', ICU: 'Intensive care unit', Surgery: 'Surgery' };
  const STATUS = { ready: ['Ready for review', 'amber'], reviewed: ['Reviewed · sending soon', 'green'], sending: ['Sending…', 'green'], sent: ['Sent', 'blue'] };
  const TITLES = {
    'patients': 'Every visit this week', 'patients-seen': 'Every visit this week', 'door-to-doctor': 'Longest waits for a doctor',
    'er-visit-length': 'Longest ER visits (went home)', 'admitted': 'Admitted', 'p2-decision': 'P2: doctor → decision, longest first',
    'busy-window': 'The busiest four hours', 'surgeries': 'Surgeries', 'late-starts': 'Surgeries that started 30+ min late',
    'icu-occupancy': 'In the ICU this week', 'triage-p1': 'P1 critical', 'triage-p2': 'P2 urgent', 'triage-p3': 'P3 stable'
  };
  const ALIAS = {   // the workbook's link names → the lists the job saves
    'patients-seen': 'patients', 'arrivals': 'patients', 'arrivals-by-day': 'patients', 'arrivals-by-hour': 'busy-window', 'tri': 'patients',
    'waits-by-day': 'door-to-doctor', 'first-case-on-time': 'surgeries', 'room-turnover': 'surgeries', 'days-with-surgery': 'surgeries',
    'started-30-min-late': 'late-starts', 'recovery-to-rounds': 'surgeries', 'the-patient-s-visit-step-by-step': 'patients', 'all-patients': 'patients',
    'p1-critical': 'triage-p1', 'p2-urgent': 'triage-p2', 'p3-stable': 'triage-p3', 'left-before-seen': null, 'report': 'patients'
  };
  const TREND = {   // Last 8 weeks rows
    'patients': ['Patients seen', v => v.toLocaleString()], 'door-to-doctor': ['Door to doctor', v => v + ' min'],
    'er-visit-length': ['ER visit length', hm], 'left-before-seen': ['Left before seen', String], 'admitted': ['Admitted', String],
    'surgeries': ['Surgeries', String], 'icu-occupancy': ['ICU occupancy, 7 AM', v => Math.round(v * 100) + '%'], 'p2-decision': ['P2 doctor → decision', v => v + ' min']
  };
  const H8 = ['patients', 'door-to-doctor', 'er-visit-length', 'left-before-seen', 'admitted', 'surgeries', 'icu-occupancy', 'p2-decision'];
  function hm(m) { if (m == null) return '—'; m = Math.round(m); return m >= 60 ? Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm' : m + ' min'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function nameOf(u) { if (u.displayName) return u.displayName; return (u.email || '').split('@')[0].split(/[._]/).map(w => w ? w[0].toUpperCase() + w.slice(1) : '').join(' '); }
  function when(iso) { try { const d = new Date(iso); return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + ' · ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } catch (e) { return iso || ''; } }

  let DB = null, USER = null, WEEKS = [], CUR = null, RUN = 0;
  const $ = id => document.getElementById(id);

  /* ───────── data ───────── */
  async function loadWeeks() {
    const q = await DB.collection('grid_reports').orderBy('week_id', 'desc').limit(12).get();
    WEEKS = []; q.forEach(d => WEEKS.push(Object.assign({ _id: d.id }, d.data())));
    return WEEKS;
  }
  async function week(id) { const w = WEEKS.find(x => x._id === id); if (w) return w; const d = await DB.collection('grid_reports').doc(id).get(); return d.exists ? Object.assign({ _id: d.id }, d.data()) : null; }
  async function file(weekId, fid) {   // a file the job saved, in ≤900 KB chunks
    const ref = DB.collection('grid_reports').doc(weekId).collection('files').doc(fid), meta = await ref.get();
    if (!meta.exists) throw new Error('not saved yet');
    const m = meta.data(), q = await ref.collection('chunks').orderBy('i').get(), parts = [];
    q.forEach(c => parts.push(c.data().data.toUint8Array()));
    const n = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(n); let at = 0; parts.slice(0, m.chunks).forEach(p => { out.set(p, at); at += p.length; });
    return { bytes: out, name: m.name, mime: m.mime };
  }
  function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
  function save(f) { const url = URL.createObjectURL(new Blob([f.bytes], { type: f.mime })), a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); }

  /* ───────── UI shell ───────── */
  function mount() {
    if ($('rp-pill')) return;
    const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
    document.body.insertAdjacentHTML('beforeend',
      '<button id="rp-pill" type="button" hidden aria-haspopup="dialog"><i></i><span>Weekly report</span></button>' +
      '<div id="rp-scrim" hidden></div><aside id="rp" hidden role="dialog" aria-modal="true" aria-labelledby="rp-title"><div id="rp-in"></div></aside>' +
      '<div id="rp-toast" role="status" aria-live="polite" hidden><span></span><button type="button" class="rp-tx" aria-label="Close message">Close</button></div>');
    /* PVX-N600: messages wait while they're pointed at or focused; an error waits for Close */
    const tEl = $('rp-toast'); tEl.querySelector('.rp-tx').addEventListener('click', () => { tEl.hidden = true; clearTimeout(toast.t); });
    tEl.addEventListener('pointerenter', () => { tEl.dataset.hold = '1'; clearTimeout(toast.t); });
    tEl.addEventListener('pointerleave', () => { delete tEl.dataset.hold; toast.arm(); });
    tEl.addEventListener('focusin', () => { tEl.dataset.hold = '1'; clearTimeout(toast.t); });
    tEl.addEventListener('focusout', () => { delete tEl.dataset.hold; toast.arm(); });
    $('rp-pill').addEventListener('click', () => { location.hash = '#report/' + (WEEKS[0] ? WEEKS[0]._id : ''); });
    $('rp-scrim').addEventListener('click', close);
    addEventListener('keydown', e => { if (e.key === 'Escape' && !$('rp').hidden) close(); });
    addEventListener('hashchange', route);
  }
  /* PVX-N600: a modal panel keeps the focus inside it; the sheet behind is inert; closing puts the focus back */
  let OPENER = null;
  addEventListener('keydown', e => {
    const p = $('rp'); if (e.key !== 'Tab' || !p || p.hidden) return;
    const f = [...p.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,[tabindex]:not([tabindex="-1"])')].filter(x => x.getClientRects().length);
    if (!f.length) return; const a = document.activeElement, i = f.indexOf(a);
    if (e.shiftKey && (i <= 0 || !p.contains(a))) { e.preventDefault(); e.stopImmediatePropagation(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === f.length - 1 || !p.contains(a))) { e.preventDefault(); e.stopImmediatePropagation(); f[0].focus(); }
  }, true);
  function back(on) { const st = document.querySelector('main.stage'), pl = $('rp-pill'); [st, pl].forEach(x => { if (x) x.inert = on; }); }
  function show(html, wide) { const p = $('rp'); if (!USER) return; p.classList.toggle('rp-open', p.hidden); $('rp-scrim').classList.toggle('rp-open', p.hidden); if (p.hidden) { const a = document.activeElement; OPENER = a && a !== document.body && !p.contains(a) ? a : null; } back(true); $('rp-in').innerHTML = html; p.classList.toggle('wide', !!wide); p.hidden = false; $('rp-scrim').hidden = false; const f = p.querySelector('[data-focus]') || p.querySelector('button'); if (f) f.focus(); }
  function close() { const was = !$('rp').hidden; $('rp').hidden = true; $('rp-scrim').hidden = true; back(false); if (was) { const t = OPENER && OPENER.isConnected && !OPENER.hidden ? OPENER : ($('rp-pill').hidden ? document.getElementById('gridcraft_canvas') : $('rp-pill')); OPENER = null; if (t && t.focus) setTimeout(() => t.focus(), 0); } if (/^#(report|visits|trend)\//.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); }
  /* PVX-N600: a success is a status that stays 4 s; an error ("Not saved", "That didn't work", a file that isn't ready, a missing
     email) is an alert that stays until Close. */
  const ERR = /^(Not saved|That file isn’t ready|Grid can’t|Add at least one|Save who|The (workbook|file|review) )/;
  function toast(t, kind) {
    const el = $('rp-toast'), err = kind === 'error' || (kind == null && ERR.test(t));   /* PVX-N606: kind 'ok' is always a status */
    el.hidden = true; el.querySelector('span').textContent = t; el.classList.toggle('err', err);
    el.setAttribute('role', err ? 'alert' : 'status'); el.setAttribute('aria-live', err ? 'assertive' : 'polite');
    el.hidden = false; clearTimeout(toast.t); toast.err = err; toast.arm();
  }
  toast.arm = function () { const el = $('rp-toast'); clearTimeout(toast.t); if (toast.err || el.dataset.hold) return; toast.t = setTimeout(() => { el.hidden = true; }, 4000); };
  function head(kicker, title, sub) { return '<div class="rp-h"><div><div class="rp-k">' + esc(kicker) + '</div><h2 id="rp-title">' + esc(title) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div><button type="button" class="rp-x" aria-label="Close" onclick="window.__rpClose()"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button></div>'; }
  window.__rpClose = close; window.__rpSay = toast;   /* PVX-N605: the page's drop handler says what happened */
  function pill() {
    const w = WEEKS[0], b = $('rp-pill'); if (!w) { b.hidden = true; return; }
    const st = STATUS[w.status] || ['', '']; b.hidden = false; b.dataset.tone = st[1];
    b.querySelector('span').innerHTML = 'Weekly report<b class="rp-pw"> · ' + esc(w.labels ? w.labels.short : w._id) + '</b>' + (st[0] ? ' · ' + esc(st[0]) : '');   /* PVX-N604 */
  }

  /* ───────── #report/<week>[/<service>] ───────── */
  async function showReport(id, svc) {
    const w = id ? await week(id) : WEEKS[0];
    if (!w) return show(head('Weekly leadership', 'No report yet', 'The first one is built on Monday at 5:30 AM from the week before.') + '<div class="rp-b"></div>');
    CUR = w; svc = SERVICES.includes(svc) ? svc : 'ER'; SVC = svc; watch(w._id);
    const S = (w.services || {})[svc];
    const flag = w.flag_line || ['', ''];
    const html = head('Weekly leadership · ' + (w.labels ? w.labels.long : w._id), w.verdict || '', '') +
      '<div class="rp-b">' +
      '<div id="rp-state">' + stateHtml(w) + '</div>' +
      '<div class="rp-seg" role="group" aria-label="Service">' + SERVICES.map(s => '<button type="button" data-svc="' + s + '" aria-pressed="' + (s === svc) + '">' + s + '</button>').join('') + '</div>' +
      (S ? '<div class="rp-svc"><div class="rp-k acc">This week in</div><h3>' + esc(S.name) + '</h3><div class="rp-stats">' +
        S.stats.map((x, i) => '<a class="rp-stat" href="#visits/' + w._id + '/' + ['patients', 'door-to-doctor', 'er-visit-length', 'admitted'][i] + '"><b class="' + (x[2] ? 'focus' : '') + '">' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></a>').join('') + '</div></div>' : '') +
      '<a class="rp-flag' + (flag[0] ? '' : ' calm') + '" href="#trend/' + ((w.flags || [])[0] || 'patients') + '"><b>' + esc(flag[0]) + '</b> ' + esc(flag[1]) + '</a>' +
      '<h4>Worth a look</h4><ul class="rp-list">' + (w.looks || []).map(x => '<li><i class="sev ' + esc(x[0]) + '"></i><span><b>' + esc(x[1]) + ':</b> ' + esc(x[2]) + '</span></li>').join('') + '</ul>' +
      '<h4>Last 8 weeks</h4><p class="rp-note">The shaded band is each figure’s usual range: its lowest to its highest over the seven weeks before.</p><div class="rp-trends">' + H8.filter(k => k !== 'left-before-seen').map(k => trendTile(w, k)).join('') + '</div>' +
      '<h4>Last week we said · this week we saw</h4><ul class="rp-list">' + ((w.acts || []).length ? w.acts.map(a => '<li><i class="sev ' + (/Done/.test(a[3]) ? 'ok' : /progress/.test(a[3]) ? 'p2' : 'acc') + '"></i><span><b>' + esc(a[0]) + '</b>' + (a[2] ? ' → ' + esc(a[2]) : '') + ' <em>' + esc(String(a[3]).replace('●', '').trim()) + '</em></span></li>').join('') : '<li class="mute">Nothing was recorded at last week’s huddle.</li>') + '</ul>' +
      '<div id="rp-forms">' + commitmentsForm(w) + recipientsForm() + '</div>' +
      ((w.missing || []).length ? '<h4>Not recorded yet</h4><ul class="rp-list mute">' + w.missing.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>' : '') +
      '<h4>Earlier weeks</h4><ul class="rp-weeks">' + WEEKS.filter(x => x._id !== w._id).map(x => '<li><a href="#report/' + x._id + '"><b>' + esc(x.labels ? x.labels.short : x._id) + '</b><span>' + esc((STATUS[x.status] || ['—'])[0]) + '</span></a></li>').join('') + '</ul>' +
      '<p class="rp-foot">Figures only. Pet names and visit IDs open here for signed-in staff; owner details never reach Grid.</p>' +
      '<div class="rp-acct"><p>Signed in as <b>' + esc(nameOf(USER)) + '</b> · ' + esc(USER.email) + '</p><button type="button" class="rp-btn" data-logout>Log out</button><p class="rp-note">Logging out signs you out of every Pravix app in this browser.</p></div></div>';
    show(html, true);
    const p = $('rp');
    p.querySelectorAll('.rp-seg button').forEach(b => b.addEventListener('click', () => { location.hash = '#report/' + w._id + '/' + b.dataset.svc; }));
    wireState(w);
    wireForms(w);
    p.querySelector('[data-logout]').addEventListener('click', logOut);
  }
  /* PVX-N607 (HIG Managing accounts): Grid has no top bar, so the report says who is signed in and logs out. Unsaved work
     is named before it goes. */
  function logOut() {
    const left = [];
    if (window.__gridDirty) left.push('the workbook’s changes haven’t been downloaded (Grid keeps a draft on this device)');
    if (DRAFT.recip || Object.keys(DRAFT.commit).length) left.push('what you typed in the report isn’t saved and will be lost');
    if (left.length && !confirm('Log out of Pravix?\n\n' + left.map(s => s.charAt(0).toUpperCase() + s.slice(1) + '.').join('\n'))) return;
    try { firebase.auth().signOut(); } catch (e) { toast('Grid couldn’t log out. Check the connection, then try again.', 'error'); }
  }
  /* PVX-N606 (HIG Feedback): the week's status, its buttons and who it goes to, redrawn when the week changes */
  let SVC = 'ER';
  function stateHtml(w) {
    const st = STATUS[w.status] || ['—', ''], reviewed = w.review && w.review.by;
    return '' +
      '<div class="rp-status" data-tone="' + st[1] + '"><b>' + esc(st[0]) + '</b>' +
        (reviewed ? '<span>Reviewed by ' + esc(w.review.by) + ' · ' + esc(when(w.review.at)) + '</span>' : '<span>Read it, then mark it reviewed. Nothing is emailed before that.</span>') +
        (w.status === 'sent' && w.sent ? '<span>Emailed ' + esc(when(w.sent.at)) + ' · ' + (w.sent.emails || []).length + ' emails</span>' : '') + '</div>' +
      '<div class="rp-acts">' +
        '<button type="button" class="rp-btn pri" data-act="open" data-focus>Open in Grid</button>' +
        '<button type="button" class="rp-btn" data-act="xlsx" title="Download the workbook">Download .xlsx</button>' +
        (w.status === 'sent' ? SERVICES.map(s => '<button type="button" class="rp-btn" data-act="pdf" data-svc="' + s + '">Download ' + s + ' PDF</button>').join('') : '<button type="button" class="rp-btn" data-act="draft">Download draft ER PDF</button>') +
        (w.status === 'ready' ? '<button type="button" class="rp-btn ok" data-act="review">Mark reviewed</button>' : '') +
        (w.status === 'reviewed' ? '<button type="button" class="rp-btn" data-act="unreview">Undo review</button>' : '') +
      '</div>' +
      (w.status === 'sent' ? '' : '<p class="rp-to" id="rp-to"><span>' + esc(toLine()) + '</span> <button type="button" class="rp-link" data-act="who" aria-label="Change who gets the report">Change</button></p>');
  }
  function wireState(w) {
    const s = $('rp').querySelector('#rp-state'); if (!s) return;
    s.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => act(b.dataset.act, w, b.dataset.svc || SVC, b)));
  }
  function refreshState(w) {
    const p = $('rp'), s = p && !p.hidden && CUR && CUR._id === w._id && p.querySelector('#rp-state'); if (!s) return;
    const had = s.contains(document.activeElement); s.innerHTML = stateHtml(w); wireState(w);
    if (had) { const f = s.querySelector('button'); if (f) f.focus(); }
  }
  /* PVX-N606: the report listens to its week while signed in (Firestore), so what the Monday job does shows here */
  let LIVE = [];
  function watch(id) {
    if (!USER || !DB || LIVE.some(x => x.id === id)) return;
    try { const un = DB.collection('grid_reports').doc(id).onSnapshot(d => live(id, d), () => {}); LIVE.push({ id, un }); } catch (e) {}
  }
  function unwatch() { LIVE.forEach(x => { try { x.un(); } catch (e) {} }); LIVE = []; }
  function hhmm(iso) { try { return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  function live(id, d) {
    if (!USER || !d.exists) return;
    const nw = d.data(), w = WEEKS.find(x => x._id === id) || (CUR && CUR._id === id ? CUR : null); if (!w) return;
    const was = w.status; if (was === nw.status) return;
    w.status = nw.status; w.review = nw.review || null; w.sent = nw.sent || null;
    if (WEEKS[0] && WEEKS[0]._id === id) pill();
    refreshState(w);
    if (w.status === 'sending') toast('Sending the report now.', 'ok');
    else if (w.status === 'sent') { const n = ((w.sent && w.sent.emails) || []).length; toast('Sent. ' + n + ' email' + (n === 1 ? '' : 's') + ' went out' + (w.sent && w.sent.at ? ' at ' + hhmm(w.sent.at) : '') + '.', 'ok'); }
    else if (was === 'sending' && w.status === 'reviewed') toast('The report didn’t go out. Grid tries again at the next send run.', 'error');
  }
  /* PVX-N606 (HIG Feedback): opening a workbook over one with changes that haven't been downloaded asks first */
  window.__gridMayReplace = function (what) {
    if (!window.__gridDirty) return true;
    return confirm('Open ' + what + ' in place of the workbook you’re editing?\n\nIts changes haven’t been downloaded. Grid keeps a draft of them on this device and offers to restore it the next time Grid opens. To keep a copy now, cancel and download it first.');
  };

  function trendTile(w, k) {
    const H = w.history || {}, h = (H[k] || []).slice(), cur = (H.this || [])[H8.indexOf(k)], T = TREND[k];
    if (cur == null && h.every(v => v == null)) return '';
    const flagged = (w.flags || []).includes(k);
    return '<a class="rp-tt' + (flagged ? ' un' : '') + '" href="#trend/' + k + '/' + w._id + '"><span>' + (flagged ? '<i class="rp-warn" aria-hidden="true"></i><em class="rp-vh">Outside the usual range: </em>' : '') + esc(T[0]) + '</span><b>' + esc(cur == null ? '—' : T[1](cur)) + '</b>' + spark(h.concat([cur]), 120, 30, flagged) + '</a>';
  }
  /* PVX-N604 (HIG Charting data): the line breaks at a week with no figure (a lone week is a small dot); a flat series sits
     in the middle; with a label the chart is an image VoiceOver reads, without one it's decoration beside its figure */
  function spark(vals, W, H, flagged, label) {
    const tag = '<svg viewBox="0 0 ' + W + ' ' + H + '"' + (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + ' focusable="false">';
    const xs = vals.map((v, i) => [i, v]).filter(p => p[1] != null); if (xs.length < 2) return tag + '</svg>';
    const prev = vals.slice(0, 7).filter(v => v != null), lo = Math.min(...prev), hi = Math.max(...prev), all = xs.map(p => p[1]), mn = Math.min(...all), mx = Math.max(...all), flat = mx === mn, sp = (mx - mn) || 1;
    const y = v => flat ? H / 2 : H - 3 - (v - mn) / sp * (H - 8), x = i => 3 + i * (W - 6) / 7, pt = p => x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1);
    let g = prev.length >= 2 ? '<rect x="2" y="' + (y(hi) - (flat ? 3 : 0)).toFixed(1) + '" width="' + (W - 4) + '" height="' + Math.max(flat ? 6 : 2, y(lo) - y(hi)).toFixed(1) + '" rx="3" class="band"/>' : '';
    const runs = []; xs.forEach(p => { const r = runs[runs.length - 1]; if (r && r[r.length - 1][0] === p[0] - 1) r.push(p); else runs.push([p]); });
    const last = xs[xs.length - 1];
    runs.forEach(r => { if (r.length > 1) g += '<polyline points="' + r.map(pt).join(' ') + '" class="ln"/>'; else if (r[0] !== last) g += '<circle cx="' + x(r[0][0]).toFixed(1) + '" cy="' + y(r[0][1]).toFixed(1) + '" r="2" class="pt"/>'; });
    g += '<circle cx="' + x(last[0]).toFixed(1) + '" cy="' + y(last[1]).toFixed(1) + '" r="3.5" class="' + (flagged ? 'dot un' : 'dot') + '"/>';
    return tag + g + '</svg>';
  }

  /* commitments (for the next report's "Last week we said") and recipients */
  let COMMIT = {}, RECIP = [];
  async function loadConfig() {
    const [c, r] = await Promise.all([DB.collection('grid_config').doc('commitments').get(), DB.collection('grid_config').doc('recipients').get()]);
    COMMIT = (c.exists && c.data().weeks) || {}; RECIP = (r.exists && r.data().list) || [];
  }
  /* PVX-N605 (HIG Entering data): what is typed in the two forms is kept, in the page's memory only, until it is saved.
     Switching service, a review or closing the report no longer throws it away, and "Not saved yet" says where it stands.
     Signing out forgets it (__gridReportsOff). */
  let DRAFT = { commit: {}, recip: null };
  const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  function people(n) { return n + (n === 1 ? ' person' : ' people'); }
  /* PVX-N605 (HIG Collaboration and sharing): who the report goes to, in one line beside the button that sends it */
  function toLine() {
    if (!RECIP.length) return 'No recipients are saved yet, so every copy comes to ' + USER.email + '.';
    const e = RECIP.map(r => r.email);
    return 'Goes to ' + people(e.length) + ': ' + e.slice(0, 3).join(', ') + (e.length > 3 ? ' and ' + (e.length - 3) + ' more' : '') + '.';
  }
  function commitRow(c) {
    return '<div class="rp-row c"><label class="rp-f"><span>We said</span><input placeholder="What the team will try" data-k="said" enterkeyhint="next" value="' + esc(c.said || '') + '"></label>' +
      '<label class="rp-f"><span>Owner</span><input placeholder="Who" data-k="owner" list="rp-owners" autocomplete="off" enterkeyhint="next" value="' + esc(c.owner || '') + '"></label>' +
      '<label class="rp-f"><span>This week we saw</span><input placeholder="Optional" data-k="saw" enterkeyhint="done" value="' + esc(c.saw || '') + '"></label>' +
      '<label class="rp-f"><span>Status</span><select data-k="status">' + ['New', 'In progress', 'Done'].map(s => '<option' + ((c.status || 'New') === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label></div>';
  }
  function recipRow(r) {
    return '<div class="rp-row r"><input type="email" aria-label="Email" placeholder="name@vca.com" data-k="email" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="next" value="' + esc(r.email || '') + '">' +
      SERVICES.map(s => '<label class="rp-chk"><input type="checkbox" data-s="' + s + '"' + ((r.services || []).includes(s) ? ' checked' : '') + '>' + s + '</label>').join('') + '</div>';
  }
  function saveBar(what, label, dirty) { return '<div class="rp-save"><button type="button" class="rp-btn" data-save="' + what + '">' + label + '</button><span class="rp-dirty" role="status"' + (dirty ? '' : ' hidden') + '>Not saved yet</span></div>'; }
  function commitmentsForm(w) {
    const d = DRAFT.commit[w._id], rows = (d || COMMIT[w._id] || []).filter(c => c.said || c.owner || c.saw).concat([{}]).slice(0, 4);
    const owners = [...new Set(Object.keys(COMMIT).reduce((a, k) => a.concat((COMMIT[k] || []).map(c => c.owner)), []).filter(Boolean))].sort();
    return '<h4>This huddle’s commitments</h4><p class="rp-note">What the team agrees to try this week, up to four. Next Monday’s report checks them in “Last week we said”.</p><div class="rp-form" id="rp-commit">' +
      rows.map(commitRow).join('') + '<datalist id="rp-owners">' + owners.map(o => '<option value="' + esc(o) + '">').join('') + '</datalist>' + saveBar('commit', 'Save commitments', !!d) + '</div>';
  }
  function recipientsForm() {
    const d = DRAFT.recip, rows = (d || (RECIP.length ? RECIP : [{ email: USER.email, services: SERVICES }])).filter(r => r.email || (r.services || []).length).concat([{ email: '', services: [] }]);
    return '<h4>Who gets the report</h4><p class="rp-note">Each person gets one email per service ticked. Until this is saved, every copy goes to ' + esc(USER.email) + ' only.</p><div class="rp-form" id="rp-recip">' +
      rows.map(recipRow).join('') + saveBar('recip', 'Save recipients', !!d) + '</div>';
  }
  let ERRN = 0;
  function rowErr(r, msg, el) {   /* PVX-N604 */
    let e = r.nextElementSibling; if (!e || !e.classList.contains('rp-err')) e = null;
    r.querySelectorAll('[aria-invalid]').forEach(x => { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
    if (!msg) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('p'); e.className = 'rp-err'; e.id = 'rp-err-' + (++ERRN); e.setAttribute('role', 'alert'); r.after(e); }
    e.textContent = msg; if (el) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', e.id); }
  }
  function readCommit(p) { return [...p.querySelectorAll('#rp-commit .rp-row')].map(r => { const o = {}; r.querySelectorAll('[data-k]').forEach(i => o[i.dataset.k] = i.value.trim()); return o; }); }
  function readRecip(p) { return [...p.querySelectorAll('#rp-recip .rp-row')].map(r => ({ email: r.querySelector('[data-k=email]').value.trim().toLowerCase(), services: [...r.querySelectorAll('[data-s]')].filter(c => c.checked).map(c => c.dataset.s) })); }
  function redraw(w, focus) {
    const p = $('rp'), f = p.querySelector('#rp-forms'); if (!f) return;
    f.innerHTML = commitmentsForm(w) + recipientsForm(); wireForms(w);
    const t = p.querySelector('#rp-to span'); if (t) t.textContent = toLine();
    const b = focus && p.querySelector(focus); if (b) b.focus();
  }
  addEventListener('beforeunload', e => { if (USER && (DRAFT.recip || Object.keys(DRAFT.commit).length)) { e.preventDefault(); e.returnValue = ''; } });
  function wireForms(w) {
    const p = $('rp'), cf = p.querySelector('#rp-commit'), rf = p.querySelector('#rp-recip');
    const dirty = f => { f.querySelector('.rp-dirty').hidden = false; };
    /* a field too narrow for what it holds shows all of it on hover (Mac) */
    [cf, rf].forEach(f => f.addEventListener('mouseover', e => { const i = e.target; if (i.matches && i.matches('input:not([type=checkbox])')) { if (i.scrollWidth > i.clientWidth + 1) i.title = i.value; else i.removeAttribute('title'); } }));

    /* commitments: a new row as soon as the last one is used, up to four */
    const cEdit = e => {
      if (!USER) return;   /* a field losing the focus as the report closes on sign-out must not bring the typing back */
      const r = e && e.target.closest && e.target.closest('.rp-row'); if (r) rowErr(r, '');
      DRAFT.commit[w._id] = readCommit(p); dirty(cf);
      const rows = cf.querySelectorAll('.rp-row'), last = rows[rows.length - 1];
      if (rows.length < 4 && last.querySelector('[data-k=said]').value.trim()) cf.querySelector('datalist').insertAdjacentHTML('beforebegin', commitRow({}));
    };
    cf.addEventListener('input', cEdit); cf.addEventListener('change', cEdit);
    cf.querySelector('[data-save="commit"]').addEventListener('click', async () => {
      let bad = null; const list = [];
      cf.querySelectorAll('.rp-row').forEach(r => {
        const o = {}; r.querySelectorAll('[data-k]').forEach(i => o[i.dataset.k] = i.value.trim()); rowErr(r, '');
        if (o.said) return list.push(o);
        if (o.owner || o.saw) { const i = r.querySelector('[data-k=said]'); rowErr(r, 'Add what the team said, or clear this row.', i); bad = bad || i; }
      });
      if (bad) { bad.focus(); return; }
      try { await DB.collection('grid_config').doc('commitments').set({ weeks: { [w._id]: list }, updated_at: new Date().toISOString(), updated_by: USER.email }, { merge: true }); COMMIT[w._id] = list; delete DRAFT.commit[w._id]; redraw(w, '[data-save="commit"]'); toast('Saved. Next Monday’s report will check ' + list.length + ' commitment' + (list.length === 1 ? '' : 's') + '.'); }
      catch (e) { toast(e.code === 'permission-denied' ? 'Not saved: the database rules for Grid aren’t published yet.' : 'Not saved. Check the connection, then save again.'); }
    });

    /* recipients: a new row as soon as the last one is used; an email is checked when its field is left; several
       addresses pasted or dropped into a field become a row each */
    const rEdit = () => {
      if (!USER) return;
      DRAFT.recip = readRecip(p); dirty(rf);
      const rows = rf.querySelectorAll('.rp-row'), last = rows[rows.length - 1];
      if (last.querySelector('[data-k=email]').value.trim()) rf.querySelector('.rp-save').insertAdjacentHTML('beforebegin', recipRow({}));
    };
    rf.addEventListener('input', e => { const r = e.target.closest('.rp-row'); if (r) rowErr(r, ''); rEdit(); });
    rf.addEventListener('change', e => {
      const i = e.target; if (i.matches && i.matches('[data-k=email]')) { const v = i.value.trim(); if (v && !EMAIL.test(v)) rowErr(i.closest('.rp-row'), 'Enter the full email address, like name@vca.com.', i); }
      rEdit();
    });
    const many = (e, text) => {
      const i = e.target; if (!i.matches || !i.matches('[data-k=email]')) return;
      const list = [...new Set(String(text || '').split(/[\s,;<>()"']+/).map(s => s.toLowerCase()).filter(s => EMAIL.test(s)))]; if (list.length < 2) return;
      e.preventDefault();
      const row = i.closest('.rp-row'), ticks = [...row.querySelectorAll('[data-s]')].filter(c => c.checked).map(c => c.dataset.s);
      const have = new Set(readRecip(p).map(r => r.email)); have.delete(i.value.trim().toLowerCase());
      const add = list.filter(x => !have.has(x)); if (!add.length) return toast('Those addresses are already on the list.');
      rowErr(row, ''); i.value = add[0];
      add.slice(1).reverse().forEach(x => row.insertAdjacentHTML('afterend', recipRow({ email: x, services: ticks })));
      rEdit(); toast(add.length + ' address' + (add.length === 1 ? '' : 'es') + ' added. Check their services, then save.');
    };
    rf.addEventListener('paste', e => many(e, (e.clipboardData || window.clipboardData).getData('text')));
    rf.addEventListener('drop', e => { const t = e.dataTransfer && e.dataTransfer.getData('text'); if (t) many(e, t); });
    rf.querySelector('[data-save="recip"]').addEventListener('click', async () => {
      const list = []; let bad = null;
      rf.querySelectorAll('.rp-row').forEach(r => {
        const inp = r.querySelector('[data-k=email]'), email = inp.value.trim().toLowerCase(), boxes = [...r.querySelectorAll('[data-s]')], services = boxes.filter(c => c.checked).map(c => c.dataset.s);
        rowErr(r, ''); if (!email) return;
        if (!EMAIL.test(email)) { rowErr(r, 'Enter the full email address, like name@vca.com.', inp); bad = bad || inp; return; }
        if (!services.length) { rowErr(r, 'Tick at least one service for ' + email + '.', boxes[0]); bad = bad || boxes[0]; return; }
        list.push({ email, services });
      });
      if (bad) { bad.focus(); return; }
      if (!list.length) return toast('Add at least one email with a service ticked.');
      try { await DB.collection('grid_config').doc('recipients').set({ list, updated_at: new Date().toISOString(), updated_by: USER.email }); RECIP = list; DRAFT.recip = null; redraw(w, '[data-save="recip"]'); toast('Saved. ' + list.length + ' recipient' + (list.length === 1 ? '' : 's') + ' from the next send.'); }
      catch (e) { toast(e.code === 'permission-denied' ? 'Not saved: the database rules for Grid aren’t published yet.' : 'Not saved. Check the connection, then save again.'); }
    });
  }

  async function act(what, w, svc, btn) {
    try {
      if (what === 'who') { const f = $('rp').querySelector('#rp-recip [data-k=email]'); if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); } return; }   /* PVX-N605 */
      if (what === 'review' && DRAFT.recip) { toast('Save who gets the report first. The changes to the list aren’t saved yet.'); return; }
      if (what === 'open' && !window.__gridMayReplace('this week’s report')) return;   /* PVX-N606 */
      if (what === 'open') { btn.disabled = true; btn.textContent = 'Opening…'; const f = await file(w._id, 'xlsx'); window.__gridOpen = { name: f.name, base64: b64(f.bytes) }; if (window.__gridStart) window.__gridStart(); close(); toast('Opening ' + f.name + ' in Grid…'); return; }
      /* PVX-N606: a download says so on its button until the file is saved; the button keeps the focus */
      const get = async fid => {
        if (btn.getAttribute('aria-busy') === 'true') return;
        const label = btn.textContent; btn.setAttribute('aria-busy', 'true'); btn.setAttribute('aria-disabled', 'true'); btn.textContent = 'Downloading…';
        try { save(await file(w._id, fid)); } finally { btn.textContent = label; btn.removeAttribute('aria-busy'); btn.removeAttribute('aria-disabled'); }
      };
      if (what === 'xlsx') return await get('xlsx');
      if (what === 'pdf') return await get('packet-' + svc);
      if (what === 'draft') return await get('draft-ER');
      if (what === 'review' || what === 'unreview') {
        /* PVX-N606: the week is read first; if the job has moved it on, nothing is written and the reason is said */
        const now = ((await DB.collection('grid_reports').doc(w._id).get()).data()) || {}, want = what === 'review' ? 'ready' : 'reviewed';
        if (now.status !== want) {
          w.status = now.status; w.review = now.review || null; w.sent = now.sent || null; refreshState(w); if (WEEKS[0] === w) pill();
          return toast(now.status === 'sending' ? 'The report is going out now, so ' + (what === 'review' ? 'it' : 'the review') + ' can’t be changed.' : now.status === 'sent' ? 'The report has already gone out, so the review can’t be undone.' : what === 'review' ? 'This week is already reviewed.' : 'This week isn’t reviewed, so there’s nothing to undo.', 'error');
        }
        if (what === 'review' && !confirm('You’ve read this week’s report?\n\n' + (RECIP.length ? 'Grid emails ' + people(RECIP.length) + ' their copy' : 'No recipients are saved yet, so Grid emails every copy to you') + ' within about 15 minutes, signed “Reviewed by ' + nameOf(USER) + '”.')) return;
        const upd = what === 'review' ? { review: { by: nameOf(USER), email: USER.email, at: new Date().toISOString() }, status: 'reviewed' } : { review: null, status: 'ready' };
        await DB.collection('grid_reports').doc(w._id).update(upd); Object.assign(w, upd); pill(); showReport(w._id, svc);
        toast(what === 'review' ? 'Reviewed. ' + (RECIP.length ? people(RECIP.length) + (RECIP.length === 1 ? ' gets' : ' get') + ' their copy' : 'Your copies arrive') + ' within about 15 minutes.' : 'Review undone. Nothing will be sent.');
      }
    } catch (e) { console.warn('[reports]', e); toast(e.code === 'permission-denied' ? 'Grid can’t reach the reports yet: the database rules need publishing.' : (String(e.message || e).includes('not saved') ? 'That file isn’t ready yet.' : (what === 'open' ? 'The workbook didn’t open.' : /review/.test(what) ? 'The review wasn’t saved.' : 'The file didn’t download.') + ' Check the connection, then try again.')); if (btn) { btn.disabled = false; if (what === 'open') btn.textContent = 'Open in Grid'; } }
  }

  /* PVX-N604 (HIG Writing): a blank screen says what to do next */
  function onward(w) {
    const t = w || WEEKS[0]; if (!t) return '<div class="rp-b"></div>';
    return '<div class="rp-b"><div class="rp-acts">' + (w ? '<a class="rp-btn rp-back" href="#report/' + w._id + '"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>The whole report</a>' : '<a class="rp-btn" href="#report/' + t._id + '">Open the latest report</a>') + '</div></div>';
  }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  /* ───────── #visits/<week>/<slug> ───────── */
  async function showVisits(id, slug) {
    const w = await week(id); if (!w) return show(head('Visits', 'Report not found', 'That week isn’t in Grid.') + onward(null));
    let key = slug in ALIAS ? ALIAS[slug] : slug, note = '';
    if (key && key.indexOf('my-service/') === 0) key = 'patients';
    if (/^doctor-\d+$/.test(slug) || /^day-\d$/.test(slug)) key = slug;
    const D = w.drill || {};
    if (key === null) return show(head('Visits · ' + (w.labels ? w.labels.short : ''), 'Not recorded yet', 'Flow doesn’t record this yet, so there are no visits to list.') + onward(w));
    if (!D[key]) { note = 'The visits behind this number are listed with every visit for the week.'; key = 'patients'; }
    const L = D[key] || [];
    const html = head('Visits · ' + (w.labels ? w.labels.short : w._id), TITLES[slug] || TITLES[key] || cap(slug.replace(/-/g, ' ')), (L.length ? L.length + ' shown' : 'None this week') + (note ? ' · ' + note : '')) +
      '<div class="rp-b"><div class="rp-recs">' + L.map(x => {
        const sid = String(x.id || ''), link = sid ? '/treatment/#sheet=' + encodeURIComponent(/^(v|s)_/.test(sid) ? sid : 'v_' + sid) : null;
        return '<div class="rp-rec">' + (x.tri ? '<span class="tri ' + esc(x.tri.toLowerCase()) + '">' + esc(x.tri) + '</span>' : '<span class="tri"></span>') +
          '<span class="nm">' + esc(x.pet) + ' <small>' + esc([x.species, x.code, when(x.when)].filter(Boolean).join(' · ')) + '</small></span>' +
          '<span class="vl">' + esc(x.value) + '<small>' + esc(x.sub) + '</small></span>' +
          (link && /Admitted|ICU|Ward|in the ICU/.test((x.value || '') + (x.sub || '')) ? '<a class="go" href="' + link + '" aria-label="Open the treatment sheet">Sheet</a>' : '') + '</div>';
      }).join('') + '</div><div class="rp-acts"><a class="rp-btn rp-back" href="#report/' + w._id + '"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>The whole report</a></div>' +
      '<p class="rp-foot">Pet name and visit ID only. Admitted patients open their treatment sheet.</p></div>';
    show(html);
  }

  /* ───────── #trend/<slug>[/<week>] ───────── */
  async function showTrend(slug, id) {
    const w = id ? await week(id) : WEEKS[0], T = TREND[slug];
    if (!w) return show(head('Last 8 weeks', 'Report not found', 'That week isn’t in Grid.') + onward(null));
    if (!T) return show(head('Last 8 weeks', 'No trend for this figure', 'Grid keeps an eight-week trend for the figures in the weekly report.') + onward(w));
    const H = w.history || {}, vals = (H[slug] || []).concat([(H.this || [])[H8.indexOf(slug)]]), weeks = H.weeks || [];
    const prev = vals.slice(0, 7).filter(v => v != null), flagged = (w.flags || []).includes(slug), cur = vals[7];
    /* PVX-N604: what the chart says, for VoiceOver (the table under it has every week) */
    const said = T[0] + ', last 8 weeks. ' + (cur == null ? 'No figure this week. ' : 'This week ' + T[1](cur) + '. ') +
      (prev.length >= 2 ? 'Usual range ' + T[1](Math.min(...prev)) + ' to ' + T[1](Math.max(...prev)) + (flagged ? '; this week is outside it. ' : '. ') : '') + 'The table below lists each week.';
    const html = head('Last 8 weeks · ' + (w.labels ? w.labels.short : ''), T[0], prev.length >= 2 ? 'Usual range ' + T[1](Math.min(...prev)) + '–' + T[1](Math.max(...prev)) + (flagged ? ' · this week is outside it' : '') : 'Grid needs two earlier weeks to show a usual range') +
      '<div class="rp-b"><figure class="rp-big' + (flagged ? ' un' : '') + '">' + spark(vals, 360, 120, flagged, said) +
        '<div class="rp-ax" aria-hidden="true"><span>' + esc(weeks[0] || '') + '</span><span>' + esc(weeks[7] || '') + ' · this week</span></div>' +
        '<figcaption class="rp-lg">' + (prev.length >= 2 ? '<span><i class="k band"></i>Usual range ' + esc(T[1](Math.min(...prev))) + '–' + esc(T[1](Math.max(...prev))) + '</span>' : '') +
        '<span><i class="k dot' + (flagged ? ' un' : '') + '"></i>This week ' + esc(cur == null ? '—' : T[1](cur)) + '</span></figcaption></figure><table class="rp-tbl"><thead><tr><th>Week of</th><th>' + esc(T[0]) + '</th></tr></thead><tbody>' +
      vals.map((v, i) => '<tr' + (i === 7 ? ' class="now"' : '') + '><td>' + esc(weeks[i] || '') + (i === 7 ? ' · this week' : '') + '</td><td>' + (v == null ? '—' : esc(T[1](v))) + '</td></tr>').join('') + '</tbody></table>' +
      '<div class="rp-acts"><a class="rp-btn" href="#visits/' + w._id + '/' + slug + '">This week’s visits</a><a class="rp-btn rp-back" href="#report/' + w._id + '"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>The whole report</a></div></div>';
    show(html);
  }

  async function route() {
    if (!USER) return;   /* PVX-N603 */
    const h = decodeURIComponent(location.hash || '').replace(/^#/, ''), p = h.split('/');
    try {
      if (p[0] === 'report') return await showReport(p[1] || '', p[2]);
      if (p[0] === 'visits') return await showVisits(p[1], p.slice(2).join('/') || 'patients');
      if (p[0] === 'trend') return await showTrend(p[1], p[2]);
    } catch (e) { console.warn('[reports]', e); show(head('Weekly reports', 'Grid can’t read the reports yet', e.code === 'permission-denied' ? 'The database rules for Grid need publishing (Firebase console).' : 'Check the connection, then try again.') + '<div class="rp-b"><div class="rp-acts"><button type="button" class="rp-btn" id="rp-again" data-focus>Try again</button></div></div>'); const a = $('rp-again'); if (a) a.addEventListener('click', route); }
  }
  /* routes that don't need the spreadsheet engine (a link from an email or the workbook) open without loading it */
  window.__gridReportsWantsEngine = function () { return !/^#(visits|trend)\//.test(location.hash || ''); };
  window.__gridReports = async function (user) {
    const run = ++RUN; USER = user; DB = firebase.firestore(); mount();
    /* PVX-N607 (HIG Loading): a link to the report opens the panel at once while the figures load */
    if (/^#(report|visits|trend)\//.test(location.hash || '') && $('rp').hidden)
      show(head('Weekly leadership', 'Opening the report…', '') + '<div class="rp-b"><p class="rp-wait" role="status"><span class="spin" aria-hidden="true"></span>Getting this week’s figures…</p></div>');
    try { await Promise.all([loadWeeks(), loadConfig()]); } catch (e) { console.warn('[reports] not readable yet', e && e.code); }
    if (run !== RUN) return;   /* signed out while it was loading */
    if (WEEKS[0]) watch(WEEKS[0]._id);   /* PVX-N606 */
    pill(); route();
  };
  /* PVX-N603 (HIG Privacy): nobody is signed in, or this account can't open Grid: nothing of the report stays on the
     screen or in the page's memory */
  window.__gridReportsOff = function () {
    unwatch(); RUN++; USER = null; WEEKS = []; CUR = null; COMMIT = {}; RECIP = []; DRAFT = { commit: {}, recip: null };
    if (!$('rp')) return;
    close(); $('rp-in').innerHTML = ''; $('rp-pill').hidden = true;
    const t = $('rp-toast'); t.hidden = true; t.querySelector('span').textContent = ''; clearTimeout(toast.t);
  };

  const CSS = `
  #rp[hidden],#rp-pill[hidden],#rp-toast[hidden],#rp-scrim[hidden]{display:none!important}
  #rp-pill{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:20;display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border-radius:18px;border:1px solid var(--hair);background:var(--card);color:var(--ink);font:600 0.8125rem/1 var(--font);box-shadow:0 6px 22px -10px rgba(10,20,40,.35);cursor:pointer}
  #rp-pill i{width:8px;height:8px;border-radius:50%;background:var(--accent)} #rp-pill[data-tone=amber] i{background:#E8A830} #rp-pill[data-tone=green] i{background:#34C759}
  #rp-pill:focus-visible,#rp button:focus-visible,#rp a:focus-visible,#rp input:focus-visible,#rp select:focus-visible{outline:3px solid var(--ring);outline-offset:2px}
  #rp-scrim{position:fixed;inset:0;z-index:30;background:rgba(8,14,26,.32)}
  #rp{position:fixed;z-index:31;top:0;right:0;bottom:0;width:min(440px,100%);background:var(--card);color:var(--ink);box-shadow:-14px 0 44px rgba(10,20,40,.22);display:flex;flex-direction:column;font:0.875rem/1.45 var(--font);padding-top:env(safe-area-inset-top,0px)}
  #rp.wide{width:min(560px,100%)} #rp-in{display:flex;flex-direction:column;min-height:0;flex:1}
  .rp-h{display:flex;gap:12px;align-items:flex-start;padding:20px 22px 14px;border-bottom:1px solid var(--hair)}
  .rp-h h2{margin:4px 0 0;font-size:1.125rem;line-height:1.3;letter-spacing:-.01em;font-weight:700} .rp-h p{margin:4px 0 0;color:var(--ink2);font-size:0.8125rem}
  .rp-k{font-size:0.6875rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--ink2)} .rp-k.acc{color:var(--ink2)}
  .rp-x{margin-left:auto;flex:none;width:34px;height:34px;border-radius:10px;border:0;background:var(--bg);color:var(--ink2);font-size:1.25rem;cursor:pointer}
  .rp-b{flex:1;overflow:auto;padding:16px 22px calc(24px + env(safe-area-inset-bottom,0px))}
  .rp-b h4{margin:20px 0 6px;font-size:0.84375rem} .rp-note{margin:0 0 8px;color:var(--ink2);font-size:0.78125rem}
  .rp-status{display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:12px;background:var(--bg);font-size:0.78125rem;color:var(--ink2)}
  .rp-status b{color:var(--ink);font-size:0.84375rem} .rp-status[data-tone=amber] b{color:#B25000} .rp-status[data-tone=green] b{color:#1F7A36}
  :root[data-theme=dark] .rp-status[data-tone=amber] b{color:#F2B451} :root[data-theme=dark] .rp-status[data-tone=green] b{color:#30D158}
  .rp-acts{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
  .rp-btn{display:inline-flex;align-items:center;height:36px;padding:0 13px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:600 0.8125rem var(--font);text-decoration:none;cursor:pointer}
  .rp-btn.pri{background:var(--primary);border-color:transparent;color:#fff} .rp-btn.ok{background:#1F7A36;border-color:transparent;color:#fff} .rp-btn:disabled{opacity:.6}
  .rp-seg{display:inline-flex;padding:3px;border-radius:11px;background:var(--bg);margin-top:4px}
  .rp-seg button{height:30px;padding:0 13px;border:0;border-radius:8px;background:transparent;color:var(--ink2);font:500 0.8125rem var(--font);cursor:pointer}
  .rp-seg button[aria-pressed=true]{background:var(--card);color:var(--ink);font-weight:600;box-shadow:0 1px 2px rgba(10,20,40,.14)}
  .rp-svc{margin-top:10px;padding:14px 16px;border-radius:14px;background:var(--bg);border-left:3px solid var(--accent)} .rp-svc h3{margin:3px 0 8px;font-size:1rem}
  .rp-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px} .rp-stat{color:inherit;text-decoration:none;display:flex;flex-direction:column}
  .rp-stat b{font-size:1.375rem;letter-spacing:-.02em;font-variant-numeric:tabular-nums} .rp-stat b.focus{color:var(--accent)} .rp-stat span{font-size:0.75rem;color:var(--ink2)}
  .rp-flag{display:block;margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(178,80,0,.09);color:inherit;text-decoration:none;font-size:0.8125rem}
  .rp-flag b{color:#B25000} :root[data-theme=dark] .rp-flag b{color:#F2B451} .rp-flag.calm{background:var(--bg)}
  .rp-list{list-style:none;margin:0;padding:0} .rp-list li{display:flex;gap:10px;padding:7px 0;border-bottom:1px solid var(--hair);font-size:0.8125rem} .rp-list li:last-child{border-bottom:0}
  .rp-list .sev{flex:none;width:8px;height:8px;border-radius:50%;margin-top:6px;background:var(--ink2)} .sev.p1{background:#C42A3A} .sev.p2{background:#B98A0E} .sev.ok{background:#248A3D} .sev.acc{background:var(--accent)}
  .rp-list em{font-style:normal;font-weight:600;color:var(--ink2)} .rp-list.mute li,.rp-list .mute{color:var(--ink2)}
  .rp-trends{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
  .rp-tt{display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:12px;background:var(--bg);color:inherit;text-decoration:none}
  .rp-tt span{font-size:0.75rem;color:var(--ink2)} .rp-tt b{font-size:1.0625rem;font-variant-numeric:tabular-nums} .rp-tt.un span,.rp-tt.un b{color:#B25000} :root[data-theme=dark] .rp-tt.un span,:root[data-theme=dark] .rp-tt.un b{color:#F2B451}
  .rp-tt svg,.rp-big svg{width:100%;height:auto;display:block;margin-top:4px}
  #rp .band{fill:var(--hair)} #rp .ln{fill:none;stroke:var(--accent);stroke-width:2;stroke-linejoin:round;stroke-linecap:round} #rp .dot{fill:var(--accent);stroke:var(--card);stroke-width:2} #rp .dot.un{fill:#B25000}
  .rp-big{padding:12px;border-radius:14px;background:var(--bg)}
  .rp-tbl{width:100%;border-collapse:collapse;margin-top:12px;font-size:0.8125rem} .rp-tbl th{text-align:left;font-size:0.6875rem;letter-spacing:.06em;text-transform:uppercase;color:var(--ink2);padding:6px 0;border-bottom:1px solid var(--line)}
  .rp-tbl th:last-child,.rp-tbl td:last-child{text-align:right} .rp-tbl td{padding:7px 0;border-bottom:1px solid var(--hair);font-variant-numeric:tabular-nums} .rp-tbl tr.now td{font-weight:700}
  .rp-recs{display:flex;flex-direction:column} .rp-rec{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--hair)}
  .rp-rec .tri{font-size:0.6875rem;font-weight:700;padding:3px 6px;border-radius:6px;color:var(--ink);background:var(--bg);box-shadow:inset 0 0 0 1px var(--line);min-width:22px;text-align:center} .tri.p1{background:#C42A3A;color:#fff;box-shadow:none} .tri.p2{background:#B98A0E;color:#1B1404;box-shadow:none} .tri.p3{background:#2F55BE;color:#fff;box-shadow:none} .rp-rec .tri:empty{background:transparent;box-shadow:none;min-width:0;padding:0}
  .rp-rec .nm{font-weight:600} .rp-rec small{display:block;font-weight:400;color:var(--ink2);font-size:0.75rem} .rp-rec .vl{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
  .rp-rec .go{font-size:0.78125rem;font-weight:600;color:var(--accent);text-decoration:none}
  .rp-form{display:flex;flex-direction:column;gap:8px} .rp-row{display:grid;grid-template-columns:2fr 1fr;gap:6px} .rp-row.r{grid-template-columns:minmax(0,1fr) auto auto auto;align-items:center}
  .rp-row input,.rp-row select{height:36px;border-radius:9px;border:1px solid var(--line);background:var(--field);color:var(--ink);font:0.8125rem var(--font);padding:0 10px;min-width:0}
  .rp-chk{display:inline-flex;align-items:center;gap:4px;font-size:0.78125rem;color:var(--ink2)} .rp-form .rp-btn{align-self:flex-start}
  .rp-weeks{list-style:none;margin:0;padding:0} .rp-weeks a{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--hair);color:inherit;text-decoration:none;font-size:0.8125rem} .rp-weeks span{color:var(--ink2)}
  .rp-foot{margin:20px 0 0;color:var(--ink2);font-size:0.75rem}
  #rp-toast{position:fixed;left:50%;bottom:calc(64px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:40;background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:12px;font:500 0.84375rem var(--font);max-width:calc(100% - 32px)}
  @media (max-width:560px){ .rp-row{grid-template-columns:1fr} .rp-row.r{grid-template-columns:1fr auto auto auto} #rp-pill span{max-width:62vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} }
  /* PVX-N600 - messages: Close, and an error's red edge */
  #rp-toast{display:flex;align-items:center;gap:12px;width:max-content;box-sizing:border-box} #rp-toast[hidden]{display:none!important}
  #rp-toast .rp-tx{flex:none;border:0;background:transparent;color:inherit;font:600 .8125rem var(--font);text-decoration:underline;cursor:pointer;padding:4px 2px;min-height:28px}
  #rp-toast:not(.err) .rp-tx{display:none} #rp-toast.err{box-shadow:inset 4px 0 0 #FF453A;padding-left:18px}
  /* PVX-N600 - 44 pt targets on touch (mouse sizes unchanged) */
  @media (pointer:coarse){
    #rp-pill{height:44px;border-radius:22px;padding:0 16px}
    .rp-btn{height:auto;min-height:44px} .rp-x{width:44px;height:44px} .rp-seg{padding:0} .rp-seg button{height:44px}
    .rp-row input,.rp-row select{height:44px;font-size:1rem} .rp-chk{min-height:44px;padding:0 4px} .rp-chk input{width:20px;height:20px}
    .rp-flag{min-height:44px;box-sizing:border-box;display:flex;align-items:center;flex-wrap:wrap;column-gap:.3em}
    .rp-weeks a{min-height:44px;box-sizing:border-box;align-items:center} .rp-rec .go{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px}
    #rp-toast .rp-tx{min-height:44px;padding:0 6px}
  }
  @media (pointer:coarse) and (max-width:560px){ .rp-row.r{grid-template-columns:repeat(3,max-content)} .rp-row.r input[data-k=email]{grid-column:1/-1} }
  /* PVX-N601 - Increase Contrast: 7 : 1 for small text, and edges on fields, buttons and tiles */
  @media (prefers-contrast:more){
    .rp-status[data-tone=amber] b,.rp-flag b,.rp-tt.un span,.rp-tt.un b{color:#7A3500} .rp-status[data-tone=green] b{color:#145C27} #rp .dot.un{fill:#7A3500}
    :root[data-theme=dark] .rp-status[data-tone=amber] b,:root[data-theme=dark] .rp-flag b,:root[data-theme=dark] .rp-tt.un span,:root[data-theme=dark] .rp-tt.un b{color:#F7C978}
    :root[data-theme=dark] .rp-status[data-tone=green] b{color:#5BE07D}
    .rp-btn.ok{background:#145C27} .tri.p2{background:#DDB04A} .tri.p1{background:#A81F2D}
    .rp-btn,.rp-row input,.rp-row select,.rp-x,#rp-pill{border:1px solid var(--line)} .rp-btn.pri,.rp-btn.ok{border-color:transparent}
    .rp-seg{box-shadow:inset 0 0 0 1px var(--line)} .rp-status,.rp-svc,.rp-tt,.rp-big,.rp-flag{box-shadow:inset 0 0 0 1px var(--hair)}
  }
  /* PVX-N602 - HIG Icons: drawn glyphs (Close, out of range, the error mark) that scale with text */
  .rp-x{display:inline-flex;align-items:center;justify-content:center;padding:0;color:var(--ink2)}
  .rp-x svg{width:1.125rem;height:1.125rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
  .rp-warn{display:inline-block;width:1em;height:1em;margin-right:.3em;vertical-align:-.15em;background:currentColor;-webkit-mask:var(--pvx-warn) center/contain no-repeat;mask:var(--pvx-warn) center/contain no-repeat}
  .rp-vh{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;font-style:normal}
  #rp-toast.err::before{content:"";flex:0 0 auto;width:1.125rem;height:1.125rem;background:var(--pvx-warn-ink);-webkit-mask:var(--pvx-warn) center/contain no-repeat;mask:var(--pvx-warn) center/contain no-repeat}
  /* PVX-N602 - HIG Layout: subscriber rows wrap at any width and text size; the drawer floats on Mac and iPad (n230);
     the report button keeps clear of the safe areas and grows with its text */
  .rp-row.r{display:flex;flex-wrap:wrap;align-items:center;gap:6px} .rp-row.r input[data-k=email]{flex:1 1 14rem;min-width:0} .rp-row.r .rp-chk{flex:none}
  #rp-pill{height:auto;min-height:36px;right:calc(16px + env(safe-area-inset-right,0px));max-width:calc(100% - 32px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px))}
  #rp-pill span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:.5em 0}
  #rp{padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px)}
  @media (min-width:601px){
    #rp{top:calc(12px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px));width:min(440px,calc(100% - 24px));padding:0;border-radius:20px;border:1px solid var(--hair);overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.28)}
    #rp.wide{width:min(560px,calc(100% - 24px))} #rp .rp-b{padding-bottom:24px}
  }
  @media (pointer:coarse){ #rp-pill{min-height:44px} }
  /* while the floating drawer is open, a message sits over the drawer's column, not across its edge */
  @media (min-width:601px){
    body:has(#rp:not([hidden])) #rp-toast{left:auto;right:calc(12px + env(safe-area-inset-right,0px) + min(220px, 50% - 12px));transform:translateX(50%);max-width:min(408px, 100% - 56px)}
    body:has(#rp.wide:not([hidden])) #rp-toast{right:calc(12px + env(safe-area-inset-right,0px) + min(280px, 50% - 12px));max-width:min(528px, 100% - 56px)}
  }
  /* PVX-N602 - HIG Materials: the floating layer wears the suite's glass (n226); the scrim dims at one strength and never blurs */
  #rp-scrim{background:rgba(8,14,26,.42);-webkit-backdrop-filter:none;backdrop-filter:none}
  #rp-pill,#rp-toast{background:var(--pvx-glass-strong);color:var(--pvx-glass-ink);-webkit-backdrop-filter:var(--pvx-glass-blur);backdrop-filter:var(--pvx-glass-blur);border:1px solid var(--pvx-glass-edge);box-shadow:inset 0 1px 0 var(--pvx-glass-hi),var(--pvx-glass-shadow)}
  #rp-toast.err{box-shadow:inset 0 1px 0 var(--pvx-glass-hi),inset 4px 0 0 var(--pvx-warn-ink),var(--pvx-glass-shadow)}
  html.pvx-noblur #rp-pill,html.pvx-noblur #rp-toast{background:var(--pvx-glass-solid);-webkit-backdrop-filter:none;backdrop-filter:none}
  @supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){ #rp-pill,#rp-toast{background:var(--pvx-glass-solid)} }
  @media (prefers-reduced-transparency:reduce){ #rp-pill,#rp-toast{background:var(--pvx-glass-solid);-webkit-backdrop-filter:none;backdrop-filter:none} }
  @media (prefers-contrast:more){ #rp-pill,#rp-toast{background:var(--pvx-glass-solid);-webkit-backdrop-filter:none;backdrop-filter:none;border-color:var(--line)} }
  @media (forced-colors:active){ #rp-pill,#rp-toast{-webkit-backdrop-filter:none;backdrop-filter:none} .rp-warn,#rp-toast.err::before{background:CanvasText} }
  /* PVX-N603 - HIG Motion: the drawer shows where it comes from (0.3 s, once per opening); a message fades up (0.2 s).
     Both are usable as they appear. The entrance uses translate, so the message's centring transform is left alone. */
  @keyframes rp-n603-side{from{opacity:0;translate:24px 0}} @keyframes rp-n603-rise{from{opacity:0;translate:0 32px}}
  @keyframes rp-n603-msg{from{opacity:0;translate:0 8px}} @keyframes rp-n603-fade{from{opacity:0}}
  #rp.rp-open{animation:rp-n603-rise .3s cubic-bezier(.2,.8,.2,1)} #rp-scrim.rp-open{animation:rp-n603-fade .2s ease-out}
  @media (min-width:601px){ #rp.rp-open{animation-name:rp-n603-side} }
  #rp-toast:not([hidden]){animation:rp-n603-msg .2s cubic-bezier(.2,.8,.2,1)}
  @media (prefers-reduced-motion: reduce){ #rp.rp-open,#rp-toast:not([hidden]){animation:rp-n603-fade .15s ease-out} #rp-scrim.rp-open{animation-duration:.15s} }
  /* PVX-N603 - HIG SF Symbols: going back carries the back chevron, at its label's weight and size */
  .rp-back svg{width:1em;height:1em;margin:0 .3em 0 -.2em;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  /* PVX-N604 - HIG Typography: SF keeps its own tracking (n229). Controls grow with their text (minimum heights). */
  .rp-h h2,.rp-stat b{letter-spacing:0}
  .rp-btn{box-sizing:border-box;height:auto;min-height:36px;padding:.4em 13px;text-align:left} .rp-seg{flex-wrap:wrap;max-width:100%}
  .rp-seg button{height:auto;min-height:30px;padding:.3em 13px} .rp-row input,.rp-row select{box-sizing:border-box;height:auto;min-height:38px;padding:.35em 10px}
  @media (pointer:coarse){ .rp-btn,.rp-seg button,.rp-row input,.rp-row select{min-height:44px} }
  .rp-trends{grid-template-columns:repeat(auto-fill,minmax(9.375rem,1fr))} .rp-tbl th{vertical-align:bottom}
  /* the Weekly report button never cuts its text: it wraps, the week steps aside on iPhone (the report's heading has it),
     and like other bar text it stops growing at 20 pt */
  #rp-pill{font-size:min(0.8125rem,20px);line-height:1.25;text-align:left} #rp-pill b{font-weight:inherit}
  #rp-pill>span{white-space:normal;overflow:visible;text-overflow:clip;max-width:none}
  @media (max-width:560px){ #rp-pill .rp-pw{display:none} }
  /* larger text (125% and up): the heading scrolls with the report and Close stays put; a visit stacks its value under
     its name; stat pairs take the columns that fit */
  html.pvx-text-l #rp-in{display:block;overflow:auto;overscroll-behavior:contain} html.pvx-text-l #rp .rp-b{overflow:visible}
  html.pvx-text-l .rp-h{padding-right:70px}
  #rp-in{overflow-wrap:break-word}
  html.pvx-text-l .rp-x{position:absolute;top:calc(14px + env(safe-area-inset-top,0px));right:calc(14px + env(safe-area-inset-right,0px));z-index:2;box-shadow:0 0 0 6px var(--card)}
  @media (min-width:601px){ html.pvx-text-l .rp-x{top:14px;right:14px} }
  html.pvx-text-l .rp-stats{grid-template-columns:repeat(auto-fill,minmax(8rem,1fr))}
  html.pvx-text-l .rp-rec{grid-template-columns:auto minmax(0,1fr)} html.pvx-text-l .rp-rec .vl{grid-column:2;text-align:left} html.pvx-text-l .rp-rec .go{grid-column:2;justify-self:start}
  /* PVX-N604 - HIG Writing: an error sits under the row it is about, with the warning mark (never colour alone) */
  .rp-err{display:flex;align-items:flex-start;gap:.4em;margin:-2px 0 2px;color:var(--pvx-warn-ink);font-size:0.8125rem;font-weight:600}
  .rp-err::before{content:"";flex:none;width:1.1em;height:1.1em;margin-top:.1em;background:currentColor;-webkit-mask:var(--pvx-warn) center/contain no-repeat;mask:var(--pvx-warn) center/contain no-repeat}
  .rp-row [aria-invalid=true]{border-color:var(--pvx-warn-ink)} .rp-chk input[aria-invalid=true]{outline:2px solid var(--pvx-warn-ink);outline-offset:2px}
  /* PVX-N604 - HIG Charting data: the eight-week chart has its weeks under it and a key that follows the text size */
  .rp-big{margin:0} #rp .pt{fill:var(--accent)}
  .rp-ax{display:flex;justify-content:space-between;gap:12px;margin-top:6px;font-size:0.75rem;color:var(--ink2);font-variant-numeric:tabular-nums}
  .rp-lg{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:8px;font-size:0.8125rem} .rp-lg span{display:inline-flex;align-items:center;gap:6px}
  .rp-lg .k{flex:none;width:.875em;height:.875em} .rp-lg .k.band{border-radius:3px;background:var(--hair);box-shadow:inset 0 0 0 1px var(--line)}
  .rp-lg .k.dot{border-radius:50%;background:var(--accent)} .rp-lg .k.dot.un{background:#B25000}
  @media (prefers-contrast:more){ #rp .band{stroke:var(--ink2);stroke-width:1} .rp-lg .k.band{box-shadow:inset 0 0 0 1px var(--ink2)} .rp-lg .k.dot.un{background:#7A3500} }
  @media (forced-colors:active){ .rp-err::before{background:CanvasText} .rp-lg .k{forced-color-adjust:none} }
  /* PVX-N605 - HIG Entering data: a label above each of a commitment's fields; "Not saved yet" beside Save */
  .rp-row.c{align-items:end} .rp-row.c+.rp-row.c{margin-top:4px;padding-top:10px;border-top:1px solid var(--hair)}
  .rp-f{display:flex;flex-direction:column;gap:3px;min-width:0} .rp-f>span{font-size:0.75rem;font-weight:600;color:var(--ink2)}
  .rp-save{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px} .rp-dirty{font-size:0.8125rem;color:var(--ink2)} .rp-dirty[hidden]{display:none}
  /* PVX-N605 - HIG Collaboration and sharing: who the report goes to, beside the button that sends it */
  .rp-to{margin:-4px 0 12px;font-size:0.8125rem;color:var(--ink2)}
  .rp-link{border:0;background:none;padding:0;margin-left:.3em;color:var(--ink);font:600 0.8125rem var(--font);text-decoration:underline;text-underline-offset:2px;cursor:pointer}
  @media (pointer:coarse){ .rp-link{min-height:44px;min-width:44px;padding:0 6px} }
  /* PVX-N606 - HIG Feedback: a button that is fetching a file says so and can't be pressed twice */
  .rp-btn[aria-busy=true]{opacity:.75;cursor:progress}
  /* PVX-N607 - HIG Loading and Managing accounts: the panel while it loads; who is signed in, and Log out */
  .rp-wait{display:flex;align-items:center;gap:10px;margin:8px 0;color:var(--ink2)} .rp-wait .spin{flex:none;width:18px;height:18px}
  .rp-acct{margin-top:20px;padding-top:14px;border-top:1px solid var(--hair);display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
  .rp-acct>p:first-child{margin:0;flex:1 1 16rem;font-size:0.8125rem;color:var(--ink2);overflow-wrap:anywhere} .rp-acct>p:first-child b{color:var(--ink);font-weight:600}
  .rp-acct .rp-note{flex-basis:100%;margin:0}
  @media (prefers-reduced-motion:reduce){ *{transition:none!important} }`;
})();
