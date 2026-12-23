"""SGVP — the n549 build's own checks (Dec 16 2026): HIG Printing (moved up by Daniel), Offering help, Onboarding. Assets left out.
A curriculum printed as a screenshot: dark, with the Ask box, search and buttons, and the plan cut off after Block 08. Mentors and
the Shadow schedule printed dark. A profile's Print button showed only while editing. On every intern curriculum the Vacation /
CE hours box was invisible and sat in the middle of the screen catching clicks. Tooltips repeated their control's name."""
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
SHOWN = "(sel)=>[...document.querySelectorAll(sel)].some(e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.display!=='none'&&cs.visibility!=='hidden'})"


async def page(br, path, user=INTERN, dark=True):
    ctx, pg, errs = await new_page(br, user=user, dark=dark)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


async def printing(pg):
    """what the page looks like printed: beforeprint, then print media"""
    await pg.evaluate("window.dispatchEvent(new Event('beforeprint'))")
    await pg.emulate_media(media='print'); await pg.wait_for_timeout(300)


@section(id='s549', title='n549 · SGVP · Printing, Offering help: the curriculum prints as a one-page plan; every page has Print and prints light; the hours box is back',
         apps=['sgvp'], topics=['printing', 'help'], engines=('chromium', 'webkit'))
async def s_s549(br):
    errs = []
    # 1. a curriculum: Print in the sub-nav; printed, the whole year fits the page, nothing to click, light, with a heading
    for path, title in (('sgvp/interns/kristi-wenger/curriculum/', 'Kristi Wenger'), ('sgvp/', 'Graduate Veterinarian Program')):
        ctx, pg, e = await page(br, path)
        btn = await pg.evaluate("(()=>{const b=document.querySelector('#pvxSubnav .pvx-actions #pvxPrintBtn');return b?[b.textContent.trim(),getComputedStyle(b).display!=='none']:null})()")
        ok(f'Printing · {path}: a Print button in the sub-nav', btn == ['Print', True], btn)
        await printing(pg)
        r = await pg.evaluate("""(()=>{const t=document.getElementById('currTable'),pc=t.getBoundingClientRect(),h=document.querySelector('html.pvx-pp #pvxPrint .pp-head')||document.querySelector('.pvx-print-head');
          const ths=[...t.querySelectorAll('thead th')];const last=ths[ths.length-1].getBoundingClientRect();
          const sc=document.getElementById('pvxPlanScroll');return {fits:last.right<=innerWidth+1&&pc.right<=innerWidth+1&&t.scrollWidth<=sc.clientWidth+1&&getComputedStyle(sc).overflowX==='visible',cols:ths.length,head:h?[h.querySelector('h1').textContent,/Printed /.test(h.textContent),getComputedStyle(h).display]:null,
            dark:document.body.classList.contains('dark'),bg:getComputedStyle(document.body).backgroundColor}})()""")
        ok(f'Printing · {path}: every block column fits across the page', r['fits'] and r['cols'] >= 11, r)
        ok(f'Printing · {path}: printed with a heading (“{title}”, the date printed), in light colours', r['head'] and r['head'][0] == title and r['head'][1] and r['head'][2] == 'flex'
           and not r['dark'] and r['bg'] in ('rgb(255, 255, 255)', 'rgba(0, 0, 0, 0)'), r)
        hidden = await pg.evaluate("[" + ",".join(f"({SHOWN})('{s}')" for s in ('#pvxAskForm', '#pvxActs', '.page-content>.toolbar', '#btnMyCurr', '.site-footer', '.curr-hero', '#pvxSubnav', '#pvxTopnav')) + "]")
        ok(f'Printing · {path}: nothing to click is printed (Ask, filters, buttons, the view switch, footer, hero, the bars)', not any(hidden), hidden)
        await pg.emulate_media(media='screen'); await pg.evaluate("window.dispatchEvent(new Event('afterprint'))"); await pg.wait_for_timeout(200)
        ok(f'Printing · {path}: after printing, the page is dark again', await pg.evaluate("document.body.classList.contains('dark')"))
        errs += e; await ctx.close()
    # ...and the printed plan is one page wide and one page long (a real PDF)
    ctx, pg, e = await page(br, 'sgvp/')
    if ENGINE == 'chromium':
        await printing(pg)
        pdf = await pg.pdf(format='Letter', print_background=True, prefer_css_page_size=True)
        import re
        pages = len(re.findall(rb'/Type\s*/Page[^s]', pdf))
        ok('Printing · the Overview prints in 2 landscape pages: the plan, then holidays, time off and the legends', pages == 2, pages)
    errs += e; await ctx.close()
    # 2. Mentors and the Shadow schedule: Print, and they print light with a heading
    for path, title in (('sgvp/mentors/', 'Graduate Veterinarian Mentors'), ('sgvp/shadow-schedule/', '2026 – 2027 intern shadow rotations')):
        ctx, pg, e = await page(br, path)
        ok(f'Printing · {path}: a Print button in the sub-nav', await pg.evaluate(f"({SHOWN})('#pvxSubnav #pvxPrintBtn')"))
        await printing(pg)
        r = await pg.evaluate("(()=>{const h=document.querySelector('.pvx-print-head');return [h&&h.querySelector('h1').textContent,document.body.classList.contains('dark'),getComputedStyle(document.body).backgroundColor]})()")
        ok(f'Printing · {path}: prints light with the heading “{title}”', r[0] == title and r[1] is False, r)
        hidden = await pg.evaluate("[" + ",".join(f"({SHOWN})('{s}')" for s in ('.bg-orb-1', '.site-footer', '#searchInput', '#pvxSubnav')) + "]")
        ok(f'Printing · {path}: no background, footer, search or bars on paper', not any(hidden), hidden)
        if 'shadow' in path:
            r = await pg.evaluate("(()=>{const t=[...document.querySelectorAll('table')][0];return t?[t.getBoundingClientRect().right<=innerWidth+1,/SUN/i.test(t.innerText)]:null})()")
            ok('Printing · Shadow schedule: the whole week (through Sunday) is on the page', r == [True, True], r)
        errs += e; await ctx.close()
    # 3. a profile: Print shows to everyone, not only while editing
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/')
    r = await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#pvxSubnav button')].find(x=>x.textContent.trim()==='Print');return b?getComputedStyle(b).display!=='none'&&b.getBoundingClientRect().width>0:null})()")
    ok('Printing · a profile: an intern sees Print (it showed only while the coordinator edited)', r is True, r)
    errs += e; await ctx.close()
    # 4. the hours box on an intern curriculum: visible under Holidays and time off, nothing invisible mid-screen
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/curriculum/')
    r = await pg.evaluate("""(()=>{const a=document.querySelector('#pvxOff .pvx-allow');const h=document.elementFromPoint(innerWidth/2,innerHeight/2);
      return [!!a&&getComputedStyle(a).position!=='fixed'&&+getComputedStyle(a).opacity===1&&/Vacation/.test(a.innerText), !!(h&&h.closest('#pvxOff .pvx-allow, .pvx-al:not(.open)'))]})()""")
    ok('An intern curriculum: Vacation / CE hours show under Holidays and time off, and nothing invisible sits mid-screen catching clicks', r == [True, False], r)
    # the sheets' alert box still works (it keeps .pvx-al)
    r = await pg.evaluate("[...document.styleSheets].some(s=>{try{return [...s.cssRules].some(x=>x.selectorText==='.pvx-al'&&/fixed/.test(x.style.position))}catch(e){return false}})")
    ok('…and the alert box keeps its own style', r is True, r)
    # 5. Offering help: tooltips don't repeat the label; a phone link's tooltip gives the number
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/mentors/')
    a = pg.locator('a[href^="tel:"]').first
    if await a.count():
        await a.hover(); await pg.wait_for_timeout(200)
        r = [await a.get_attribute('title'), await a.get_attribute('href')]
        ok('Offering help · a phone link’s tooltip gives the number (“Call (203) …”), not just “Call”', bool(r[0]) and r[0].startswith('Call (') and r[0] != 'Call', r)
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/shadow-schedule/', ADMIN)
    b = pg.locator('#pvxEditBtn')
    await b.hover(); await pg.wait_for_timeout(200)
    ok('Offering help · “Edit” has no tooltip that only says “Edit”', await b.get_attribute('title') is None, await b.get_attribute('title'))
    errs += e; await ctx.close()
    ok('n549 pages: no script errors', not errs, errs[:3])
