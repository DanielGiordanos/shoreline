"""Client Check-In — the n471 build's own checks (Dec 1 2026): HIG Managing accounts, Managing notifications, Modality.
The privacy question for an idle iPad ("Still checking in?") opened on top of an open language menu, date-of-birth calendar
or species list, so two layers showed at once, and after "Continue" from over the calendar focus was lost. The language menu
(86 % fill) let the form behind it show through."""
import re
from core import *
from helpers import *

STATE = """(()=>({lang:document.getElementById('langMenu').classList.contains('open'),cal:document.getElementById('birthdayCalendar').classList.contains('open'),
species:document.getElementById('species').getAttribute('aria-expanded'),idle:document.getElementById('ciIdle').classList.contains('show'),focus:document.activeElement.id}))()"""


async def ci(br, idle='9e9', dark=True):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=False, dark=dark)
    await ctx.add_init_script(f"window.__ciIdleMs=[{idle},9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


def alpha(c):
    m = re.match(r'rgba?\(([^)]*)\)', c or '')
    if not m: return 0
    p = [x.strip() for x in m.group(1).replace('/', ',').split(',')]
    return float(p[3]) if len(p) > 3 else 1.0


@section(id='c471', title='n471 · Check-In · Managing accounts, Managing notifications, Modality: the idle question never opens over another layer and gives focus back to what opened it; the language menu is readable over the form',
         apps=['checkin'], topics=['modality', 'sheets', 'materials'], engines=('chromium', 'webkit'))
async def s_c471(br):
    errs = []
    res = {}
    for what, opener, back in (('lang', '#langTrigger', 'langTrigger'), ('cal', '#birthdayTrigger', 'birthdayTrigger'), ('species', '#species', 'species')):
        ctx, pg, e = await ci(br, idle=1500)
        await pg.fill('#petName', 'Layla'); await pg.click(opener); await pg.wait_for_timeout(300)
        before = await pg.evaluate(STATE)
        await pg.wait_for_function("document.getElementById('ciIdle').classList.contains('show')", timeout=6000); await pg.wait_for_timeout(200)
        during = await pg.evaluate(STATE)
        await pg.click('#ciIdleGo'); await pg.wait_for_timeout(300)
        after = await pg.evaluate(STATE)
        res[what] = [before, during, after, back]
        errs += e; await ctx.close()
    def opened(s, w): return s['lang'] if w == 'lang' else s['cal'] if w == 'cal' else s['species'] == 'true'
    ok('Modality · one layer at a time: when “Still checking in?” appears, the open language menu, calendar or species list closes first (it stayed open underneath)',
       all(opened(v[0], w) and v[1]['idle'] and not opened(v[1], w) and v[1]['focus'] == 'ciIdleGo' for w, v in res.items()), res)
    ok('Modality · after “Continue”, focus goes back to the control that opened the layer: Language, Date of birth, Species (from the calendar it was lost)',
       all(not v[2]['idle'] and v[2]['focus'] == v[3] for v in res.values()), {k: [v[2], v[3]] for k, v in res.items()})
    # the language menu's fill, dark and light
    fills = {}
    for dark in (True, False):
        ctx, pg, e = await ci(br, dark=dark)
        await pg.click('#langTrigger'); await pg.wait_for_timeout(350)
        fills['dark' if dark else 'light'] = await pg.evaluate("getComputedStyle(document.getElementById('langMenu')).backgroundColor")
        errs += e; await ctx.close()
    ok('Materials (seen in n470) · the language menu is 97 % opaque in dark and light, so the form behind it no longer shows between its rows (it was 86 %)',
       all(alpha(v) >= 0.95 for v in fills.values()), fills)
    # already so: Escape closes the menu and returns focus; the urgent notice needs its button
    ctx, pg, e = await ci(br)
    await pg.focus('#langTrigger'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    o = await pg.evaluate(STATE); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250); c = await pg.evaluate(STATE)
    ok('Modality · the language menu closes with Escape and focus stays on Language',
       o['lang'] and not c['lang'] and c['focus'] == 'langTrigger', [o, c])
    errs += e; await ctx.close()
    ok('No page errors (n471)', not errs, errs)
