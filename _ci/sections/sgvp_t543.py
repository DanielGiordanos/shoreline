"""SGVP — the n543 build's own checks (Dec 11 2026): HIG Motion, Privacy, SF Symbols. Assets is left out (Daniel is updating it).
Every SGVP page asked Google for a font nothing used (all text is the system font), telling a third party each time someone opened a
page. The current block's badge pulsed again on every redraw (My curriculum / Entire class, the legend, the plan pager), so the same
cue kept replaying while someone worked. The profile's writing fields (feedback, time-off reasons, notes, links) let the browser keep and
offer what was typed before."""
from core import *
from helpers import *

INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
PAGES = ('sgvp/', 'sgvp/interns/kristi-wenger/curriculum/', 'sgvp/interns/kristi-wenger/', 'sgvp/mentors/', 'sgvp/shadow-schedule/')
PULSES = "()=>document.getAnimations().filter(a=>a.animationName==='badge-pulse'&&a.playState==='running').length"
FIELDS = """()=>[...document.querySelectorAll('textarea,input[type=text],input[type=url],input[type=search],input:not([type])')]
  .map(i=>[i.id||i.name||i.className,i.getAttribute('autocomplete')||''])"""


async def page(br, path, vp=(1440, 900), wait=2500):
    ctx, pg, errs = await new_page(br, user=INTERN, vp=vp)
    hosts = set()
    pg.on('request', lambda r: hosts.add(r.url.split('/')[2]))
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(wait)
    return ctx, pg, errs, hosts


@section(id='s543', title='n543 · SGVP · Motion, Privacy, SF Symbols: no font request to Google; the current badge pulses once at open, not on every redraw; profile writing fields aren’t kept by the browser',
         apps=['sgvp'], topics=['motion', 'privacy'], engines=('chromium', 'webkit'))
async def s_s543(br):
    errs = []
    # 1. privacy: no third-party font request (Firebase's gstatic stays)
    for path in PAGES:
        ctx, pg, e, hosts = await page(br, path)
        bad = sorted(h for h in hosts if 'fonts.' in h or 'googleapis.com' in h and 'firestore' not in h and 'identitytoolkit' not in h and 'securetoken' not in h)
        css = await pg.evaluate("[...document.querySelectorAll('style')].some(s=>/fonts\\.googleapis/.test(s.textContent))")
        ok(f'Privacy · {path}: opening the page asks no one else for a font (it asked fonts.googleapis.com for Inter, which nothing used)', not bad and not css, [bad, css])
        errs += e; await ctx.close()
    # 2. motion: the badge pulses at open, then stays still through redraws
    ctx, pg, e, _ = await page(br, 'sgvp/', wait=1200)
    first = await pg.evaluate(PULSES)
    await pg.wait_for_timeout(2600)
    after = []
    for sel, what in (('.vt-btn:not(.active)', 'My curriculum'), ('.vt-btn:not(.active)', 'Entire class'), ('.legend-item', 'legend'), ('.pvx-pn:last-of-type', 'plan pager')):
        el = pg.locator(sel).first
        if await el.count() and await el.is_visible():
            await el.click(); await pg.wait_for_timeout(450)
            after.append([what, await pg.evaluate(PULSES)])
    ok('Motion · Overview: the current badge pulses when the page opens', first >= 1, first)
    ok('Motion · Overview: switching My curriculum / Entire class, the legend and the plan pager don’t replay the pulse', len(after) >= 3 and all(n == 0 for _, n in after), after)
    errs += e; await ctx.close()
    ctx, pg, e, _ = await page(br, 'sgvp/interns/kristi-wenger/curriculum/', wait=3600)
    for sel in ('.legend-item', '.pvx-pn:last-of-type'):
        el = pg.locator(sel).first
        if await el.count() and await el.is_visible():
            await el.click(); await pg.wait_for_timeout(450)
    n = await pg.evaluate(PULSES)
    ok('Motion · a curriculum: redraws don’t replay the current badge’s pulse', n == 0, n)
    errs += e; await ctx.close()
    # 3. privacy: profile writing fields aren't remembered by the browser; sign-in keeps its autofill
    ctx, pg, e, _ = await page(br, 'sgvp/interns/kristi-wenger/')
    f = dict(await pg.evaluate(FIELDS))
    want = ('fxT', 'fxD', 'fxCustom', 'fxAudId', 'fxLink', 'fxLinkT', 'toReason', 'toInternNote', 'toAdminNote')
    ok('Privacy · profile: feedback, time-off reasons, notes and links don’t let the browser keep or offer earlier entries', all(f.get(k) == 'off' for k in want), {k: f.get(k) for k in want})
    lg = await pg.evaluate("[document.getElementById('loginUser')?.getAttribute('autocomplete'),document.getElementById('loginPass')?.getAttribute('autocomplete')]")
    ok('Privacy · profile: sign-in still offers the saved email and password', lg == ['email', 'current-password'], lg)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:4])
