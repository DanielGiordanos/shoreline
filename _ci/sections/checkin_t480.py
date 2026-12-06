"""Client Check-In — the n480 build's own checks (Dec 5 2026): HIG Buttons, Context menus, Dock menus.
Most buttons showed nothing while pressed (Date of birth / Approximate age, Back, the quick answers, the consent choices, the
list rows, the calendar's arrows and title, "Did you mean …?"); on the iPad the calendar's days were 25 x 23, its arrows 22 x 22
and invisible until hovered, its title and month/year menus under 44; "Did you mean ana@gmail.com?" was 103 x 19."""
from core import *
from helpers import *

STYLE = "e=>{const s=getComputedStyle(e);return [s.transform,s.backgroundColor,s.opacity,s.filter,s.boxShadow].join('|')}"
SIZE = "s=>[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length).slice(0,9).map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]})"


async def ci(br, path='checkin/', vp=(820, 1180), touch=True):
    ctx, pg, errs = await new_page(br, vp=vp, touch=touch)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


async def pressed(pg, loc):
    await loc.scroll_into_view_if_needed(timeout=3000); bb = await loc.bounding_box()
    await pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(250)
    a = await loc.evaluate(STYLE); await pg.mouse.down(); await pg.wait_for_timeout(250)
    b = await loc.evaluate(STYLE); await pg.mouse.move(1, 1); await pg.mouse.up(); await pg.wait_for_timeout(150)
    return a != b


@section(id='c480', title='n480 · Check-In · Buttons, Context menus, Dock menus: every button shows it’s pressed; 44 pt calendar and “Did you mean …?” on touch; the month arrows always visible',
         apps=['checkin'], topics=['buttons', 'touch-targets', 'feedback'], engines=('chromium', 'webkit'))
async def s_c480(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        # press states, with a pointer
        ctx, pg, e = await ci(br, path, touch=False)
        got = {}
        got['Date of birth / Approximate age'] = await pressed(pg, pg.locator('#dobAgeBtn'))
        await pg.click('#langTrigger'); await pg.wait_for_timeout(300)
        got['language row'] = await pressed(pg, pg.locator('.lang-option').nth(2)); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.click('#species'); await pg.wait_for_timeout(300)
        got['species row'] = await pressed(pg, pg.locator('#speciesPanel .bc-opt').nth(1)); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.evaluate("current=3;update()"); await pg.wait_for_timeout(300)
        got['quick answer'] = await pressed(pg, pg.locator('.normal-btn').first)
        got['Back'] = await pressed(pg, pg.locator('#back'))
        await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(300)
        got['consent choice'] = await pressed(pg, pg.locator('label.choice').first)
        ok(f'Buttons · {path}: every button, choice and list row shows it’s pressed (none of these did): {[k for k, v in got.items() if not v] or "all"}', all(got.values()), got)
        errs += e; await ctx.close()
        # the calendar on touch
        ctx, pg, e = await ci(br, path)
        await pg.tap('#birthdayTrigger'); await pg.wait_for_timeout(450)
        nav = await pg.evaluate("['calPrev','calNext'].map(i=>getComputedStyle(document.getElementById(i)).opacity)")
        days = await pg.evaluate(SIZE, '.vca-cal-day'); arrows = await pg.evaluate(SIZE, '.vca-cal-nav'); title = await pg.evaluate(SIZE, '#calTitle')
        await pg.tap('#calTitle'); await pg.wait_for_timeout(300)
        sel = await pg.evaluate(SIZE, '.vca-cal-jump select')
        big = lambda xs: bool(xs) and all(w >= 44 and h >= 44 for w, h in xs)
        ok(f'Buttons · {path}: on touch the calendar’s days, arrows and title are 44 pt, the month/year menus stay 44 or more (days were 25 × 23, arrows 22 × 22)',
           big(days) and big(arrows) and title and title[0][1] >= 44 and sel and all(h >= 44 for w, h in sel), [days[:2], arrows, title, sel])
        ok(f'Buttons · {path}: the month arrows are visible without hovering (they were invisible on the iPad)', nav == ['1', '1'], nav)
        # "Did you mean …?"
        await pg.keyboard.press('Escape'); await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(300)
        await pg.fill('#email', 'ana@gmial.com'); await pg.locator('#email').blur(); await pg.wait_for_timeout(400)
        hit = await pg.evaluate("""(()=>{const b=document.querySelector('.ci-fix'),r=b.getBoundingClientRect(),m=document.getElementById('email').getBoundingClientRect();
          const at=(x,y)=>{const e=document.elementFromPoint(x,y);return !!e&&(e===b||b.contains(e))};
          return {h:Math.round(r.height),top:at(r.left+r.width/2,r.top-4),below:at(r.left+r.width/2,r.bottom+16),side:at(r.left-6,r.top+r.height/2),
                  input:document.elementFromPoint(m.left+m.width/2,m.bottom-2)===document.getElementById('email')}})()""")
        await pg.mouse.click(*(await pg.evaluate("(()=>{const r=document.querySelector('.ci-fix').getBoundingClientRect();return [r.left+r.width/2,r.bottom+14]})()")))
        await pg.wait_for_timeout(300); fixed = await pg.evaluate("document.getElementById('email').value")
        ok(f'Buttons · {path}: on touch “Did you mean ana@gmail.com?” answers a tap anywhere in 44 pt around it (it was 19 tall), and the email field keeps its own taps',
           hit['top'] and hit['below'] and hit['side'] and hit['input'] and fixed == 'ana@gmail.com', [hit, fixed])
        errs += e; await ctx.close()
        # a phone: the wider calendar stays on screen
        ctx, pg, e = await ci(br, path, vp=(375, 812))
        await pg.tap('#birthdayTrigger'); await pg.wait_for_timeout(450)
        r = await pg.evaluate("(()=>{const r=document.getElementById('birthdayCalendar').getBoundingClientRect(),d=document.querySelector('.vca-cal-day').getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(d.height),document.documentElement.scrollWidth]})()")
        ok(f'Buttons · {path}: on an iPhone the calendar has 44 pt days and stays 16 px inside the window: {r}', r[0] >= 16 and r[1] <= 359 and r[2] >= 44 and r[3] <= 375, r)
        errs += e; await ctx.close()
    ok('No page errors (n480)', not errs, errs)
