/* Kura's list and action kit — what replaces admin tables with "Action" columns.
   - listView: rows you tap to open; one line of title, one of detail, a value on the right. Same on desktop and iPhone.
   - moreMenu: the "…" button for the actions that aren't the main three.
   - confirmSheet: the one confirmation an irreversible action gets (Reverse, Dismiss, Recall).
   - choiceCards: pick one next step from 2–6 — built like Flow's Disposition cards (Admit / Discharge).
   Everything uses Pravix components underneath. */
import { el, Button, EmptyState, ContextMenu, Icon, working } from './ui/components.js?v=ac5b75b7b3';
import { plainError } from './words.js?v=13d29ba932';

/* rows: data; row(r) → { title, detail, meta: [strings], value, valueDetail, badge: node, tone, onOpen, label }.
   Paged at pageSize with Previous / Next, like the tables it replaces. */
export function listView({ caption, rows, row, empty, pageSize = 50, className = '' }) {
  const root = el('section', { className: `kl ${className}`.trim(), 'aria-label': caption });
  let page = 0;
  function draw() {
    if (!rows.length) { root.replaceChildren(empty || EmptyState({ title: 'Nothing here yet' })); return; }
    const slice = rows.slice(page * pageSize, (page + 1) * pageSize);
    const list = el('ul', { className: 'kl-list', role: 'list' }, slice.map(r => {
      const v = row(r);
      const inner = [
        v.tone ? el('i', { className: 'kl-dot', 'data-tone': v.tone, 'aria-hidden': 'true' }) : null,
        el('span', { className: 'kl-main' }, [el('strong', { className: 'kl-title' }, v.title),
          v.detail || (v.meta || []).length ? el('span', { className: 'kl-detail' }, [v.detail, ...(v.meta || [])].filter(Boolean).join(' · ')) : null]),
        v.badge || null,
        v.value != null ? el('span', { className: 'kl-value' }, [el('b', {}, String(v.value)), v.valueDetail ? el('small', {}, v.valueDetail) : null]) : null,
        v.onOpen ? el('span', { className: 'kl-chev', 'aria-hidden': 'true' }, [Icon('chevron-right')]) : null,
      ];
      // PVX-N815 (HIG Outline views): a row that holds others has a triangle; ← closes it and → opens it from the row
      const b = v.branch, fold = b ? el('button', { type: 'button', className: 'kl-fold', dataset: { fold: b.id }, 'aria-expanded': String(b.open), 'aria-label': `${v.title}: ${b.count} inside`, title: b.open ? 'Hide what’s inside (Option for all)' : 'Show what’s inside (Option for all)', onClick: e => b.toggle(!b.open, e.altKey) }) : null;
      const li = el('li', { className: 'kl-item', 'aria-level': v.level || undefined, style: v.depth ? { '--depth': String(v.depth) } : undefined }, [fold, v.onOpen
        ? el('button', { type: 'button', className: 'kl-row', 'aria-label': v.label || undefined, onClick: () => v.onOpen(), onKeydown: b ? e => { if (e.key === (b.open ? 'ArrowLeft' : 'ArrowRight')) { e.preventDefault(); b.toggle(!b.open, e.altKey, true); } } : undefined }, inner)
        : el('div', { className: 'kl-row is-static' }, inner)].filter(Boolean));
      return v.menu ? withMenu(li, v.title, v.menu) : li;   // PVX-N816
    }));
    const pages = Math.ceil(rows.length / pageSize);
    root.replaceChildren(...[list, pages > 1 ? el('div', { className: 'kl-pages' }, [
      el('span', { className: 'muted small' }, `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, rows.length)} of ${rows.length}`),
      Button({ label: 'Previous', size: 'sm', disabled: page === 0, onClick: () => { page--; draw(); } }),
      Button({ label: 'Next', size: 'sm', disabled: page + 1 >= pages, onClick: () => { page++; draw(); } }),
    ]) : null].filter(Boolean));
  }
  draw();
  return root;
}

/* "…" with the less-used actions. items: [{ label, icon?, onSelect, hidden? }] */
export function moreMenu(items, label = 'More') {
  const shown = items.filter(i => i === null || (i && !i.hidden)).filter((i, n, all) => i || (n && all[n - 1])).filter((i, n, all) => i || n < all.length - 1);   // PVX-N817: null separates groups
  if (!shown.length) return null;
  const menu = ContextMenu({ label, items: shown });
  menu.classList.add('kura-more');
  return menu;
}

