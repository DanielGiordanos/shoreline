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
  /* PVX-N612 (HIG Charts): figures as a screen reader should say them, units spelled out */
  function mins(m) { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60, p = (n, u) => n + ' ' + u + (n === 1 ? '' : 's');
    return h ? p(h, 'hour') + (r ? ' ' + p(r, 'minute') : '') : p(r, 'minute'); }
  function say(k, v) { if (v == null) return 'no figure';
    if (k === 'door-to-doctor' || k === 'p2-decision' || k === 'er-visit-length') return mins(v);
    if (k === 'icu-occupancy') return Math.round(v * 100) + ' percent'; return Number(v).toLocaleString(); }
  function sayRange(k, lo, hi) {   /* "14 to 18 minutes", "2 hours 50 minutes to 3 hours 10 minutes" */
    const a = say(k, lo), b = say(k, hi), u = b.replace(/^[\d,.]+ /, '');
    return /^[\d,.]+ (minutes?|percent)$/.test(a) && a.replace(/^[\d,.]+ /, '').replace(/s$/, '') === u.replace(/s$/, '') ? a.replace(/ .*$/, '') + ' to ' + b : a + ' to ' + b; }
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
      '<div id="rp-scrim" hidden></div><aside id="rp" hidden role="dialog" aria-modal="true" aria-labelledby="rp-kick" aria-describedby="rp-title"><div id="rp-in"></div></aside>' +
      '<div id="rp-toast" role="status" aria-live="polite" hidden><span></span><button type="button" class="rp-tx" aria-label="Close message">Close</button></div>' +
      '<p id="rp-printnote" hidden>' + PRINT_NOTE + '</p>');   /* PVX-N610: what a printed sheet says, in place of a blank page */
    swipe();   /* PVX-N624 */
    /* PVX-N600: messages wait while they're pointed at or focused; an error waits for Close */
    const tEl = $('rp-toast'); tEl.querySelector('.rp-tx').addEventListener('click', () => { tEl.hidden = true; toast.keep = false; tEl.classList.remove('keep'); clearTimeout(toast.t); });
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
    const p = $('rp'); if (e.key !== 'Tab' || !p || p.hidden || document.getElementById('pvx-ask')) return;   /* PVX-N622: an open alert keeps its own Tab */
    const f = [...p.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,[tabindex]:not([tabindex="-1"])')].filter(x => x.getClientRects().length);
    if (!f.length) return; const a = document.activeElement, i = f.indexOf(a);
    if (e.shiftKey && (i <= 0 || !p.contains(a))) { e.preventDefault(); e.stopImmediatePropagation(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === f.length - 1 || !p.contains(a))) { e.preventDefault(); e.stopImmediatePropagation(); f[0].focus(); }
  }, true);
  function back(on) { const st = document.querySelector('main.stage'), pl = $('rp-pill'); [st, pl].forEach(x => { if (x) x.inert = on; }); }
  function show(html, wide) { const p = $('rp'); if (!USER) return; setView(NEXT_VIEW || 'Weekly report'); NEXT_VIEW = null; p.classList.toggle('rp-open', p.hidden); $('rp-scrim').classList.toggle('rp-open', p.hidden); if (p.hidden) { const a = document.activeElement; OPENER = a && a !== document.body && !p.contains(a) ? a : null; } back(true); $('rp-in').innerHTML = html; p.classList.toggle('wide', !!wide); p.hidden = false; $('rp-scrim').hidden = false; const f = p.querySelector('[data-focus]') || p.querySelector('button'); if (f) f.focus(); }
  /* PVX-N615 (HIG Lists and tables): the way back from a visits list, a trend or an earlier week lands where you left.
     BACKTO is the week, service, link and scroll the report had when one of its links was followed; closing forgets it. */
  let BACKTO = null, SEGKEEP = null;   /* PVX-N616: SEGKEEP is the scroll kept across a service switch */
  function scrollers() { const p = $('rp'); return [p.querySelector('.rp-b'), $('rp-in'), p]; }
  /* PVX-N621 (HIG Search fields): an inline search above a long visits list */
  let QS = {};
  const QMIN = 8;
  const qnorm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const qhay = x => qnorm([x.pet, x.species, x.code, String(x.code || '').replace(/\D/g, ''), x.tri].filter(Boolean).join(' '));
  function qbar(n) {
    if (n <= QMIN) return '';
    return '<div class="rp-qbar" role="search"><label class="rp-q"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>' +
      '<span class="rp-vh">Search this list</span><input type="search" id="rp-q" placeholder="Pet name or visit ID" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-controls="rp-recs" aria-describedby="rp-qn">' +
      '<button type="button" class="rp-qx" aria-label="Clear search" title="Clear search (Esc)" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/></svg></button></label>' +
      '<span class="rp-vh" id="rp-qn" aria-live="polite"></span></div>';
  }
  function qempty(n) { return n > QMIN ? '<p class="rp-qe" hidden><span></span> <button type="button" class="rp-link rp-qc">Clear search</button></p>' : ''; }
  /* PVX-N624 (HIG Scroll views): bring something into view, scrolling no more than needed; at large text the pinned search
     covers the top of the drawer's scroll, so "in view" starts below it */
  function seen(el) {
    const p = $('rp'), b = p.querySelector('.rp-b');
    const sc = b && b.scrollHeight > b.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(b).overflowY) ? b : $('rp-in');
    const s = sc.getBoundingClientRect(), r = el.getBoundingClientRect(), bar = p.querySelector('.rp-qbar');
    const top = (bar && sc.contains(bar) ? Math.max(s.top, bar.getBoundingClientRect().bottom) : s.top) + 8;
    if (r.top < top) { const to = sc.scrollTop - (top - r.top); sc.scrollTop = to < 24 ? 0 : to; }
    else if (r.bottom > s.bottom) sc.scrollTop += Math.min(r.top - top, r.bottom - s.bottom + 8);
  }
  /* PVX-N624 (HIG Sheets): on an iPhone the report is a full-screen sheet, and it closes with a swipe down, from its
     heading or once it's scrolled to the top. It follows the finger; a long or quick swipe closes it, a short one
     springs back. Nothing typed is lost: the forms keep their drafts (n605). */
  function swipe() {
    const p = $('rp'), s = $('rp-scrim'), phone = matchMedia('(max-width:600px)'), still = matchMedia('(prefers-reduced-motion:reduce)');
    let y0 = 0, x0 = 0, t0 = 0, dy = 0, on = false, ok = false;
    const sc = () => { const b = p.querySelector('.rp-b'); return b && b.scrollHeight > b.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(b).overflowY) ? b : $('rp-in'); };
    const set = v => { p.style.transform = v ? 'translateY(' + v + 'px)' : ''; s.style.opacity = v ? String(Math.max(0, 1 - v / (p.offsetHeight || 1))) : ''; };
    p.addEventListener('touchstart', e => {
      on = false; ok = false; dy = 0;
      if (!phone.matches || p.hidden || !e.touches || e.touches.length !== 1 || $('pvx-ask')) return;
      const tg = e.target && e.target.closest ? e.target : null;
      if (tg && tg.closest('input,textarea,select,[contenteditable="true"],#rp-dlm,#rp-cbl')) return;
      ok = !!(tg && tg.closest('.rp-h')) || sc().scrollTop <= 0;
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; t0 = Date.now();
    }, { passive: true });
    p.addEventListener('touchmove', e => {
      if (!ok || !e.touches || !e.touches[0]) return;
      const y = e.touches[0].clientY - y0, x = e.touches[0].clientX - x0;
      if (!on) {
        if (Math.abs(y) < 8 && Math.abs(x) < 8) return;
        if (y > 0 && y > Math.abs(x)) { on = true; p.classList.add('rp-drag'); } else { ok = false; return; }
      }
      dy = Math.max(0, y); if (e.cancelable) e.preventDefault(); set(dy);
    }, { passive: false });
    const back = () => { p.classList.add('rp-back'); set(0); setTimeout(() => p.classList.remove('rp-back'), 260); };
    const end = cancel => {
      const was = on; on = false; ok = false; p.classList.remove('rp-drag'); if (!was) return;
      const quick = dy > 40 && dy / Math.max(1, Date.now() - t0) > 0.6;
      if (cancel || !(dy > Math.min(140, p.offsetHeight * 0.25) || quick)) return back();
      if (still.matches) { set(0); close(); return; }
      p.classList.add('rp-away');
      setTimeout(() => { close(); p.classList.remove('rp-away'); set(0); }, 200);
    };
    p.addEventListener('touchend', () => end(false));
    p.addEventListener('touchcancel', () => end(true));
  }
  /* PVX-N625 (HIG Combo boxes): the commitments' combo boxes. The likeliest choices come first: for We said, last week's
     commitments that weren't done, then earlier ones (each with its owner; what another row already says is left out);
     for Owner, the owners most recently used. Typing filters by the start of each word. The list wraps long entries,
     opens upward when there's no room below, and its keys are a combo box's: the arrows, Return, Esc (the list, not the
     report), Tab. Picking an earlier commitment fills its owner when Owner is empty. */
  let CB = null, CB_PICK = false;
  function cbChoices(input) {
    const k = input.dataset.k, wid = CUR && CUR._id, all = Object.keys(COMMIT).sort().reverse(), past = all.filter(x => !wid || x < wid);
    if (k === 'said') {
      const here = new Set([...document.querySelectorAll('#rp-commit [data-k=said]')].filter(x => x !== input).map(x => qnorm(x.value.trim())).filter(Boolean));
      const seen = new Set(), open = [], earlier = [];
      const add = (arr, said, owner) => { const t = String(said || '').trim(), n = qnorm(t); if (!t || seen.has(n) || here.has(n)) return; seen.add(n); arr.push({ v: t, o: String(owner || '').trim() }); };
      const done = new Set(((CUR && CUR.acts) || []).filter(a => /done/i.test(a[3] || '')).map(a => qnorm(String(a[0] || '').trim())));   /* this week's report has the last word on what got done */
      ((CUR && CUR.acts) || []).forEach(a => { if (!/done/i.test(a[3] || '')) add(open, a[0], a[1]); });
      if (past[0]) (COMMIT[past[0]] || []).forEach(c => { if (c.status !== 'Done' && !done.has(qnorm(String(c.said || '').trim()))) add(open, c.said, c.owner); });
      past.forEach(x => (COMMIT[x] || []).forEach(c => add(earlier, c.said, c.owner)));
      ((CUR && CUR.acts) || []).forEach(a => add(earlier, a[0], a[1]));
      return [['Not done last week', open], ['Earlier', earlier]];
    }
    const m = new Map(), put = (o, i) => { o = String(o || '').trim(); if (!o) return; const n = qnorm(o), s = m.get(n) || { v: o, i, c: 0 }; s.c++; m.set(n, s); };
    [...document.querySelectorAll('#rp-commit [data-k=owner]')].forEach(x => { if (x !== input) put(x.value, -1); });
    all.forEach((x, i) => (COMMIT[x] || []).forEach(c => put(c.owner, i)));
    ((CUR && CUR.acts) || []).forEach(a => put(a[1], all.length));
    return [['Owners so far', [...m.values()].sort((a, b) => a.i - b.i || b.c - a.c || a.v.localeCompare(b.v)).map(s => ({ v: s.v }))]];
  }
  function cbClose() {
    if (!CB) return; const { input, ul } = CB; CB = null;
    input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); input.removeAttribute('aria-controls');
    const w = input.closest('.rp-cb'); if (w) w.classList.remove('rp-cb-open'); ul.remove();
  }
  function cbOpen(input, all) {
    const q = all ? [] : qnorm(input.value).split(/\s+/).filter(Boolean);
    let left = 12;
    const groups = cbChoices(input).map(([h, xs]) => [h, xs.filter(x => { const ws = qnorm(x.v).split(/[\s·,\-\/()]+/); return q.every(t => ws.some(z => z.startsWith(t))); }).slice(0, Math.max(0, left)).map(x => (left--, x))]).filter(g => g[1].length);
    const flat = groups.reduce((a, g) => a.concat(g[1]), []);
    if (!flat.length || (!all && flat.length === 1 && qnorm(flat[0].v) === qnorm(input.value.trim()))) return cbClose();
    const w = input.closest('.rp-cb'); if (CB && CB.input !== input) cbClose();
    let ul = CB ? CB.ul : document.createElement('div');
    ul.id = 'rp-cbl'; ul.setAttribute('role', 'listbox'); ul.setAttribute('aria-label', input.dataset.k === 'said' ? 'Earlier commitments' : 'Owners so far');
    let n = 0;
    ul.innerHTML = groups.map((g, gi) => '<div role="group" aria-labelledby="rp-cbh' + gi + '"><div class="rp-cbh" id="rp-cbh' + gi + '" role="presentation">' + esc(g[0]) + '</div>' +
      g[1].map(x => '<div role="option" id="rp-cbo' + (n++) + '" aria-selected="false" data-v="' + esc(x.v) + '" data-o="' + esc(x.o || '') + '">' + esc(x.v) + (x.o ? '<span class="o">' + esc(x.o) + '</span>' : '') + '</div>').join('') + '</div>').join('');
    if (!CB) { w.appendChild(ul); w.classList.add('rp-cb-open'); input.setAttribute('aria-expanded', 'true'); input.setAttribute('aria-controls', 'rp-cbl'); }
    CB = { input, ul, opts: [...ul.querySelectorAll('[role=option]')], i: -1 }; input.removeAttribute('aria-activedescendant');
    ul.classList.remove('up');
    const b = ul.closest('.rp-b'), sc = b && b.scrollHeight > b.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(b).overflowY) ? b : $('rp-in');
    const r = input.getBoundingClientRect(), s = sc.getBoundingClientRect(), below = s.bottom - r.bottom, above = r.top - s.top;
    if (below < ul.offsetHeight + 8 && above > below) ul.classList.add('up');
  }
  function cbMove(d) {
    if (!CB) return; const o = CB.opts; if (!o.length) return;
    CB.i = CB.i < 0 ? (d > 0 ? 0 : o.length - 1) : (CB.i + d + o.length) % o.length;
    o.forEach((x, j) => { x.classList.toggle('on', j === CB.i); x.setAttribute('aria-selected', j === CB.i ? 'true' : 'false'); });
    CB.input.setAttribute('aria-activedescendant', o[CB.i].id); o[CB.i].scrollIntoView({ block: 'nearest' });
  }
  function cbPick(opt) {
    if (!CB || !opt) return; const input = CB.input, v = opt.dataset.v, o = opt.dataset.o;
    CB_PICK = true; input.value = v; input.dispatchEvent(new Event('input', { bubbles: true }));
    if (input.dataset.k === 'said' && o) { const ow = input.closest('.rp-row').querySelector('[data-k=owner]'); if (ow && !ow.value.trim()) { ow.value = o; ow.dispatchEvent(new Event('input', { bubbles: true })); } }
    CB_PICK = false; cbClose(); input.focus();
  }
  document.addEventListener('input', e => { const t = e.target; if (CB_PICK || !t.matches || !t.matches('#rp .rp-cb > input') || document.activeElement !== t) return; cbOpen(t, false); });
  document.addEventListener('keydown', e => {
    const t = e.target; if (!t.matches || !t.matches('#rp .rp-cb > input')) return;
    const open = CB && CB.input === t;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) { cbOpen(t, !t.value.trim() || e.altKey); if (CB && !e.altKey) cbMove(e.key === 'ArrowDown' ? 1 : -1); } else cbMove(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Enter' && open && CB.i >= 0) { e.preventDefault(); e.stopPropagation(); cbPick(CB.opts[CB.i]); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); cbClose(); }
    else if (e.key === 'Tab' && open) cbClose();
  });
  document.addEventListener('focusin', e => { const t = e.target;
    if (CB && t !== CB.input && !CB.ul.contains(t)) cbClose();
    if (t.matches && t.matches('#rp .rp-cb > input') && !t.value.trim() && matchMedia('(pointer:coarse)').matches) setTimeout(() => { if (document.activeElement === t && !t.value.trim()) cbOpen(t, true); }, 0);
  });
  document.addEventListener('pointerdown', e => {
    const t = e.target; if (!t.closest) return;
    const opt = t.closest('#rp-cbl [role=option]'); if (opt || t.closest('#rp-cbl')) { e.preventDefault(); if (opt) cbPick(opt); return; }
    const x = t.closest('#rp .rp-cbx'); if (x) { e.preventDefault(); const i = x.parentNode.querySelector('input'); if (CB && CB.input === i) cbClose(); else { i.focus(); cbOpen(i, true); } return; }
    if (CB && t !== CB.input) cbClose();
  }, true);
  addEventListener('resize', () => cbClose());
  function wireQ(key, n) {
    const p = $('rp'), f = p.querySelector('#rp-q'); if (!f) return;
    const x = p.querySelector('.rp-qx'), rows = [...p.querySelectorAll('#rp-recs > li')], sub = p.querySelector('.rp-h p'), sub0 = sub ? sub.textContent : '', live = p.querySelector('#rp-qn'), none = p.querySelector('.rp-qe');
    let t = 0, last = QS[key] || '';
    const run = (say) => {
      const v = f.value, toks = qnorm(v).split(/\s+/).filter(Boolean); QS[key] = v; x.hidden = !v;
      let shown = 0;
      rows.forEach(li => { const words = li.dataset.q.split(/[\s·,-]+/), ok = toks.every(k => words.some(w => w.startsWith(k)) || (/^\d+$/.test(k) && li.dataset.q.includes(k))); li.hidden = !ok; if (ok) shown++; });
      if (sub) sub.textContent = toks.length && shown < n ? sub0.replace(/^\d+ shown/, shown + ' of ' + n + ' shown') : sub0;
      none.hidden = !!shown || !toks.length; if (!none.hidden) none.firstChild.textContent = 'No visits match “' + v.trim() + '”.';
      if (say && v !== last) { const li = rows.find(r => !r.hidden); if (li) seen(li); } last = v;   /* PVX-N624 */
      clearTimeout(t); if (say) t = setTimeout(() => { live.textContent = toks.length ? (shown ? (shown < n ? shown + ' of ' + n : 'All ' + n) + ' visits shown.' : 'No visits match.') : ''; }, 500);
    };
    const clear = () => { f.value = ''; run(true); f.focus(); };
    f.addEventListener('input', () => run(true));
    f.addEventListener('keydown', e => { if (e.key === 'Escape' && f.value) { e.preventDefault(); e.stopPropagation(); clear(); } else if (e.key === 'Enter') e.preventDefault(); });
    x.addEventListener('click', clear); none.querySelector('.rp-qc').addEventListener('click', clear);
    if (QS[key]) { f.value = QS[key]; run(false); }
  }
  addEventListener('keydown', e => {   /* ⌘F / Ctrl+F finds in the list; a second one, from the field, is the browser's Find */
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key !== 'f' && e.key !== 'F')) return;
    const f = $('rp') && !$('rp').hidden && $('rp').querySelector('#rp-q'); if (!f || document.activeElement === f) return;
    e.preventDefault(); f.focus(); f.select();
  }, true);
  function close() { BACKTO = null; SEGKEEP = null; NEXT_VIEW = null; setView(''); QS = {}; const was = !$('rp').hidden; $('rp').hidden = true; $('rp-scrim').hidden = true; back(false); if (was) { const t = OPENER && OPENER.isConnected && !OPENER.hidden ? OPENER : ($('rp-pill').hidden ? document.getElementById('gridcraft_canvas') : $('rp-pill')); OPENER = null; if (t && t.focus) setTimeout(() => t.focus(), 0); } if (/^#(report|visits|trend)\//.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); }
  /* PVX-N600: a success is a status that stays 4 s; an error ("Not saved", "That didn't work", a file that isn't ready, a missing
     email) is an alert that stays until Close. */
  const ERR = /^(Not saved|That file isn’t ready|Grid can’t|Add at least one|Save who|The (workbook|file|review) )/;
  function toast(t, kind, keep) {
    const el = $('rp-toast'), err = kind === 'error' || (kind == null && ERR.test(t));   /* PVX-N606: kind 'ok' is always a status */
    toast.keep = !!keep; el.classList.toggle('keep', toast.keep);   /* PVX-N608: a note that stays until it's closed */
    el.hidden = true; el.querySelector('span').textContent = t; el.classList.toggle('err', err);
    el.setAttribute('role', err ? 'alert' : 'status'); el.setAttribute('aria-live', err ? 'assertive' : 'polite');
    el.hidden = false; clearTimeout(toast.t); toast.err = err; toast.arm();
  }
  toast.arm = function () { const el = $('rp-toast'); clearTimeout(toast.t); if (toast.err || toast.keep || el.dataset.hold) return;
    if (document.hidden) return;   /* PVX-N608 (HIG Multitasking): its 4 s start when the person is back */
    toast.t = setTimeout(() => { el.hidden = true; }, 4000); };
  /* PVX-N608 (HIG Multitasking, Managing notifications): while Grid is in a background tab, its title says how the send
     went. No system notification and no permission prompt; coming back puts the title back. */
  const TITLE0 = document.title;
  /* PVX-N620 (HIG Toolbars): the window names what's on screen, before the app's name */
  let VIEW = '', NEXT_VIEW = null;
  const baseTitle = () => VIEW ? VIEW + ' · ' + TITLE0 : TITLE0;
  function setView(t) { VIEW = t || ''; if (!document.hidden) document.title = baseTitle(); }
  function away(what) {
    if (what && document.hidden) document.title = what + ' · ' + TITLE0;
    else if (!what && document.title !== baseTitle()) document.title = baseTitle();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    away(null); const el = document.getElementById('rp-toast'); if (el && !el.hidden) toast.arm();
  });
  /* PVX-N608 (HIG Multitasking): the engine keeps one draft per workbook name on this device, shared by every Grid tab,
     so a second tab says so, in both tabs */
  /* PVX-N610 (HIG Printing): ⌘P / Ctrl+P is the browser's print, and the engine's canvas prints blank. With the report
     open it prints the report (see the print styles); on the sheet, Grid says how to print instead of a blank page.
     Take this out when the engine's own Print works in the browser. */
  const PRINT_NOTE = 'Grid can’t print a workbook from the browser yet. Choose Export as PDF… in the workbook’s menu (its name, top left), then print the PDF.';
  /* PVX-N620 (HIG The menu bar): ⌘S in the report saves the form with unsaved typing, never the browser's Save Page */
  addEventListener('keydown', e => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key !== 's' && e.key !== 'S')) return;
    if (!USER || !$('rp') || $('rp').hidden) return;
    e.preventDefault();
    const forms = [...$('rp').querySelectorAll('#rp-commit, #rp-recip')].filter(f => { const d = f.querySelector('.rp-dirty'); return d && !d.hidden; });
    const here = forms.find(f => f.contains(document.activeElement)) || forms[0];
    if (here) {
      const a = document.activeElement, id = here.id, inField = a && here.contains(a) && a.matches('input, textarea, select');
      const row = inField ? [...here.querySelectorAll('.rp-row')].indexOf(a.closest('.rp-row')) : -1, k = inField ? a.dataset.k : null, at = inField && a.selectionStart != null ? a.selectionStart : null;
      here.querySelector('[data-save]').click();
      if (inField && k) { let n = 0; const back = () => {   /* the form redraws once saved: typing goes on where it was */
        const f = $(id), d = f && f.querySelector('.rp-dirty'), r = f && f.querySelectorAll('.rp-row')[row], i = r && r.querySelector('[data-k="' + k + '"]');
        if (d && d.hidden && i) { if (document.activeElement !== i && (!document.activeElement || !document.activeElement.matches('input, textarea, select'))) { i.focus(); if (at != null && i.setSelectionRange) try { i.setSelectionRange(at, at); } catch (_) {} } return; }
        if (++n < 60) setTimeout(back, 50); }; setTimeout(back, 0); }
    }
    else toast('Everything is saved.', 'ok');
  }, true);
  addEventListener('keydown', e => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key !== 'p' && e.key !== 'P')) return;
    if (!USER || !$('rp') || !$('rp').hidden) return;
    e.preventDefault(); toast(PRINT_NOTE, 'ok', true);
  }, true);
  let TABS = null;
  function tabs() {
    if (TABS || typeof BroadcastChannel !== 'function') return;
    const me = Math.random().toString(36).slice(2); let told = false;
    const tell = () => { if (told || !USER || !$('rp-toast')) return; told = true;
      { const w = (matchMedia('(display-mode: standalone)').matches || navigator.standalone) ? 'window' : 'tab';   /* PVX-N624 (HIG Windows): an installed Grid has windows */
      toast('Grid is open in another ' + w + ' too. Each workbook keeps one draft on this device, so edit in one ' + w + ' at a time.', 'ok', true); } };
    try { TABS = new BroadcastChannel('pravix-grid'); } catch (e) { return; }
    TABS.onmessage = e => { const m = e.data || {}; if (!m.id || m.id === me) return;
      if (m.t === 'hello') { TABS.postMessage({ t: 'here', id: me }); tell(); } else if (m.t === 'here') tell(); };
    TABS.postMessage({ t: 'hello', id: me });
  }
  function head(kicker, title, sub) {   /* PVX-N623: the report is named "Weekly report"; a visits list or a trend by its own title */
    const pp = $('rp'); if (pp) { const r = /^Weekly report/.test(kicker); pp.setAttribute('aria-labelledby', r ? 'rp-kick' : 'rp-title'); pp.setAttribute('aria-describedby', r ? 'rp-title' : 'rp-kick'); }
    return '<div class="rp-h"><div><div class="rp-k" id="rp-kick">' + esc(kicker) + '</div><h2 id="rp-title">' + esc(title) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div><button type="button" class="rp-x" aria-label="Close" title="Back to the sheet (Esc)" onclick="window.__rpClose()"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button></div>'; }
  window.__rpClose = close; window.__rpSay = toast;   /* PVX-N605: the page's drop handler says what happened */
  function pill() {
    const w = WEEKS[0], b = $('rp-pill'); if (!w) { b.hidden = true; return; }
    const st = STATUS[w.status] || ['', '']; b.hidden = false; b.dataset.tone = st[1];
    b.querySelector('span').innerHTML = 'Weekly report<b class="rp-pw"> · ' + esc(w.labels ? w.labels.short : w._id) + '</b>' + (st[0] ? ' · ' + esc(st[0]) : '');   /* PVX-N604 */
    b.title = 'Open the report for ' + (w.labels ? w.labels.short : w._id);   /* PVX-N609 (HIG Offering help): what pressing it does */
  }

  /* ───────── #report/<week>[/<service>] ───────── */
  async function showReport(id, svc) {
    const w = id ? await week(id) : WEEKS[0];
    if (!w) return show(head('Weekly report', 'No report yet', 'The first one is built on Monday at 5:30 AM from the week before.') + '<div class="rp-b"></div>');
    const bk = BACKTO && BACKTO.id === w._id ? BACKTO : null;   /* PVX-N615: "The whole report" keeps the service you were reading */
    CUR = w; svc = SERVICES.includes(svc) ? svc : (bk ? bk.svc : 'ER'); SVC = svc; watch(w._id);
    const S = (w.services || {})[svc];
    const flag = w.flag_line || ['', ''];
    const html = head('Weekly report · ' + (w.labels ? w.labels.long : w._id), w.verdict || '', '') +
      '<div class="rp-b">' +
      '<div id="rp-state">' + stateHtml(w) + '</div>' +
      /* PVX-N616 (HIG Tab views): the switch sits on the edge of the card it changes, and a stat opens its own list */
      '<section class="rp-svc" id="rp-svc-card" aria-labelledby="rp-svc-h"><div class="rp-svc-top"><div class="rp-k acc">This week in</div>' +
      '<div class="rp-seg" role="group" aria-label="Service">' + SERVICES.map(s => '<button type="button" data-svc="' + s + '" aria-controls="rp-svc-card" aria-pressed="' + (s === svc) + '">' + s + '</button>').join('') + '</div></div>' +
      '<h3 id="rp-svc-h">' + esc(S ? S.name : SVC_NAME[svc]) + '</h3>' + (S ? '<div class="rp-stats">' +
        S.stats.map((x, i) => { const k = statList(svc, x, i), inner = '<b class="' + (x[2] ? 'focus' : '') + '">' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span>';
          return k ? '<a class="rp-stat" href="#visits/' + w._id + '/' + k + '">' + inner + '</a>' : '<div class="rp-stat">' + inner + '</div>'; }).join('') + '</div>'
        : '<p class="rp-note">No figures for ' + esc(SVC_NAME[svc]) + ' this week.</p>') + '</section>' +
      '<a class="rp-flag' + (flag[0] ? '' : ' calm') + '" href="#trend/' + ((w.flags || [])[0] || 'patients') + '"><b>' + esc(flag[0]) + '</b> ' + esc(flag[1]) + '</a>' +
      '<h4>Worth a look</h4><ul class="rp-list" role="list">' + (w.looks || []).map(x => '<li><i class="sev ' + esc(x[0]) + '"></i><span><b>' + esc(x[1]) + ':</b> ' + esc(x[2]) + '</span></li>').join('') + '</ul>' +
      '<h4>Last 8 weeks</h4><p class="rp-note">The shaded band is each figure’s usual range: its lowest to its highest over the seven weeks before.</p><div class="rp-trends">' + H8.filter(k => k !== 'left-before-seen').map(k => trendTile(w, k)).join('') + '</div>' +
      '<h4>Last week we said · this week we saw</h4><ul class="rp-list" role="list">' + ((w.acts || []).length ? w.acts.map(a => '<li><i class="sev ' + (/Done/.test(a[3]) ? 'ok' : /progress/.test(a[3]) ? 'p2' : 'acc') + '"></i><span><b>' + esc(a[0]) + '</b>' + (a[2] ? ' → ' + esc(a[2]) : '') + ' <em>' + esc(String(a[3]).replace('●', '').trim()) + '</em></span></li>').join('') : '<li class="mute">Nothing was recorded at last week’s huddle.</li>') + '</ul>' +
      '<div id="rp-forms">' + commitmentsForm(w) + recipientsForm() + '</div>' +
      ((w.missing || []).length ? '<h4>Not recorded yet</h4><ul class="rp-list mute" role="list">' + w.missing.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>' : '') +
      (WEEKS.some(x => x._id !== w._id) ? '<h4>Earlier weeks</h4>' : '') + '<ul class="rp-weeks" role="list">' + WEEKS.filter(x => x._id !== w._id).map(x => '<li><a href="#report/' + x._id + '"><b>' + esc(x.labels ? x.labels.short : x._id) + '</b><span>' + esc((STATUS[x.status] || ['—'])[0]) + '</span><svg class="rp-chev" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg></a></li>').join('') + '</ul>' +
      '<p class="rp-foot">Figures only. Pet names and visit IDs open here for signed-in staff; owner details never reach Grid.</p>' +
      '<div class="rp-acct"><p>Signed in as <b>' + esc(nameOf(USER)) + '</b> · ' + esc(USER.email) + '</p><button type="button" class="rp-btn" data-logout>Log out</button><p class="rp-note">Logging out signs you out of every Pravix app in this browser.</p></div></div>';
    NEXT_VIEW = 'Weekly report' + (w.labels && w.labels.short ? ', ' + w.labels.short : '');   /* PVX-N620 */
    show(html, true);
    const p = $('rp');
    p.querySelectorAll('.rp-seg button').forEach(b => b.addEventListener('click', () => { if (b.dataset.svc === svc) return; SEGKEEP = scrollers().map(s => s ? s.scrollTop : 0); location.hash = '#report/' + w._id + '/' + b.dataset.svc; }));
    if (SEGKEEP) {   /* PVX-N616: the same place, the focus on the service just chosen */
      const t = SEGKEEP; SEGKEEP = null; const sc = scrollers(); t.forEach((v, i) => { if (sc[i]) sc[i].scrollTop = v; });
      const sb = p.querySelector('.rp-seg [aria-pressed=true]'); if (sb) sb.focus({ preventScroll: true });
    }
    wireState(w);
    wireForms(w);
    p.querySelector('[data-logout]').addEventListener('click', logOut);
    /* PVX-N615: remember the place when a link leads on; on the way back, the same place, the focus on the link, a brief mark */
    p.querySelector('.rp-b').addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href^="#visits/"], a[href^="#trend/"], a[href^="#report/"]');
      if (a) BACKTO = { id: w._id, svc, href: a.getAttribute('href'), tops: scrollers().map(s => s ? s.scrollTop : 0) };
    }, true);
    if (bk && bk.svc === svc) {
      BACKTO = null;
      const sc = scrollers(); bk.tops.forEach((t, i) => { if (sc[i]) sc[i].scrollTop = t; });
      const a = [...p.querySelectorAll('.rp-b a')].find(x => x.getAttribute('href') === bk.href);
      if (a) {
        a.focus({ preventScroll: true });
        const r = a.getBoundingClientRect(), v = (sc[0] || p).getBoundingClientRect();
        if (r.top < v.top || r.bottom > v.bottom) a.scrollIntoView({ block: 'center' });
        a.classList.add('rp-was'); setTimeout(() => a.classList.remove('rp-was'), 1400);
      }
    }
  }
  /* PVX-N622 (HIG Alerts): Grid's own alert, in place of the browser's confirm(): a title that says what's happening, a
     short message, Cancel on the leading side and the action, named for what it does, on the trailing side. */
  function ask(o) {
    return new Promise(done => {
      const was = document.activeElement, prev = [];
      const sc = document.createElement('div'); sc.id = 'pvx-ask-scrim';
      const d = document.createElement('div'); d.id = 'pvx-ask'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true');
      d.setAttribute('aria-labelledby', 'pvx-ask-t'); if (o.msg) d.setAttribute('aria-describedby', 'pvx-ask-m'); d.tabIndex = -1;
      d.innerHTML = '<h2 id="pvx-ask-t">' + esc(o.title) + '</h2>' + (o.msg ? '<div id="pvx-ask-m">' + [].concat(o.msg).map(p => '<p>' + esc(p) + '</p>').join('') + '</div>' : '') +
        '<div class="pvx-ask-b"><button type="button" data-a="0">' + esc(o.cancel || 'Cancel') + '</button><button type="button" data-a="1"' + (o.danger ? ' class="danger"' : ' class="def"') + '>' + esc(o.ok) + '</button></div>';
      [document.querySelector('main.stage'), $('rp-pill'), $('rp'), $('rp-scrim'), $('rp-toast'), document.getElementById('gate')].forEach(x => { if (x && !x.inert) { x.inert = true; prev.push(x); } });
      document.body.append(sc, d);
      const end = v => { removeEventListener('keydown', key, true); prev.forEach(x => { x.inert = false; }); sc.remove(); d.remove(); if (was && was.isConnected && was.focus) try { was.focus({ preventScroll: true }); } catch (_) {} done(v); };
      const key = e => {
        if (e.key === 'Escape' || ((e.metaKey || e.ctrlKey) && e.key === '.')) { e.preventDefault(); e.stopPropagation(); return end(false); }
        if (e.key === 'Tab') { const b = [...d.querySelectorAll('button')], i = b.indexOf(document.activeElement); e.preventDefault(); b[i < 0 ? (e.shiftKey ? b.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); }
        else if (e.key === 'Enter' && document.activeElement === d) e.preventDefault();
        e.stopPropagation();
      };
      addEventListener('keydown', key, true);
      d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) end(b.dataset.a === '1'); });
      sc.addEventListener('pointerdown', e => e.preventDefault());
      (o.danger ? d : d.querySelector('.def')).focus({ preventScroll: true });
    });
  }
  window.__pvxAsk = ask;
  /* PVX-N607 (HIG Managing accounts): Grid has no top bar, so the report says who is signed in and logs out. Unsaved work
     is named before it goes. */
  async function logOut() {
    const left = [];
    if (window.__gridDirty) left.push('the workbook’s changes haven’t been downloaded (Grid keeps a draft on this device)');
    if (DRAFT.recip || Object.keys(DRAFT.commit).length) left.push('what you typed in the report isn’t saved and will be lost');
    if (left.length && !(await ask({ title: 'Log out with unsaved changes?', msg: left.map(s => s.charAt(0).toUpperCase() + s.slice(1) + '.'), ok: 'Log out', danger: true }))) return;   /* PVX-N622 */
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
        /* PVX-N619 (HIG Pull-down buttons): three or more downloads are one Download menu; two stay buttons */
        (w.status === 'sent'
          ? '<span class="rp-dlw"><button type="button" class="rp-btn rp-dl" data-menu aria-haspopup="menu" aria-expanded="false" aria-controls="rp-dlm" title="Download the workbook or a service’s PDF"><span class="rp-dl-l">Download</span>' + CHEV_DOWN + '</button>' +
            '<div class="rp-menu" id="rp-dlm" role="menu" aria-label="Download" hidden>' +
              '<button type="button" class="rp-mi" role="menuitem" tabindex="-1" data-act="xlsx">Workbook (.xlsx)</button>' +
              SERVICES.map(s => '<button type="button" class="rp-mi" role="menuitem" tabindex="-1" data-act="pdf" data-svc="' + s + '">' + s + ' PDF</button>').join('') +
            '</div></span>'
          : '<button type="button" class="rp-btn" data-act="xlsx" title="Download the workbook">Download .xlsx</button><button type="button" class="rp-btn" data-act="draft">Download draft ER PDF</button>') +
        '<button type="button" class="rp-btn" data-act="print" title="Print a paper copy of this report">Print…</button>' +   /* PVX-N610 (HIG Printing) */
        (w.status === 'ready' ? '<button type="button" class="rp-btn ok" data-act="review">Mark reviewed…</button>' : '') +
        (w.status === 'reviewed' ? '<button type="button" class="rp-btn" data-act="unreview">Undo review</button>' : '') +
      '</div>' +
      (w.status === 'sent' ? '' : '<p class="rp-to" id="rp-to"><span>' + esc(toLine()) + '</span> <button type="button" class="rp-link" data-act="who" aria-label="Change who gets the report">Change</button></p>');
  }
  const CHEV_DOWN = '<svg class="rp-chevd" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9.5 12 15.5 18 9.5"/></svg>';   /* PVX-N619: chevron.down */
  function wireState(w) {
    const s = $('rp').querySelector('#rp-state'); if (!s) return;
    s.querySelectorAll('[data-act]:not([role=menuitem])').forEach(b => b.addEventListener('click', () => act(b.dataset.act, w, b.dataset.svc || SVC, b)));
    wireMenus(s, w);   /* PVX-N619 */
  }
  /* PVX-N619 (HIG Pull-down buttons): a menu button. Click, Return, Space or the arrows open it on the first (or, with
     the up arrow, the last) item; the arrows, Home and End move; Esc closes it and returns to the button without closing
     the report; Tab or a click outside closes it. A chosen item runs its action on the menu button. */
  function wireMenus(root, w) {
    root.querySelectorAll('[data-menu]').forEach(mb => {
      const m = root.querySelector('#' + mb.getAttribute('aria-controls')); if (!m) return;
      const items = () => [...m.querySelectorAll('[role=menuitem]')];
      const outside = e => { if (!m.contains(e.target) && !mb.contains(e.target)) shut(false); };
      /* PVX-N623 (HIG Popovers): a menu that would lose its button closes, and the focus goes back to the button */
      const away = e => { if (e.type === 'scroll' && e.target && e.target.nodeType === 1 && m.contains(e.target)) return; const inside = m.contains(document.activeElement); shut(false); if (inside) try { mb.focus({ preventScroll: true }); } catch (_) {} };
      const awayVis = () => { if (document.hidden) away({ type: 'hide' }); };
      function shut(refocus) { if (m.hidden) return; m.hidden = true; mb.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', outside, true);
        document.removeEventListener('scroll', away, true); removeEventListener('resize', away); removeEventListener('blur', away); document.removeEventListener('visibilitychange', awayVis); if (refocus) mb.focus(); }
      function open(last) {
        if (mb.getAttribute('aria-busy') === 'true') return;
        m.hidden = false; m.classList.remove('up'); mb.setAttribute('aria-expanded', 'true');
        const r = m.getBoundingClientRect(), box = ($('rp').querySelector('.rp-b') || $('rp')).getBoundingClientRect();
        if (r.bottom > Math.min(innerHeight, box.bottom) - 8 && r.height + 8 < mb.getBoundingClientRect().top - box.top) m.classList.add('up');
        const it = items(); (last ? it[it.length - 1] : it[0]).focus({ preventScroll: true });
        document.addEventListener('pointerdown', outside, true);
        setTimeout(() => { if (m.hidden) return; document.addEventListener('scroll', away, true); addEventListener('resize', away); addEventListener('blur', away); document.addEventListener('visibilitychange', awayVis); }, 0);   /* PVX-N623 */
      }
      mb.addEventListener('click', () => { if (m.hidden) open(false); else shut(true); });
      mb.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(e.key === 'ArrowUp'); } });
      m.addEventListener('keydown', e => {
        const it = items(), i = it.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); it[(i + 1) % it.length].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); it[(i - 1 + it.length) % it.length].focus(); }
        else if (e.key === 'Home') { e.preventDefault(); it[0].focus(); }
        else if (e.key === 'End') { e.preventDefault(); it[it.length - 1].focus(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(true); }
        else if (e.key === 'Tab') shut(false);
      });
      items().forEach(it => it.addEventListener('click', () => { shut(true); act(it.dataset.act, w, it.dataset.svc || SVC, mb); }));
    });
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
    if (w.status === 'sending') { toast('Sending the report now.', 'ok'); away('Sending…'); }
    else if (w.status === 'sent') { const n = ((w.sent && w.sent.emails) || []).length; toast('Sent. ' + n + ' email' + (n === 1 ? '' : 's') + ' went out' + (w.sent && w.sent.at ? ' at ' + hhmm(w.sent.at) : '') + '.', 'ok'); away('Sent'); }
    else if (was === 'sending' && w.status === 'reviewed') { toast('The report didn’t go out. Grid tries again at the next send run.', 'error'); away('Not sent'); }
  }
  /* PVX-N606 (HIG Feedback): opening a workbook over one with changes that haven't been downloaded asks first */
  window.__gridMayReplace = function (what) {   /* PVX-N622: Grid's alert; answers with a promise */
    if (!window.__gridDirty) return Promise.resolve(true);
    return ask({ title: 'Replace the workbook you’re editing?', msg: ['Opening ' + what + ' takes its place. Its changes haven’t been downloaded; Grid keeps a draft on this device and offers it the next time Grid opens.', 'To keep a copy now, choose Cancel and download it first.'], ok: 'Open' });
  };

  function trendTile(w, k) {
    const H = w.history || {}, h = (H[k] || []).slice(), cur = (H.this || [])[H8.indexOf(k)], T = TREND[k];
    if (cur == null && h.every(v => v == null)) return '';
    const flagged = (w.flags || []).includes(k);
    const prev = h.filter(v => v != null);   /* PVX-N612: what VoiceOver says for the card */
    const name = T[0].replace(' → ', ' to ') + ': ' + (cur == null ? 'no figure this week' : say(k, cur) + ' this week') +
      (prev.length >= 2 ? ', ' + (flagged ? 'outside the' : '') + (flagged ? ' usual range of ' : 'usual range ') + sayRange(k, Math.min(...prev), Math.max(...prev)) + ' over the ' + prev.length + ' weeks before' : '') + '. Opens the last 8 weeks.';
    return '<a class="rp-tt' + (flagged ? ' un' : '') + '" href="#trend/' + k + '/' + w._id + '" aria-label="' + esc(name) + '"><span>' + (flagged ? '<i class="rp-warn" aria-hidden="true"></i><em class="rp-vh">Outside the usual range: </em>' : '') + esc(T[0]) + '</span><b>' + esc(cur == null ? '—' : T[1](cur)) + '</b>' + spark(h.concat([cur]), 120, 30, flagged) + '</a>';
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
  let CBN = 0;
  function cbField(k, ph, v, lab, tip) {
    return '<span class="rp-cb"><input role="combobox" aria-autocomplete="list" aria-expanded="false" aria-labelledby="' + lab + '" autocomplete="off" data-k="' + k + '" placeholder="' + ph + '" enterkeyhint="next" value="' + esc(v || '') + '">' +
      '<button type="button" class="rp-cbx" tabindex="-1" aria-hidden="true" title="' + tip + '"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span>';
  }
  function commitRow(c) {
    const n = ++CBN;   /* PVX-N625 (HIG Combo boxes): We said and Owner suggest what the team has used before */
    return '<div class="rp-row c"><label class="rp-f"><span id="rp-cbs' + n + '">We said</span>' + cbField('said', 'What the team will try', c.said, 'rp-cbs' + n, 'See earlier commitments') + '</label>' +
      '<label class="rp-f"><span id="rp-cbw' + n + '">Owner</span>' + cbField('owner', 'Who', c.owner, 'rp-cbw' + n, 'See owners') + '</label>' +
      '<label class="rp-f"><span>This week we saw</span><input placeholder="Optional" data-k="saw" enterkeyhint="done" value="' + esc(c.saw || '') + '"></label>' +
      '<label class="rp-f"><span>Status</span><select data-k="status">' + ['New', 'In progress', 'Done'].map(s => '<option' + ((c.status || 'New') === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label></div>';
  }
  function recipRow(r) {
    return '<div class="rp-row r"><input type="email" aria-label="Email" placeholder="name@vca.com" data-k="email" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="next" value="' + esc(r.email || '') + '">' +
      SERVICES.map(s => '<label class="rp-chk"><input type="checkbox" data-s="' + s + '"' + ((r.services || []).includes(s) ? ' checked' : '') + '>' + s + '</label>').join('') + '</div>';
  }
  /* PVX-N611 (HIG Undo and redo): what each form held before its last save, so the save can be undone */
  let PREV = { commit: {}, recip: null };
  function saveBar(what, label, dirty, undoable) { return '<div class="rp-save"><button type="button" class="rp-btn" data-save="' + what + '">' + label + '</button><span class="rp-dirty" role="status"' + (dirty ? '' : ' hidden') + '>Not saved yet</span>' +
    '<button type="button" class="rp-link" data-revert="' + what + '"' + (dirty ? '' : ' hidden') + '>Undo changes</button>' +
    (undoable && !dirty ? '<span class="rp-saved">Saved</span><button type="button" class="rp-link" data-unsave="' + what + '">Undo save</button>' : '') + '</div>'; }
  function commitmentsForm(w) {
    const d = DRAFT.commit[w._id], rows = (d || COMMIT[w._id] || []).filter(c => c.said || c.owner || c.saw).concat([{}]).slice(0, 4);
    return '<h4>This huddle’s commitments</h4><p class="rp-note">What the team agrees to try this week, up to four. Next Monday’s report checks them in “Last week we said”.</p><div class="rp-form" id="rp-commit">' +
      rows.map(commitRow).join('') + '<i class="rp-rowend" hidden></i>' + saveBar('commit', 'Save commitments', !!d, w._id in PREV.commit) + '</div>';
  }
  /* PVX-N614 (HIG Disclosure controls): the recipient list rarely changes, so it's closed with a one-line summary unless
     it needs attention (no list yet, unsaved typing, a save to undo); null means "decide for me", true/false is the person's */
  let RECIP_OPEN = null;
  function recipOpen() { return RECIP_OPEN !== null ? RECIP_OPEN : (!RECIP.length || !!DRAFT.recip || !!PREV.recip); }
  function recipSummary() {
    const e = RECIP.map(r => r.email); if (!e.length) return 'Every copy goes to ' + USER.email + '.';
    return e.length + (e.length === 1 ? ' person: ' : ' people: ') + (e.length === 1 ? e[0] : e.length === 2 ? e[0] + ' and ' + e[1] : e[0] + ', ' + e[1] + ' and ' + (e.length - 2) + ' more') + '.';
  }
  function recipientsForm() {
    const d = DRAFT.recip, rows = (d || (RECIP.length ? RECIP : [{ email: USER.email, services: SERVICES }])).filter(r => r.email || (r.services || []).length).concat([{ email: '', services: [] }]);
    const open = recipOpen();
    return '<h4 class="rp-dh"><button type="button" class="rp-disc" data-disc="recip" aria-expanded="' + open + '" aria-controls="rp-recip-body">' +
      '<svg class="rp-tri" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.2 2.4 8.4 6l-4.2 3.6z"/></svg>Who gets the report</button></h4>' +
      '<p class="rp-note rp-sum"' + (open ? ' hidden' : '') + '>' + esc(recipSummary()) + '</p>' +
      '<div id="rp-recip-body"' + (open ? '' : ' hidden') + '><p class="rp-note">Each person gets one email per service ticked.' + (RECIP.length ? '' : ' Until a list is saved, every copy goes to ' + esc(USER.email) + ' only.') + '</p><div class="rp-form" id="rp-recip">' +
      rows.map(recipRow).join('') + saveBar('recip', 'Save recipients', !!d, !!PREV.recip) + '</div></div>';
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
    const dirty = f => { f.querySelector('.rp-dirty').hidden = false; f.querySelector('[data-revert]').hidden = false;   /* PVX-N611 */
      f.querySelectorAll('.rp-saved,[data-unsave]').forEach(x => x.remove()); if (f === cf) delete PREV.commit[w._id]; else { PREV.recip = null; RECIP_OPEN = true; } };
    /* PVX-N614: the triangle opens and closes the list; the person's choice holds for the session */
    const disc = $('rp').querySelector('[data-disc=recip]');
    if (disc) disc.addEventListener('click', () => { RECIP_OPEN = disc.getAttribute('aria-expanded') !== 'true'; redraw(w, '[data-disc=recip]'); });
    /* PVX-N611: Undo changes goes back to what's saved; Undo save puts back what was saved before */
    cf.querySelector('[data-revert]').addEventListener('click', () => { delete DRAFT.commit[w._id]; redraw(w, '[data-save="commit"]'); toast('Back to the saved commitments.', 'ok'); });
    rf.querySelector('[data-revert]').addEventListener('click', () => { DRAFT.recip = null; redraw(w, '[data-save="recip"]'); toast('Back to the saved list.', 'ok'); });
    const unC = cf.querySelector('[data-unsave]'); if (unC) unC.addEventListener('click', async () => {
      const list = PREV.commit[w._id] || [];
      try { await DB.collection('grid_config').doc('commitments').set({ weeks: { [w._id]: list }, updated_at: new Date().toISOString(), updated_by: USER.email }, { merge: true });
        COMMIT[w._id] = list; delete PREV.commit[w._id]; redraw(w, '[data-save="commit"]'); toast('Save undone. ' + (list.length ? 'The ' + list.length + ' commitment' + (list.length === 1 ? '' : 's') + ' saved before are back.' : 'No commitments are saved for this week.'), 'ok'); }
      catch (e) { toast('The save wasn’t undone. Check the connection, then try again.', 'error'); }
    });
    const unR = rf.querySelector('[data-unsave]'); if (unR) unR.addEventListener('click', async () => {
      const list = PREV.recip; if (!list || !list.length) return;
      try { await DB.collection('grid_config').doc('recipients').set({ list, updated_at: new Date().toISOString(), updated_by: USER.email });
        RECIP = list; PREV.recip = null; redraw(w, '[data-save="recip"]'); toast('Save undone. ' + list.length + ' recipient' + (list.length === 1 ? '' : 's') + ' from the next send, as before.', 'ok'); }
      catch (e) { toast('The save wasn’t undone. Check the connection, then try again.', 'error'); }
    });
    /* a field too narrow for what it holds shows all of it on hover (Mac) */
    [cf, rf].forEach(f => f.addEventListener('mouseover', e => { const i = e.target; if (i.matches && i.matches('input:not([type=checkbox])')) { if (i.scrollWidth > i.clientWidth + 1) i.title = i.value; else i.removeAttribute('title'); } }));

    /* commitments: a new row as soon as the last one is used, up to four */
    const cEdit = e => {
      if (!USER) return;   /* a field losing the focus as the report closes on sign-out must not bring the typing back */
      const r = e && e.target.closest && e.target.closest('.rp-row'); if (r) rowErr(r, '');
      DRAFT.commit[w._id] = readCommit(p); dirty(cf);
      const rows = cf.querySelectorAll('.rp-row'), last = rows[rows.length - 1];
      if (rows.length < 4 && last.querySelector('[data-k=said]').value.trim()) cf.querySelector('.rp-rowend').insertAdjacentHTML('beforebegin', commitRow({}));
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
      const was = (COMMIT[w._id] || []).slice();   /* PVX-N611 */
      try { await DB.collection('grid_config').doc('commitments').set({ weeks: { [w._id]: list }, updated_at: new Date().toISOString(), updated_by: USER.email }, { merge: true }); PREV.commit[w._id] = was; COMMIT[w._id] = list; delete DRAFT.commit[w._id]; redraw(w, '[data-save="commit"]'); toast('Saved. Next Monday’s report will check ' + list.length + ' commitment' + (list.length === 1 ? '' : 's') + '.'); }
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
      const was = RECIP.slice();   /* PVX-N611 */
      try { await DB.collection('grid_config').doc('recipients').set({ list, updated_at: new Date().toISOString(), updated_by: USER.email }); PREV.recip = was.length ? was : null; RECIP = list; DRAFT.recip = null; redraw(w, '[data-save="recip"]'); toast('Saved. ' + list.length + ' recipient' + (list.length === 1 ? '' : 's') + ' from the next send.'); }
      catch (e) { toast(e.code === 'permission-denied' ? 'Not saved: the database rules for Grid aren’t published yet.' : 'Not saved. Check the connection, then save again.'); }
    });
  }

  async function act(what, w, svc, btn) {
    try {
      if (what === 'print') { window.print(); return; }   /* PVX-N610: the print styles make it the report alone */
      if (what === 'who') { if (!recipOpen()) { RECIP_OPEN = true; redraw(w); } else RECIP_OPEN = true; const f = $('rp').querySelector('#rp-recip [data-k=email]'); if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); } return; }   /* PVX-N605, N614: Change opens the list */
      if (what === 'review' && DRAFT.recip) { toast('Save who gets the report first. The changes to the list aren’t saved yet.'); return; }
      if (what === 'open' && !(await window.__gridMayReplace('this week’s report'))) return;   /* PVX-N606, N622 */
      if (what === 'open') { btn.disabled = true; btn.textContent = 'Opening…'; const f = await file(w._id, 'xlsx'); window.__gridOpen = { name: f.name, base64: b64(f.bytes) }; if (window.__gridStart) window.__gridStart(); close(); toast('Opening ' + f.name + ' in Grid…'); return; }
      /* PVX-N606: a download says so on its button until the file is saved; the button keeps the focus */
      const get = async fid => {
        if (btn.getAttribute('aria-busy') === 'true') return;
        const lab = btn.querySelector('.rp-dl-l') || btn;   /* PVX-N619: the Download menu keeps its chevron */
        const label = lab.textContent; btn.setAttribute('aria-busy', 'true'); btn.setAttribute('aria-disabled', 'true'); lab.textContent = 'Downloading…';
        try { save(await file(w._id, fid)); } finally { lab.textContent = label; btn.removeAttribute('aria-busy'); btn.removeAttribute('aria-disabled'); }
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
        if (what === 'review' && !(await ask({ title: 'Mark this week reviewed?', msg: (RECIP.length ? 'Grid emails ' + people(RECIP.length) + ' their copy' : 'No recipients are saved yet, so Grid emails every copy to you') + ' within about 15 minutes, signed “Reviewed by ' + nameOf(USER) + '”.', ok: 'Mark reviewed' }))) return;   /* PVX-N622 */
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
  /* PVX-N616: which visits list a service's stat opens. ER's four are in a set order; the others are matched by name,
     or by a list the job names (a fourth entry); a stat with no list of its own isn't a link. */
  const STAT_LIST = [[/patients seen|^arrivals/, 'patients'], [/door to doctor/, 'door-to-doctor'], [/er visit length/, 'er-visit-length'], [/^admitted/, 'admitted'],
    [/30\+? ?min late|late start/, 'late-starts'], [/^surgeries|first case|turnover|recovery/, 'surgeries'], [/occupancy|in the icu|^icu patients/, 'icu-occupancy'],
    [/^p2|doctor → decision/, 'p2-decision'], [/busiest/, 'busy-window']];
  function statList(svc, x, i) {
    if (x[3]) return String(x[3]);
    if (svc === 'ER') return ['patients', 'door-to-doctor', 'er-visit-length', 'admitted'][i] || null;
    const l = String(x[1] || '').toLowerCase(), m = STAT_LIST.find(r => r[0].test(l));
    return m ? m[1] : null;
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
      qbar(L.length) + '<div class="rp-b"><ul class="rp-recs" id="rp-recs" role="list">' + L.map(x => {   /* PVX-N615 (HIG Lists and tables): one item per visit; PVX-N621 search */
        const sid = String(x.id || ''), link = sid ? '/treatment/#sheet=' + encodeURIComponent(/^(v|s)_/.test(sid) ? sid : 'v_' + sid) : null;
        return '<li class="rp-rec" data-q="' + esc(qhay(x)) + '">' + (x.tri ? '<span class="tri ' + esc(x.tri.toLowerCase()) + '">' + esc(x.tri) + '</span>' : '<span class="tri" aria-hidden="true"></span>') +
          '<span class="nm">' + esc(x.pet) + ' <small>' + esc([x.species, x.code, when(x.when)].filter(Boolean).join(' · ')) + '</small></span>' +
          '<span class="vl">' + esc(x.value) + '<small>' + esc(x.sub) + '</small></span>' +
          (link && /Admitted|ICU|Ward|in the ICU/.test((x.value || '') + (x.sub || '')) ? '<a class="go" href="' + link + '" aria-label="Open the treatment sheet" title="Open in Treatment Sheets">Sheet</a>' : '') + '</li>';
      }).join('') + '</ul>' + qempty(L.length) + '<div class="rp-acts"><a class="rp-btn rp-back" href="#report/' + w._id + '"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>The whole report</a></div>' +
      '<p class="rp-foot">Pet name and visit ID only. Admitted patients open their treatment sheet.</p></div>';
    NEXT_VIEW = TITLES[slug] || TITLES[key] || cap(slug.replace(/-/g, ' '));   /* PVX-N620 */
    show(html);
    wireQ(id + '/' + slug, L.length);   /* PVX-N621 */
  }

  /* ───────── #trend/<slug>[/<week>] ───────── */
  async function showTrend(slug, id) {
    const w = id ? await week(id) : WEEKS[0], T = TREND[slug];
    if (!w) return show(head('Last 8 weeks', 'Report not found', 'That week isn’t in Grid.') + onward(null));
    if (!T) return show(head('Last 8 weeks', 'No trend for this figure', 'Grid keeps an eight-week trend for the figures in the weekly report.') + onward(w));
    const H = w.history || {}, vals = (H[slug] || []).concat([(H.this || [])[H8.indexOf(slug)]]), weeks = H.weeks || [];
    const prev = vals.slice(0, 7).filter(v => v != null), flagged = (w.flags || []).includes(slug), cur = vals[7];
    /* PVX-N604: what the chart says, for VoiceOver (the table under it has every week) */
    /* PVX-N612 (HIG Charts): what kind of chart, which weeks, and units spelled out */
    const said = T[0].replace(' → ', ' to ') + ', line chart of the last 8 weeks' + (weeks[0] && weeks[7] ? ', ' + weeks[0] + ' to ' + weeks[7] : '') + '. ' + (cur == null ? 'No figure this week. ' : 'This week ' + say(slug, cur) + '. ') +
      (prev.length >= 2 ? 'Usual range ' + sayRange(slug, Math.min(...prev), Math.max(...prev)) + (flagged ? '; this week is outside it. ' : '. ') : '') + 'The table below lists each week.';
    const html = head('Last 8 weeks · ' + (w.labels ? w.labels.short : ''), T[0], prev.length >= 2 ? 'Usual range ' + T[1](Math.min(...prev)) + '–' + T[1](Math.max(...prev)) + (flagged ? ' · this week is outside it' : '') : 'Grid needs two earlier weeks to show a usual range') +
      '<div class="rp-b"><figure class="rp-big' + (flagged ? ' un' : '') + '">' + spark(vals, 360, 120, flagged, said) +
        '<div class="rp-ax" aria-hidden="true"><span>' + esc(weeks[0] || '') + '</span><span>' + esc(weeks[7] || '') + ' · this week</span></div>' +
        '<figcaption class="rp-lg">' + (prev.length >= 2 ? '<span><i class="k band"></i>Usual range ' + esc(T[1](Math.min(...prev))) + '–' + esc(T[1](Math.max(...prev))) + '</span>' : '') +
        '<span><i class="k dot' + (flagged ? ' un' : '') + '"></i>This week ' + esc(cur == null ? '—' : T[1](cur)) + '</span></figcaption></figure><table class="rp-tbl"><thead><tr><th>Week of</th><th>' + esc(T[0]) + '</th></tr></thead><tbody>' +
      vals.map((v, i) => '<tr' + (i === 7 ? ' class="now"' : '') + '><td>' + esc(weeks[i] || '') + (i === 7 ? ' · this week' : '') + '</td><td>' + (v == null ? '<span aria-hidden="true">—</span><span class="rp-vh">No figure</span>' : esc(T[1](v))) + '</td></tr>').join('') + '</tbody></table>' +
      '<div class="rp-acts"><a class="rp-btn" href="#visits/' + w._id + '/' + slug + '">This week’s visits</a><a class="rp-btn rp-back" href="#report/' + w._id + '"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>The whole report</a></div></div>';
    NEXT_VIEW = T[0];   /* PVX-N620 */
    show(html);
  }

  async function route() {
    if (!USER) return;   /* PVX-N603 */
    const h = decodeURIComponent(location.hash || '').replace(/^#/, ''), p = h.split('/');
    try {
      if (p[0] === 'report') return await showReport(p[1] || '', p[2]);
      if (p[0] === 'visits') return await showVisits(p[1], p.slice(2).join('/') || 'patients');
      if (p[0] === 'trend') return await showTrend(p[1], p[2]);
    } catch (e) { console.warn('[reports]', e); show(head('Weekly report', 'Grid can’t read the reports yet', e.code === 'permission-denied' ? 'The database rules for Grid need publishing (Firebase console).' : 'Check the connection, then try again.') + '<div class="rp-b"><div class="rp-acts"><button type="button" class="rp-btn" id="rp-again" data-focus>Try again</button></div></div>'); const a = $('rp-again'); if (a) a.addEventListener('click', route); }
  }
  /* routes that don't need the spreadsheet engine (a link from an email or the workbook) open without loading it */
  window.__gridReportsWantsEngine = function () { return !/^#(visits|trend)\//.test(location.hash || ''); };
  window.__gridReports = async function (user) {
    const run = ++RUN; USER = user; DB = firebase.firestore(); mount(); tabs();   /* PVX-N608 */
    /* PVX-N607 (HIG Loading): a link to the report opens the panel at once while the figures load */
    if (/^#(report|visits|trend)\//.test(location.hash || '') && $('rp').hidden)
      show(head('Weekly report', 'Opening the report…', '') + '<div class="rp-b"><p class="rp-wait" role="status"><span class="spin" aria-hidden="true"></span>Getting this week’s figures…</p></div>');
    try { await Promise.all([loadWeeks(), loadConfig()]); } catch (e) { console.warn('[reports] not readable yet', e && e.code); }
    if (run !== RUN) return;   /* signed out while it was loading */
    if (WEEKS[0]) watch(WEEKS[0]._id);   /* PVX-N606 */
    pill(); route();
  };
  /* PVX-N603 (HIG Privacy): nobody is signed in, or this account can't open Grid: nothing of the report stays on the
     screen or in the page's memory */
  window.__gridReportsOff = function () {
    unwatch(); RUN++; USER = null; WEEKS = []; CUR = null; COMMIT = {}; RECIP = []; DRAFT = { commit: {}, recip: null }; PREV = { commit: {}, recip: null }; RECIP_OPEN = null;   /* PVX-N611 */
    if (!$('rp')) return;
    close(); $('rp-in').innerHTML = ''; $('rp-pill').hidden = true;
    const t = $('rp-toast'); t.hidden = true; t.querySelector('span').textContent = ''; clearTimeout(toast.t); toast.keep = false; t.classList.remove('keep'); away(null);   /* PVX-N608 */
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
  #rp-toast:not(.err):not(.keep) .rp-tx{display:none}   /* PVX-N608: a kept note has Close too */ #rp-toast.err{box-shadow:inset 4px 0 0 #FF453A;padding-left:18px}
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
  @media (prefers-reduced-motion:reduce){ *{transition:none!important} }  /* PVX-N610 - HIG Printing: a printed report is the report alone, full length, light and flat; a printed sheet says how to print */
  #rp-printnote{display:none}
  @media print{
    @page{margin:14mm}
    :root{color-scheme:light!important}   /* a dark page prints dark margins otherwise */
    html,body{height:auto!important;overflow:visible!important;background:#fff!important}
    body>*:not(#rp):not(#rp-printnote){display:none!important}
    #rp[hidden]{display:none!important}
    body:not(:has(#rp:not([hidden])))>#rp-printnote{display:block!important;margin:0;font:400 12pt/1.5 var(--font);color:#1B2033}
    #rp:not([hidden]){position:static!important;inset:auto!important;width:auto!important;max-width:none!important;height:auto!important;max-height:none!important;margin:0!important;padding:0!important;
      transform:none!important;animation:none!important;box-shadow:none!important;border:0!important;border-radius:0!important;background:#fff!important;overflow:visible!important;
      -webkit-backdrop-filter:none!important;backdrop-filter:none!important;color-scheme:light;color:#1B2033;-webkit-print-color-adjust:exact;print-color-adjust:exact;
      --bg:#fff;--ink:#1B2033;--ink2:#5A627A;--hair:rgba(30,45,90,.12);--accent:#23439C;--card:#fff;--line:#D5DAE4;--field:#fff;--primary:#23439C;--pvx-warn-ink:#B25000}
    #rp #rp-in,#rp .rp-b{overflow:visible!important;height:auto!important;max-height:none!important;display:block!important}
    #rp .rp-x,#rp .rp-acts,#rp #rp-to,#rp .rp-seg,#rp #rp-forms,#rp .rp-acct,#rp .rp-weeks,#rp h4:has(+ .rp-weeks),#rp a.go,#rp .rp-back{display:none!important}
    #rp .rp-status[data-tone=amber] b,#rp .rp-flag b,#rp .rp-tt.un span,#rp .rp-tt.un b{color:#B25000!important}
    #rp .rp-status[data-tone=green] b{color:#1F7A36!important}
    #rp .rp-svc,#rp .rp-tt,#rp .rp-flag,#rp li,#rp figure,#rp table,#rp .rp-rec,#rp .rp-status{break-inside:avoid}
    #rp h2,#rp h3,#rp h4{break-after:avoid}
    #rp a{color:inherit;text-decoration:none}
  }
  /* PVX-N611 - HIG Undo and redo: Undo changes and Undo save beside Save, as text buttons */
  .rp-save .rp-link{border:0;background:none;padding:0 2px;min-height:44px;font:600 0.8125rem var(--font);color:var(--accent);text-decoration:underline;text-underline-offset:2px;cursor:pointer}
  .rp-save .rp-link[hidden]{display:none}
  .rp-save .rp-link:focus-visible{outline:3px solid var(--ring);outline-offset:2px;border-radius:4px}
  .rp-saved{font-size:0.8125rem;color:var(--ink2)}
  @media (pointer:fine){ .rp-save .rp-link{min-height:28px} }
  /* PVX-N614 - HIG Disclosure controls: a triangle beside the heading; right when closed, down when open */
  .rp-dh{margin:0}
  .rp-disc{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 6px 0 0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-align:left}
  .rp-tri{width:12px;height:12px;flex:none;fill:var(--ink2)}
  .rp-disc[aria-expanded=true] .rp-tri{transform:rotate(90deg)}
  @media (prefers-reduced-motion:no-preference){ .rp-tri{transition:transform .2s ease} }
  @media (pointer:fine){ .rp-disc{min-height:28px} }
  .rp-sum{margin-top:2px}
  /* PVX-N615 - HIG Lists and tables: a visits list is a list; earlier weeks drill in with a chevron; the way back is marked */
  ul.rp-recs{list-style:none;margin:0;padding:0}
  .rp-weeks a{justify-content:flex-start;align-items:center;gap:8px} .rp-weeks a span{margin-left:auto}
  .rp-chev{width:14px;height:14px;flex:none;fill:none;stroke:var(--ink2);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  @keyframes rp-was{from{box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 45%,transparent)}to{box-shadow:0 0 0 4px transparent}}
  .rp-was{animation:rp-was 1.4s ease-out;border-radius:8px}
  @media (prefers-reduced-motion:reduce){ .rp-was{animation:none;box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 45%,transparent)} }
  /* PVX-N616 - HIG Tab views: the service switch on the top edge of the card it changes */
  .rp-svc-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px}
  .rp-svc .rp-seg{margin-top:0;background:color-mix(in srgb,var(--ink) 8%,transparent)}
  :root[data-theme=dark] .rp-svc .rp-seg button[aria-pressed=true]{background:color-mix(in srgb,var(--ink) 22%,var(--bg));box-shadow:none}
  .rp-svc h3{margin-top:6px} .rp-svc .rp-note{margin:4px 0 0}
  div.rp-stat{cursor:default}
  /* PVX-N617 - HIG Buttons: every shell control shows it's pressed; hover on a Mac. Instant, no motion. */
  .rp-btn:not(.pri):not(.ok):active,.rp-seg button[aria-pressed=false]:active,.rp-x:active{background:color-mix(in srgb,var(--ink) 12%,var(--card))}
  .rp-btn.pri:active,.rp-btn.ok:active{filter:brightness(.84)}
  :root[data-theme=dark] .rp-btn.pri:active,:root[data-theme=dark] .rp-btn.ok:active{filter:brightness(1.22)}
  a.rp-stat:active,.rp-weeks a:active,.rp-rec .go:active,.rp-link:active,.rp-disc:active,.rp-flag:active{opacity:.55}
  .rp-tt:active{filter:brightness(.93)} :root[data-theme=dark] .rp-tt:active{filter:brightness(1.3)}
  #rp-pill:active{background:color-mix(in srgb,var(--ink) 10%,var(--card))}
  @media (hover:hover) and (pointer:fine){
    .rp-btn:not(.pri):not(.ok):hover,.rp-seg button[aria-pressed=false]:hover,.rp-x:hover{background:color-mix(in srgb,var(--ink) 6%,var(--card))}
    .rp-btn.pri:hover,.rp-btn.ok:hover{filter:brightness(.93)} :root[data-theme=dark] .rp-btn.pri:hover,:root[data-theme=dark] .rp-btn.ok:hover{filter:brightness(1.1)}
    a.rp-stat:hover b,.rp-weeks a:hover b,.rp-flag:hover b{text-decoration:underline;text-underline-offset:3px}
    .rp-tt:hover{filter:brightness(.97)} :root[data-theme=dark] .rp-tt:hover{filter:brightness(1.12)}
  }
  .rp-btn[aria-busy=true]:active,.rp-btn:disabled:active{filter:none;background:var(--card)}
  /* PVX-N618 - HIG Edit menus: a copy of the report is its words and figures, not its controls' labels */
  #rp button:not(.rp-disc),#rp .rp-btn,#rp .rp-seg,#rp .rp-chk,#rp .rp-f>span,#rp .rp-save,#rp .rp-rec .go,#rp-pill{-webkit-user-select:none;user-select:none}
  #rp input,#rp select,#rp textarea{-webkit-user-select:text;user-select:text}
  /* PVX-N619 - HIG Pull-down buttons: the Download menu, solid on the floating layer; the printed report carries Pravix */
  .rp-dlw{position:relative;display:inline-flex}
  .rp-dl{display:inline-flex;align-items:center;gap:6px}
  .rp-chevd{width:.95em;height:.95em;flex:none;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
  .rp-dl[aria-expanded=true] .rp-chevd{transform:rotate(180deg)}
  .rp-menu{position:absolute;top:calc(100% + 6px);left:0;z-index:6;min-width:max(100%,12rem);box-sizing:border-box;padding:6px;border-radius:14px;display:flex;flex-direction:column;gap:2px;
    background:var(--pvx-glass-solid);color:var(--pvx-glass-ink);border:1px solid var(--pvx-glass-edge);box-shadow:inset 0 1px 0 var(--pvx-glass-hi),var(--pvx-glass-shadow)}
  .rp-menu[hidden]{display:none}
  .rp-menu.up{top:auto;bottom:calc(100% + 6px)}
  .rp-mi{all:unset;box-sizing:border-box;display:flex;align-items:center;min-height:36px;padding:.45em .8em;border-radius:9px;font:500 0.875rem var(--font);color:inherit;cursor:default;-webkit-user-select:none;user-select:none}
  .rp-mi:active{background:color-mix(in srgb,var(--ink) 14%,transparent)}
  .rp-mi:focus-visible{outline:3px solid var(--ring);outline-offset:-3px}
  @media (hover:hover) and (pointer:fine){ .rp-mi:hover{background:color-mix(in srgb,var(--ink) 8%,transparent)} }
  @media (pointer:coarse){ .rp-mi{min-height:44px} }
  @media (prefers-contrast:more){ .rp-menu{border-color:var(--line)} }
  @media (forced-colors:active){ .rp-menu{border:1px solid CanvasText} .rp-mi:focus-visible{outline-color:Highlight} }
  @media print{ #rp #rp-in::before{content:"Grid by Pravix";display:block;margin:0 0 8pt;font:600 9pt/1.2 var(--font);letter-spacing:.02em;color:#5A627A} }

  /* PVX-N621 (HIG Search fields): the inline search above a long visits list */
  .rp-qbar{flex:none;padding:10px 22px;border-bottom:1px solid var(--hair);background:var(--card)}
  .rp-q{display:flex;align-items:center;gap:6px;min-height:36px;box-sizing:border-box;padding:0 6px 0 10px;border-radius:10px;background:var(--bg);box-shadow:inset 0 0 0 1px var(--line)}
  .rp-q>svg{flex:none;width:1em;height:1em;fill:none;stroke:var(--ink2);stroke-width:2;stroke-linecap:round}
  .rp-q input{flex:1;min-width:0;height:auto;min-height:34px;border:0;outline:0;background:transparent;color:var(--ink);font:400 0.875rem var(--font);padding:0;-webkit-appearance:none;appearance:none}
  .rp-q input::-webkit-search-cancel-button,.rp-q input::-webkit-search-decoration{-webkit-appearance:none;appearance:none;display:none}
  #rp .rp-q input:focus-visible{outline:0} .rp-q:focus-within{outline:3px solid var(--ring);outline-offset:2px}
  .rp-qx{flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--ink2);cursor:pointer}
  .rp-qx svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
  .rp-qx[hidden]{display:none} .rp-qx:hover{color:var(--ink)} .rp-qx:active{opacity:.55}
  .rp-qe{margin:14px 0 0;color:var(--ink2);font-size:0.875rem}
  .rp-recs>li[hidden]{display:none!important}
  @media (pointer:coarse){ .rp-q input{font-size:max(16px,1rem);min-height:44px} .rp-qx{width:44px;height:44px} }
  html.pvx-text-l .rp-qbar{position:sticky;top:0;z-index:1;padding-right:70px}
  @media print{ .rp-qbar,.rp-qe{display:none!important} }

  /* PVX-N622 (HIG Alerts): Grid's own alert */
  #pvx-ask-scrim{position:fixed;inset:0;z-index:60;background:rgba(8,14,26,.42)}
  #pvx-ask{position:fixed;z-index:61;left:50%;top:50%;transform:translate(-50%,-50%);width:min(22rem,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;box-sizing:border-box;
    padding:20px 20px 16px;border-radius:16px;background:var(--pvx-glass-solid,var(--card));color:var(--ink);box-shadow:0 0 0 1px var(--line),0 18px 50px rgba(10,20,40,.28);font-family:var(--font);outline:0;
    animation:pvx-ask-in .2s cubic-bezier(.2,.8,.2,1)}
  #pvx-ask h2{margin:0 0 6px;font:600 1.0625rem/1.3 var(--font);letter-spacing:0}
  #pvx-ask p{margin:0 0 6px;color:var(--ink2);font-size:0.8125rem;line-height:1.4}
  .pvx-ask-b{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
  .pvx-ask-b button{flex:1 1 7.5rem;min-height:36px;height:auto;box-sizing:border-box;padding:.45em 1em;border-radius:10px;border:0;cursor:pointer;font:500 0.875rem var(--font);
    background:color-mix(in srgb,var(--ink) 8%,transparent);color:var(--ink)}
  .pvx-ask-b button.def{font-weight:600}
  .pvx-ask-b button.danger{color:#B3261E;font-weight:600}
  :root[data-theme="dark"] .pvx-ask-b button.danger{color:#FF8A80}
  .pvx-ask-b button:hover{background:color-mix(in srgb,var(--ink) 12%,transparent)} .pvx-ask-b button:active{background:color-mix(in srgb,var(--ink) 18%,transparent)}
  .pvx-ask-b button:focus-visible{outline:3px solid var(--ring);outline-offset:2px}
  @keyframes pvx-ask-in{from{opacity:0;transform:translate(-50%,-50%) scale(.96)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
  @keyframes pvx-ask-fade{from{opacity:0}to{opacity:1}}
  @media (prefers-reduced-motion:reduce){ #pvx-ask{animation:pvx-ask-fade .15s} }
  @media (pointer:coarse){ .pvx-ask-b button{min-height:44px} }
  html.pvx-text-l .pvx-ask-b button{flex-basis:100%}
  @media print{ #pvx-ask,#pvx-ask-scrim{display:none!important} }
  /* PVX-N624 (HIG Scroll views, Sheets): the drawer's scroll stops at its ends instead of moving the page behind; on an
     iPhone a swipe down takes the sheet with the finger, and it springs back or slides away */
  #rp .rp-b,#rp-in{overscroll-behavior-y:contain}
  @media (max-width:600px){
    #rp.rp-drag{transition:none!important;animation:none!important}
    #rp.rp-back{transition:transform .24s cubic-bezier(.2,.8,.2,1)}
    #rp.rp-away{transition:transform .2s ease-in;transform:translateY(100%)!important}
    #rp-scrim{transition:opacity .2s}
  }
  @media (prefers-reduced-motion:reduce){ #rp.rp-back,#rp.rp-away,#rp-scrim{transition:none!important} }
  /* PVX-N625 (HIG Combo boxes): the commitments' combo boxes, a field with a solid list under it (as n619's menu and
     Directory's n525); a chevron on a Mac, the list on focus on touch; entries wrap, never cut */
  .rp-cb{position:relative;display:block;min-width:0}
  .rp-cb>input{width:100%;box-sizing:border-box}
  .rp-cbx{display:none}
  @media (hover:hover) and (pointer:fine){
    .rp-cb>input{padding-right:32px}
    .rp-cbx{display:flex;align-items:center;justify-content:center;position:absolute;right:5px;top:50%;width:24px;height:24px;margin-top:-12px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--ink2);cursor:default}
    .rp-cbx:hover{background:color-mix(in srgb,var(--ink) 8%,transparent)}
    .rp-cbx svg{width:12px;height:12px;transition:transform .2s ease}
    .rp-cb-open .rp-cbx svg{transform:rotate(180deg)}
  }
  #rp-cbl{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:6;box-sizing:border-box;max-height:240px;overflow-y:auto;overscroll-behavior:contain;margin:0;padding:4px;
    background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px;box-shadow:0 14px 40px rgba(10,20,40,.18),0 2px 6px rgba(10,20,40,.08);
    font:inherit;font-size:0.8125rem;line-height:1.35;text-align:left;font-weight:400}
  #rp-cbl.up{top:auto;bottom:calc(100% + 4px)}
  #rp-cbl .rp-cbh{padding:8px 10px 4px;font-size:0.6875rem;font-weight:600;color:var(--ink2)}
  #rp-cbl [role=option]{padding:7px 10px;border-radius:8px;white-space:normal;overflow-wrap:anywhere;cursor:default;-webkit-user-select:none;user-select:none}
  #rp-cbl [role=option] .o{display:block;color:var(--ink2);font-size:0.75rem}
  #rp-cbl [role=option].on{background:color-mix(in srgb,var(--accent) 16%,transparent)}
  @media (hover:hover){ #rp-cbl [role=option]:hover:not(.on){background:color-mix(in srgb,var(--ink) 6%,transparent)} }
  #rp-cbl [role=group]+[role=group]{border-top:1px solid var(--hair);margin-top:4px;padding-top:2px}
  @media (pointer:coarse){ #rp-cbl{font-size:0.9375rem} #rp-cbl [role=option]{min-height:44px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;padding:8px 12px} }
  @media (prefers-contrast:more){ #rp-cbl{border-color:currentColor} #rp-cbl .rp-cbh,#rp-cbl [role=option] .o{color:var(--ink)} }
  @media (prefers-reduced-motion:reduce){ .rp-cbx svg{transition:none} }
  @media print{ #rp-cbl,.rp-cbx{display:none!important} }
`;
})();
