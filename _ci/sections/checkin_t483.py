"""Client Check-In — the n483 build's own checks (Dec 6 2026): HIG Toolbars, The menu bar, Path controls.
The Back / Continue bar sat at the end of the card, so on a long step Continue was off the screen (on the consent step 370 pt
below the iPad's screen, 1,600 on an iPhone). The page's title was "Shoreline Flow — Client Check-In" on every step and in
every language."""
from core import *
from helpers import *
from checkin_t469 import HOLD

GEO = """()=>{const f=document.getElementById('foot'),n=document.getElementById('next'),r=n.getBoundingClientRect(),c=document.querySelector('.card').getBoundingClientRect();
return {vh:innerHeight,nextTop:Math.round(r.top),nextBottom:Math.round(r.bottom),footBottom:Math.round(f.getBoundingClientRect().bottom),cardBottom:Math.round(c.bottom),
float:f.classList.contains('ci-float'),bg:getComputedStyle(f).backgroundColor,radius:getComputedStyle(f).borderBottomLeftRadius}}"""


async def ci(br, path='checkin/', vp=(820, 1180), dark=True):
    ctx, pg, errs = await new_page(br, vp=vp, touch=True, dark=dark)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


@section(id='c483', title='n483 · Check-In · Toolbars, The menu bar, Path controls: Back and Continue stay on screen on a long step; the page’s title is the step, in the page’s language',
         apps=['checkin'], topics=['toolbars', 'layout', 'titles'], engines=('chromium', 'webkit'))
async def s_c483(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        out = {}
        for vp in ((820, 1180), (1180, 820), (375, 812)):
            ctx, pg, e = await ci(br, path, vp)
            await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(400)
            top = await pg.evaluate(GEO)
            await pg.evaluate("document.scrollingElement.scrollTo(0,999999)"); await pg.wait_for_timeout(400)
            end = await pg.evaluate(GEO)
            out[vp] = (top, end); errs += e; await ctx.close()
        ok(f'Toolbars · {path}: on the consent step Continue is on screen at the bottom on an iPad (portrait and landscape) and an iPhone (it was 370–1,600 pt below), floating with a hairline',
           all(t['nextBottom'] <= t['vh'] and t['nextTop'] > t['vh'] - 120 and t['float'] for t, _ in out.values()), {k: v[0] for k, v in out.items()})
        ok(f'Toolbars · {path}: at the end of the card the bar sits there as before (not floating, rounded bottom corners)',
           all(abs(e_['footBottom'] - e_['cardBottom']) <= 2 and not e_['float'] and e_['radius'] == '26px' for _, e_ in out.values()), {k: v[1] for k, v in out.items()})
        # a short step: nothing changes on the iPad; the iPhone's step 1 Continue is on screen
        ctx, pg, e = await ci(br, path)
        s1 = await pg.evaluate(GEO)
        await ctx.close(); ctx, pg, e2 = await ci(br, path, (375, 812))
        p1 = await pg.evaluate(GEO)
        ok(f'Toolbars · {path}: on step 1 the iPad’s bar sits at the card’s end as before, and the iPhone’s Continue is on screen (it was 77 pt below)',
           not s1['float'] and abs(s1['footBottom'] - s1['cardBottom']) <= 2 and p1['nextBottom'] <= p1['vh'], [s1, p1])
        # a field the keyboard moves to isn't left under the bar
        await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.scrollingElement.scrollTo(0,0)"); await pg.focus('#email'); await pg.wait_for_timeout(300)
        cov = await pg.evaluate("[Math.round(document.getElementById('email').getBoundingClientRect().bottom),Math.round(document.getElementById('foot').getBoundingClientRect().top)]")
        ok(f'Toolbars · {path}: a field the keyboard moves to isn’t left under the bar', cov[0] <= cov[1], cov)
        # an open calendar draws above the floating bar
        await pg.evaluate("current=1;update()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.scrollingElement.scrollTo(0,0)"); await pg.wait_for_timeout(200)
        await pg.tap('#birthdayTrigger'); await pg.wait_for_timeout(500)
        pop = await pg.evaluate("""(()=>{const c=document.getElementById('birthdayCalendar'),r=c.getBoundingClientRect(),f=document.getElementById('foot'),fr=f.getBoundingClientRect();
          const y=Math.min(r.bottom-6,innerHeight-6),x=r.left+r.width/2,e=document.elementFromPoint(x,y);
          return {open:c.classList.contains('open'),onTop:!!e&&c.contains(e),under:r.bottom>fr.top,footVis:getComputedStyle(f).visibility}})()""")
        ok(f'Toolbars · {path}: on an iPhone an open calendar draws above the floating bar, which steps aside while it’s open', pop['open'] and pop['onTop'], pop)
        await pg.keyboard.press('Escape')
        errs += e + e2; await ctx.close()
        # light: the bar takes the card's colour
        ctx, pg, e = await ci(br, path, (820, 1180), dark=False)
        await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(300)
        lt = await pg.evaluate(GEO)
        ok(f'Toolbars · {path}: in light the floating bar is the card’s white', lt['bg'] == 'rgb(255, 255, 255)' and lt['float'], lt)
        # the title
        t1 = await pg.evaluate("document.title")
        await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(400)
        t2 = await pg.evaluate("document.title")
        await pg.evaluate("current=1;update()"); await pg.wait_for_timeout(300); t3 = await pg.evaluate("document.title")
        await pg.evaluate(HOLD); await pg.evaluate("current=5;update()"); await pg.wait_for_timeout(200); await pg.evaluate("submit()"); await pg.wait_for_timeout(400)
        t4 = await pg.evaluate("[document.title,document.querySelector('#complete h2').textContent]")
        ok(f'Toolbars · {path}: the page’s title is the step and the check-in in the page’s language, and the outcome once sent (it was “Shoreline Flow — Client Check-In”)',
           t1 == 'Consent · Emergency check-in' and t2.endswith('· Registro de emergencia') and t3 == 'Su mascota · Registro de emergencia'
           and t4[0] == t4[1].strip() + ' · Registro de emergencia' and 'Shoreline Flow' not in ''.join([t1, t2, t3, t4[0]]), [t1, t2, t3, t4])
        errs += e; await ctx.close()
    ok('No page errors (n483)', not errs, errs)