/* PVX-N816 (HIG Context menus): withMenu(node, name, items) gives a row its menu. items() → [{ label, icon, onSelect, hidden?, danger? } | null],
   null being a separator. It opens on right-click, Control-click, the menu key, or touch and hold; what doesn't apply is left out; every
   command is also in the item's own sheet; no shortcuts are shown. Selected text and fields keep the browser's menu. */
const MENUS = new WeakMap();
let shut = null, swallow = 0;
export function withMenu(node, name, items) { MENUS.set(node, { name, items }); node.dataset.menu = ''; return node; }
function openMenu(node, x, y, keys) {
  shut?.();
  const { name, items } = MENUS.get(node) || {}; if (!items) return false;
  const rows = items().filter(i => i === null || (i && !i.hidden)).filter((i, n, all) => i || (n && n < all.length - 1 && all[n - 1]));
  while (rows.length && !rows[rows.length - 1]) rows.pop();
  if (!rows.length) return false;
  const from = document.activeElement !== document.body && node.contains(document.activeElement) ? document.activeElement : node.matches('button') ? node : node.querySelector('.pv-table-row-action, .kl-row, .link-button, button');
  const panel = el('div', { className: 'pv-menu-panel kura-ctx', role: 'menu', tabindex: '-1', 'aria-label': `Actions for ${name}` });
  const close = back => { if (shut !== close) return; shut = null; panel.remove(); node.classList.remove('kura-ctx-on'); off.abort(); if (back) from?.focus({ preventScroll: true }); };
  const off = new AbortController(), on = (t, ev, f) => t.addEventListener(ev, f, { capture: true, signal: off.signal });
  shut = close;
  panel.append(...rows.map(i => i ? el('button', { type: 'button', role: 'menuitem', tabindex: '-1', className: `pv-menu-item${i.danger ? ' is-danger' : ''}`, onClick: () => { close(true); i.onSelect(); } }, [i.icon ? Icon(i.icon) : null, i.label]) : el('hr', { role: 'separator' })));
  (node.closest('dialog[open]') || document.body).append(panel); node.classList.add('kura-ctx-on');
  if (panel.showPopover) { panel.setAttribute('popover', 'manual'); panel.showPopover(); }   // above a sheet and never cut off by it
  const w = panel.offsetWidth, h = panel.offsetHeight, W = document.documentElement.clientWidth, H = innerHeight;
  const left = Math.max(8, Math.min(x, W - w - 8)), top = y + h + 8 <= H ? y : Math.max(8, y - h);
  panel.style.left = `${left}px`; panel.style.top = `${top}px`;
  const r = panel.getBoundingClientRect(); if (Math.abs(r.left - left) > 1 || Math.abs(r.top - top) > 1) { panel.style.left = `${2 * left - r.left}px`; panel.style.top = `${2 * top - r.top}px`; }
  const all = [...panel.querySelectorAll('[role=menuitem]')]; (keys ? all[0] : panel).focus({ preventScroll: true });
  on(window, 'keydown', e => {
    const i = all.indexOf(document.activeElement), to = n => { e.preventDefault(); all[(n + all.length) % all.length].focus(); };
    if (e.key === 'Escape' || (e.key === '.' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === 'ArrowDown') to(i + 1); else if (e.key === 'ArrowUp') to(i < 0 ? -1 : i - 1); else if (e.key === 'Home') to(0); else if (e.key === 'End') to(-1);
    else if (e.key === 'Tab') { e.preventDefault(); close(true); }
    else if (e.key.length === 1 && /\S/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) { const n = [...all.slice(i + 1), ...all.slice(0, i + 1)].find(b => b.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase())); e.preventDefault(); n?.focus(); }
    if (!/^(Enter| )$/.test(e.key)) e.stopPropagation();
  });
  on(document, 'pointerdown', e => { if (panel.contains(e.target)) return; if (e.button === 0) swallow = performance.now(); close(); });   // that click only closes the menu
  on(document, 'scroll', e => { if (!panel.contains(e.target)) close(); }); on(window, 'resize', () => close()); on(window, 'blur', e => { if (e.target === window) close(); });
  return true;
}
document.addEventListener('contextmenu', e => {
  const node = e.target.closest?.('[data-menu]');
  if (e.target.closest?.('.kura-ctx') || (shut && performance.now() - held.at < 1500)) { e.preventDefault(); return; }
  if (!node || e.target.closest('input, textarea, select, a')) return;
  const sel = getSelection(); if (sel && !sel.isCollapsed && String(sel).trim() && node.contains(sel.anchorNode)) return;
  const r = node.getBoundingClientRect(), keys = !e.clientX && !e.clientY || e.button !== 2 && !e.ctrlKey && e.pointerType !== 'touch';
  if (openMenu(node, keys ? r.left + 24 : e.clientX, keys ? Math.min(r.bottom, innerHeight - 8) : e.clientY, keys)) e.preventDefault();
});
/* Safari on iPhone and iPad sends no contextmenu, so touch and hold is timed here; lifting the finger doesn't open the row as well. */
const held = { timer: 0, at: -1e9, x: 0, y: 0 };
document.addEventListener('pointerdown', e => {
  clearTimeout(held.timer); if (e.pointerType !== 'touch' || !e.isPrimary || shut) return;
  const node = e.target.closest?.('[data-menu]'); if (!node || e.target.closest('input, select, textarea, a, .kl-fold')) return;
  held.x = e.clientX; held.y = e.clientY;
  held.timer = setTimeout(() => { if (node.isConnected && openMenu(node, held.x, held.y)) held.at = performance.now(); }, 500);
}, true);
document.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > 10) clearTimeout(held.timer); }, true);
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { clearTimeout(held.timer); if (performance.now() - held.at < 6e4 && held.at > 0) { swallow = performance.now(); held.at = -1e9; } }, true);
document.addEventListener('click', e => { if (performance.now() - swallow < 400 && !e.target.closest?.('.kura-ctx')) { e.preventDefault(); e.stopPropagation(); } swallow = 0; }, true);

