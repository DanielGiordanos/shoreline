"""n625 · Grid against the HIG: Color wells, Combo boxes, Digit entry views (round 26 of Grid's own pass)."""
import copy, json
from core import *
from helpers import *
from grid_t600 import U600, W600
from grid_t608 import OPEN

LONG = "Check every discharge packet for the after-hours phone number and the recheck date before the owner leaves the building"
COMMITS = {"weeks": {
    "2026-09-28": [{"said": "Call back every P1 within an hour", "owner": "Dr. Ruiz", "saw": "", "status": "Done"},
                   {"said": LONG, "owner": "Dr. Alvarez-Whitfield", "saw": "", "status": "Done"}],
    "2026-10-05": [{"said": "Second triage nurse on Saturdays", "owner": "Ops", "saw": "Waits down 4 min", "status": "In progress"},
                   {"said": "Post the ICU census at 7 AM huddle", "owner": "Dr. Alvarez-Whitfield", "saw": "", "status": "New"}]}}
W625 = copy.deepcopy(W600)
W625["acts"] = [["Second triage nurse on Saturdays", "Ops", "Waits down 4 min", "● Done"]]   # this week's report says it was done
SEED625 = "(function(){var s=%s; for (var k in s) window.__fs[k]=s[k];})();" % json.dumps({"grid_reports/2026-10-12": W625})
SEEDC = 'window.__fs["grid_config/commitments"]=%s;' % json.dumps(COMMITS)
LIST = """(()=>{const l=document.getElementById('rp-cbl'); if(!l) return null; return {opts:[...l.querySelectorAll('[role=option]')].map(o=>o.dataset.v),
  owners:[...l.querySelectorAll('[role=option]')].map(o=>o.dataset.o||''), heads:[...l.querySelectorAll('.rp-cbh')].map(h=>h.textContent),
  tall:Math.min(...[...l.querySelectorAll('[role=option]')].map(o=>o.getBoundingClientRect().height)), wraps:[...l.querySelectorAll('[role=option]')].every(o=>o.scrollWidth<=o.clientWidth+1),
  inside:(()=>{const r=l.getBoundingClientRect(), f=l.parentNode.getBoundingClientRect(); return r.left>=f.left-1 && r.right<=f.right+1})()}})()"""
ROW = """(()=>{const row=[...document.querySelectorAll('#rp-commit .rp-row.c')].find(x=>x.querySelector('[data-k=said]').value); return row?[row.querySelector('[data-k=said]').value,row.querySelector('[data-k=owner]').value, !document.querySelector('#rp-commit .rp-dirty').hidden]:null})()"""


async def open_report(br, vp, touch, dark=False):
    ctx, pg, errs = await new_page(br, user=U600, vp=vp, dark=dark, seed=False, touch=touch)
    await ctx.add_init_script(SEED625); await ctx.add_init_script(SEEDC)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN + " && !!document.querySelector('#rp-commit')", 15000); await pg.wait_for_timeout(500)
    return ctx, pg, errs


@section(id='t625', title='n625 · Grid: Color wells, Combo boxes, Digit entry views (the commitments\' We said and Owner are combo boxes with the likeliest choices first)',
         apps=['grid'], topics=['combo-boxes', 'entering-data', 'hig'], engines=('chromium', 'webkit'))
