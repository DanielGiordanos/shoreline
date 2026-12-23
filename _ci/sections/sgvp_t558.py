"""SGVP — the n558 build's own checks (Dec 22 2026): HIG Tab views, Activity views, Buttons, Context menus. Most buttons didn't
answer a press; only an admin's Move menu existed; and editing a profile renamed its own buttons and dialogs, because untagged
text was given keys the page's fields already had."""
from core import *
from helpers import *
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
SLUGS = ['alexa-vander-ploeg', 'benjamin-kerns', 'jordan-hanson', 'kristi-wenger', 'marissa-peck', 'rachel-eberle', 'sarah-herron']
ITEMS = "[...document.querySelectorAll('.pvx-cx [role^=menuitem]')].map(b=>b.textContent.trim())"


async def page(br, path, user=INTERN, vp=(1440, 900)):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, dark=True)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s558', title='n558 · SGVP · Buttons answer a press; context menus on the plan and Mentors; editing a profile leaves its buttons alone',
         apps=['sgvp'], topics=['buttons', 'context menus'], engines=('chromium', 'webkit'))
async def s_s558(br):
    errs, bad = [], []
    for s in SLUGS:
        ctx, pg, e = await page(br, f'sgvp/interns/{s}/', ADMIN)
        r = await pg.evaluate("""(()=>{const m={};document.querySelectorAll('[data-key]').forEach(x=>m[x.dataset.key]=(m[x.dataset.key]||0)+1);
          return [Object.keys(m).filter(k=>/^(auto|text)-/.test(k)&&m[k]>1),document.getElementById('faToggleTxt').textContent.trim(),document.getElementById('faToggle').isContentEditable||!!document.querySelector('#faToggle [data-key],.fx-scrim [data-key]'),document.querySelector('.qh-role').textContent.trim(),document.getElementById('toTitle').textContent,document.getElementById('faAdd').textContent.trim(),document.getElementById('toManage').textContent.trim()]})()""")
        if r != [[], 'Edit updates', False, 'Graduate Veterinarian Program Coordinator', 'Time-off requests', 'Add update…', 'Manage requests…']: bad.append((s, r))
        errs += e; await ctx.close()
    ok('Buttons · 7 profiles, editing: the page’s own buttons and dialogs keep their names, no two texts share a key, and buttons that ask for more end in …', not bad, bad[:2])
    miss = []
    for path, u, sels in (('sgvp/', INTERN, ['.pvx-print-btn', '.pvx-ask-ex', '.pvx-ck-b', '#btnMyCurr', '.pvx-pn', '#currSvcChips .chip:nth-child(2)', '#currTbody .block-cell', 'button.svc-name', '.pvx-td']),
                          ('sgvp/mentors/', INTERN, ['.pvx-print-btn', 'button.qa-btn', '.read-bio']), ('sgvp/shadow-schedule/', INTERN, ['.pvx-print-btn']),
                          ('sgvp/interns/kristi-wenger/', INTERN, ['.qh-act', '.mn-readbio'])):
        ctx, pg, e = await page(br, path, u)
        for q in sels:
            l = pg.locator(q + ':visible').first; await l.scroll_into_view_if_needed(); b = await l.bounding_box()
            await pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); await pg.mouse.down(); f = ''
            for _ in range(20):   # it fades to dark; a busy machine is slow
                await pg.wait_for_timeout(120); f = await l.evaluate("e=>getComputedStyle(e).filter")
                if f.startswith('brightness(0.88'): break
            await pg.mouse.move(2, 2); await pg.mouse.up()
            if not f.startswith('brightness(0.88'): miss.append((path, q, f))
        errs += e; await ctx.close()
    ok('Buttons · every kind of button darkens while it’s pressed', not miss, miss)

    ctx, pg, e = await page(br, 'sgvp/')
    c = pg.locator('#currTbody td[data-svc="em2"][data-block="05"] .block-cell'); await c.scroll_into_view_if_needed(); await c.click(button='right'); await pg.wait_for_timeout(300)
    r = await pg.evaluate(ITEMS)
    ok('Context menus · a block in the plan, for an intern: details, and highlight the service or its interns', r == ['Show details', 'Highlight Emergency Medicine II', 'Highlight Jordan Hanson', 'Highlight Rachel Eberle'], r)
    await pg.locator('.pvx-cx [role=menuitem]').nth(2).click(); await pg.wait_for_timeout(300)
    await c.click(button='right'); await pg.wait_for_timeout(300); r2 = await pg.evaluate(ITEMS)
    await pg.locator('.pvx-cx [role=menuitem]').first.click(); await pg.wait_for_timeout(600)
    r3 = await pg.evaluate("[document.querySelector('#svcDrawer').classList.contains('open'),document.querySelector('.pvx-dt tr.is-picked').dataset.block]")
    ok('Context menus · a highlight can be stopped from the same place; Show details opens that block', r2[2] == 'Stop highlighting Jordan Hanson' and r3 == [True, '05'], [r2, r3])
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/', ADMIN)
    c = pg.locator('#currTbody td[data-svc="em2"][data-block="05"] .cell-initials').first; await c.scroll_into_view_if_needed(); await c.click(button='right'); await pg.wait_for_timeout(300)
    r = await pg.evaluate("[document.querySelectorAll('.pvx-cx:not(.out)').length,document.querySelector('.pvx-cx [role=menu]').getAttribute('aria-label')]")
    ok('Context menus · an admin’s right-click on an intern is still Move, and only that', r[0] == 1 and r[1].startswith('Move Jordan Hanson'), r)
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/mentors/')
    await pg.locator('#pair-HG .mentor-photo').click(button='right'); await pg.wait_for_timeout(300); r = await pg.evaluate(ITEMS)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250); o = await pg.evaluate("document.getElementById('drawer').classList.contains('open')")
    await pg.locator('#pair-HG a.qa-btn').first.click(button='right'); await pg.wait_for_timeout(250); n = await pg.evaluate("document.querySelectorAll('.pvx-cx:not(.out)').length")
    ok('Context menus · a mentor’s card has one; a link in it keeps the browser’s own', r == ['Read biography', 'Show schedule', 'Email', 'Call'] and not o and n == 0, [r, o, n])
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