/* One confirmation for an action that can't simply be undone.
   makeDialog comes from the app so the sheet behaves like every other one. */
export function confirmSheet(makeDialog, { title, message, confirmLabel, danger = true, reason = false, run }) {
  let dialog;
  const note = reason ? el('textarea', { className: 'pv-input', rows: 3, required: true, 'aria-label': 'Reason', placeholder: 'Why — this is kept with the record' }) : null;
  const error = el('p', { className: 'form-error', role: 'alert' });
  const go = Button({ label: confirmLabel, variant: danger ? 'danger' : 'primary', onClick: async () => {
    if (note && !note.value.trim()) { note.focus(); error.textContent = 'Add a reason first.'; return; }
    const ready = working(go); error.textContent = '';
    try { await run(note ? note.value.trim() : undefined); dialog.dismiss(); }
    catch (e) { error.textContent = plainError(e); ready(); }
  } });
  dialog = makeDialog({ title, description: message, children: [el('div', { className: 'stack' }, [note, error, el('div', { className: 'form-actions' }, [Button({ label: 'Cancel', onClick: () => dialog.dismiss() }), go])].filter(Boolean))] });
  dialog.classList.add('kura-confirm');
  return dialog;
}

/* Choice cards — Flow's Disposition card: a muted line icon, the title and a faint arrow that says where the step goes
   (dir: 'in' ↘ stock comes in, 'out' ↗ goes out, 'across' → moves on). Tapping a card takes the step.
   items: [{ id?, label, detail?, aria?, icon, dir?, onPick, hidden? }]. `last` outlines the choice used last time (light mode).
   The detail is not drawn on the card; it is the spoken label and the tooltip. Use for 2–6 choices, never for filters,
   form fields or rows in a list. */
const ARROWS = { in: ['M7 7L17 17', 'M17 11v6h-6'], out: ['M7 17L17 7', 'M11 7h6v6'], across: ['M5 12h13', 'M13 7l5 5-5 5'] };
function dirArrow(dir) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  for (const d of ARROWS[dir] || ARROWS.across) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.append(p); }
  return svg;
}
export function choiceCards(items, { label, last, className = '' } = {}) {
  const shown = items.filter(i => i && !i.hidden);
  if (!shown.length) return null;
  return el('div', { className: `choice-cards ${className}`.trim(), role: 'group', 'aria-label': label, dataset: { count: String(shown.length) } }, shown.map(c => {
    const dir = ARROWS[c.dir] ? c.dir : 'across';
    return el('button', {
      type: 'button', className: `choice-card is-${dir}${c.id && c.id === last ? ' is-last' : ''}`, dataset: c.id ? { choice: c.id } : undefined,
      'aria-label': c.aria || (c.detail ? `${c.label}, ${c.detail.charAt(0).toLowerCase()}${c.detail.slice(1)}` : c.label), title: c.detail || undefined, onClick: c.onPick },
    [el('span', { className: 'choice-card-icon', 'aria-hidden': 'true' }, [Icon(c.icon || 'arrow-right')]),
      el('span', { className: 'choice-card-body' }, [el('span', { className: 'choice-card-title' }, c.label)]),
      el('span', { className: 'choice-card-arrow', 'aria-hidden': 'true' }, [dirArrow(dir)])]);
  }));
}