async def s_t625(br):
    ctx, pg, errs = await open_report(br, (1440, 900), False)
    said = pg.locator('#rp-commit [data-k=said]').last
    await said.scroll_into_view_if_needed(); await said.focus(); await pg.wait_for_timeout(150)
    shut = await pg.evaluate(LIST)
    await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(200)
    a = await pg.evaluate(LIST)
    ad = await pg.evaluate("[document.activeElement.getAttribute('role'), document.activeElement.getAttribute('aria-expanded'), document.activeElement.getAttribute('aria-activedescendant')]")
    ok('n625 (HIG Combo boxes): on a Mac, We said suggests last week\'s unfinished commitments first, then earlier ones (it offered nothing); this week\'s report has the last word on what got done',
       shut is None and a and a['heads'] == ['Not done last week', 'Earlier'] and a['opts'][0] == 'Post the ICU census at 7 AM huddle'
       and 'Second triage nurse on Saturdays' in a['opts'][1:] and 'Call back every P1 within an hour' in a['opts'], (shut, a))
    ok('n625: the field is a combo box to VoiceOver: expanded, with the first choice active after the down arrow', ad == ['combobox', 'true', 'rp-cbo0'], ad)
    ok('n625: a long earlier commitment wraps inside the field\'s width instead of being cut', a and a['wraps'] and a['inside'] and LONG in a['opts'], a and [a['wraps'], a['inside']])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    e = await pg.evaluate("[!document.getElementById('rp-cbl'), document.getElementById('rp').hidden, document.activeElement.dataset.k]")
    ok('n625: Esc closes the list and leaves the report open, with the focus in the field', e == [True, False, 'said'], e)
    await said.type('call'); await pg.wait_for_timeout(200)
    t = await pg.evaluate(LIST)
    await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    row = await pg.evaluate(ROW)
    ok('n625: typing filters by the start of a word; Return picks, and an earlier commitment brings its owner into an empty Owner ("Not saved yet" shows)',
       t and t['opts'] == ['Call back every P1 within an hour'] and row == ['Call back every P1 within an hour', 'Dr. Ruiz', True] and await pg.evaluate("!document.getElementById('rp-cbl')"), (t, row))
    ow = pg.locator('#rp-commit [data-k=owner]').last
    await ow.scroll_into_view_if_needed()
    await pg.locator('#rp-commit .rp-cbx').last.click(); await pg.wait_for_timeout(200)
    o = await pg.evaluate(LIST)
    nm = await pg.evaluate("(()=>{const i=document.querySelectorAll('#rp-commit [data-k=owner]'); const x=i[i.length-1]; return [x.getAttribute('role'), document.getElementById(x.getAttribute('aria-labelledby')).textContent, document.activeElement===x, !!document.querySelector('#rp datalist, #rp [list]')]})()")
    ok('n625: Owner\'s chevron opens the owners most recently used first (it was the browser\'s A–Z list): one just typed in this form, then last week\'s, the more often used first',
       o and o['heads'] == ['Owners so far'] and o['opts'][:3] == ['Dr. Ruiz', 'Dr. Alvarez-Whitfield', 'Ops'], o)
    ok('n625: Owner is a combo box named "Owner", the chevron puts the focus in it, and the browser\'s datalist is gone', nm == ['combobox', 'Owner', True, False], nm)
    await pg.locator('#rp-commit .rp-cbx').last.click(); await pg.wait_for_timeout(150)
    ok('n625: the chevron again closes the list', await pg.evaluate("!document.getElementById('rp-cbl')"))
    ok('n625: no page errors (Mac)', not errs, errs)
    await ctx.close()

    ctx, pg, errs = await open_report(br, (390, 844), True, dark=True)
    said = pg.locator('#rp-commit [data-k=said]').last
    await said.scroll_into_view_if_needed(); await said.tap(); await pg.wait_for_timeout(350)
    p = await pg.evaluate(LIST)
    chev = await pg.evaluate("getComputedStyle(document.querySelector('#rp-commit .rp-cbx')).display")
    ok('n625: on an iPhone, tapping the empty We said shows the suggestions (no chevron on touch), each row at least 44 pt',
       p and p['opts'][0] == 'Post the ICU census at 7 AM huddle' and p['tall'] >= 44 and chev == 'none', (p, chev))
    await pg.locator('#rp-cbl [role=option]').first.tap(); await pg.wait_for_timeout(300)
    row = await pg.evaluate(ROW)
    ok('n625: tapping a suggestion fills We said and its owner, and closes the list', row == ['Post the ICU census at 7 AM huddle', 'Dr. Alvarez-Whitfield', True] and await pg.evaluate("!document.getElementById('rp-cbl')"), row)
    ok('n625: no page errors (iPhone)', not errs, errs)
    await ctx.close()
