"""SGVP — the n557 build's own checks (Dec 22 2026): HIG Lockups, Outline views, Split views. Assessment and Assets left out.
A service's details and a mentor's biography were a sheet over the page at every width: the page dimmed and shut off, a click
on another service only closed it, and nothing in the page said what was open. A biography always said "Available", whatever
the mentor's schedule (and card) said. From 1180 pt they're an inspector beside the page; narrower keeps the sheet."""
from core import *
from helpers import *

INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
CUR = ['sgvp/'] + [f'sgvp/interns/{s}/curriculum/' for s in ('alexa-vander-ploeg', 'benjamin-kerns', 'jordan-hanson', 'kristi-wenger', 'marissa-peck', 'rachel-eberle', 'sarah-herron')]
CELL = lambda s, b: f'#currTbody td[data-svc="{s}"][data-block="{b}"] .block-cell'
STATE = """(q)=>{const d=document.querySelector(q),r=d.getBoundingClientRect(),m=document.querySelector('.page-content'),c=getComputedStyle(m),pr=m.getBoundingClientRect().right-parseFloat(c.paddingRight);
  const ov=document.querySelector('#svcOverlay,#drawerOverlay');
  return {open:d.classList.contains('open'),role:d.getAttribute('role'),modal:d.getAttribute('aria-modal'),dim:+getComputedStyle(ov).opacity,scroll:document.body.style.overflow!=='hidden',beside:pr<=r.left,gap:Math.round(innerWidth-r.right),over:document.documentElement.scrollWidth-innerWidth,
    name:(document.getElementById(d.getAttribute('aria-labelledby'))||{}).textContent}}"""
MARKS = "[...document.querySelectorAll('.pvx-sel')].map(e=>e.dataset.block?e.dataset.svc+' '+e.dataset.block:e.dataset.svc||e.dataset.id||e.closest('.pair-row').id).sort().join(', ')"


async def page(br, path, vp=(1440, 900), user=INTERN, dark=True):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, dark=dark)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s557', title='n557 · SGVP · Split views: details are an inspector beside the page on a wide window, a sheet on a narrow one',
         apps=['sgvp'], topics=['split views', 'layout', 'focus'], engines=('chromium', 'webkit'))
async def s_s557(br):
    errs, bad = [], []
    for path in CUR:   # every curriculum: beside the page, nothing dimmed, marked where it's listed
        ctx, pg, e = await page(br, path)
        await pg.evaluate("q=>document.querySelector(q).scrollIntoView({block:'center',behavior:'instant'})", CELL('em2', '05')); await pg.wait_for_timeout(300)
        y = await pg.evaluate("q=>document.querySelector(q).getBoundingClientRect().top", CELL('em2', '05'))
        await pg.locator(CELL('em2', '05')).click(); await pg.wait_for_timeout(600)
        s = await pg.evaluate(STATE, '#svcDrawer'); dy = abs(y - await pg.evaluate("q=>document.querySelector(q).getBoundingClientRect().top", CELL('em2', '05')))
        await pg.locator(CELL('surg', '05')).click(timeout=4000); await pg.wait_for_timeout(300)   # one click shows another
        s2 = [await pg.evaluate(STATE.replace('return {', 'return 0||{'), '#svcDrawer'), await pg.evaluate(MARKS)]
        want = {'open': True, 'role': 'complementary', 'modal': None, 'dim': 0, 'scroll': True, 'beside': True, 'gap': 12, 'over': 0, 'name': 'Emergency Medicine II'}
        if s != want or dy > 2 or s2[0]['name'] != 'Surgery' or not s2[0]['open'] or 'surg 05' not in s2[1] or 'em2' in s2[1]: bad.append((path, s, dy, s2))
        errs += e; await ctx.close()
    ok('Split views · Overview and 7 curricula at 1440: details sit beside the page (nothing dims, nothing is under them, the clicked cell stays put); one click shows another service, marked where it’s listed', not bad, bad[:2])

    ctx, pg, e = await page(br, 'sgvp/', (1180, 820), dark=False)
    await pg.locator('.pvx-td[data-svc="onco"]').click(); await pg.wait_for_timeout(600)
    s = await pg.evaluate(STATE, '#svcDrawer')
    ok('Split views · 1180 (iPad landscape), light: beside the page too, and today’s tile is marked', s['beside'] and s['modal'] is None and s['over'] == 0 and 'onco' in await pg.evaluate(MARKS), [s, await pg.evaluate(MARKS)])
    await pg.evaluate("renderTable()"); await pg.wait_for_timeout(200)
    ok('Split views · the mark survives a redraw of the plan', await pg.evaluate("document.querySelectorAll('button.svc-name.pvx-sel[aria-current=true]').length") == 1)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700)
    s = await pg.evaluate("[document.getElementById('svcDrawer').classList.contains('open'),document.body.classList.contains('pvx-insp'),document.querySelectorAll('.pvx-sel,[aria-current=true].svc-name').length,getComputedStyle(document.querySelector('.page-content')).marginRight,document.getElementById('svcDrawer').inert]")
    ok('Split views · Esc closes it: the page takes its room back, no marks are left, the closed pane is out of reach', s == [False, False, 0, '0px', True], s)
    await pg.locator(CELL('neuro', '05')).focus(); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
    a = await pg.evaluate("document.getElementById('svcDrawer').contains(document.activeElement)")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    b = await pg.evaluate("q=>document.activeElement===document.querySelector(q)", CELL('neuro', '05'))
    ok('Split views · from the keyboard: Return moves into the pane, Esc comes back to the cell', a and b, [a, b])
    await pg.locator(CELL('neuro', '05')).click(); await pg.wait_for_timeout(400)
    await pg.set_viewport_size({'width': 900, 'height': 820}); await pg.wait_for_timeout(1500)
    n = await pg.evaluate(STATE, '#svcDrawer')
    await pg.set_viewport_size({'width': 1300, 'height': 820}); await pg.wait_for_timeout(500)
    try: await pg.wait_for_function("+getComputedStyle(document.getElementById('svcOverlay')).opacity===0", timeout=4000)   # the dimming fades; a busy machine is slow
    except Exception: pass
    w = await pg.evaluate(STATE, '#svcDrawer')
    ok('Split views · made narrower while open it becomes the sheet; wider, the inspector again', [n['role'], n['modal'], n['dim'], n['scroll']] == ['dialog', 'true', 1, False] and [w['role'], w['modal'], w['dim'], w['scroll'], w['beside']] == ['complementary', None, 0, True, True], [n, w])
    errs += e; await ctx.close()

    for vp, tag in (((1024, 768), 'iPad'), ((390, 844), 'iPhone')):
        ctx, pg, e = await page(br, 'sgvp/', vp)
        await pg.evaluate("openSvcDrawer('em1')"); await pg.wait_for_timeout(700)
        s = await pg.evaluate(STATE, '#svcDrawer'); f = await pg.evaluate("document.getElementById('svcDrawer').contains(document.activeElement)")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        c = await pg.evaluate("[document.getElementById('svcDrawer').classList.contains('open'),document.body.style.overflow]")
        ok(f'Split views · {tag} {vp[0]}: still a sheet over the page, with the focus in it; Esc closes it', [s['role'], s['modal'], s['dim'], s['gap'], s['scroll'], f, c] == ['dialog', 'true', 1, 0, False, True, [False, '']], [s, f, c])
        errs += e; await ctx.close()

    ctx, pg, e = await page(br, 'sgvp/', user=ADMIN)   # the pane follows the plan beside it
    r = await pg.evaluate("""(async()=>{const w=n=>new Promise(r=>setTimeout(r,n)),row=()=>document.querySelector('.pvx-dt tr[data-block="06"] td').innerText;openBlockDetail('em2','06');await w(400);const a=row(),old=GRID.em2['06'];
      GRID.em2['06']='SH';renderTable();await w(300);const b=row(),p=document.querySelectorAll('.pvx-dt tr.is-picked').length;GRID.em2['06']=old;renderTable();await w(300);return [a,b,p,row(),document.body.style.overflow]})()""")
    ok('Split views · when the plan changes beside it, the pane shows the change, the chosen block still marked', r == ['No intern', 'Sarah Herron', 1, 'No intern', ''], r)
    errs += e; await ctx.close()

    for vp in ((1440, 900), (1180, 820)):   # Mentors
        ctx, pg, e = await page(br, 'sgvp/mentors/', vp)
        await pg.locator('#pair-HG .read-bio').click(); await pg.wait_for_timeout(600)
        s = await pg.evaluate(STATE, '#drawer')
        await pg.locator('#pair-SM .read-bio').click(timeout=4000); await pg.wait_for_timeout(700)
        r = await pg.evaluate("""(()=>{const d=document.getElementById('drawer'),o=e=>e.getBoundingClientRect(),c=o(d.querySelector('.drawer-close')),hit=e=>{const a=o(e);return !(a.right<=c.left||a.left>=c.right||a.bottom<=c.top||a.top>=c.bottom)};
          return {name:document.getElementById('drawerName').textContent,marks:""" + MARKS + """,same:d.querySelector('.status-dot').textContent.trim()===document.querySelector('#pair-SM .mentor-card .status-dot').textContent.trim(),
            on:[...d.querySelectorAll('.drawer-photo,.drawer-name')].filter(hit).length&&[...d.querySelectorAll('.drawer-photo')].filter(hit).length,cut:[...document.querySelectorAll('.pair-row :is(.mentor-name,.mentor-specialty,.intern-name,.status-dot,.qa-btn)')].filter(x=>x.scrollWidth>x.clientWidth+1||o(x).right>o(x.closest('.mentor-card,.intern-card')).right).length,
            caps:[...d.querySelectorAll('.drawer-sec-title')].filter(x=>getComputedStyle(x).textTransform!=='none').length}})()""")
        ok(f'Split views · Mentors at {vp[0]}: a biography sits beside the pairs; one click shows another mentor, whose card is marked', s['beside'] and s['modal'] is None and s['dim'] == 0 and s['over'] == 0 and r['name'] == 'Dr. Shaylan Meyer' and r['marks'] == 'pair-SM' and r['cut'] == 0, [s, r])
        ok(f'Split views · Mentors at {vp[0]}: the biography says what the card says about when they’re in; Close is off the photo; titles in sentence case', r['same'] and not r['on'] and r['caps'] == 0, r)
        await pg.evaluate("openSchedModal('SM')"); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        k = await pg.evaluate("[document.getElementById('schedModal').classList.contains('show'),document.getElementById('drawer').classList.contains('open')]")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        k += await pg.evaluate("[document.getElementById('drawer').classList.contains('open'),document.querySelectorAll('.pvx-sel').length]")
        ok(f'Split views · Mentors at {vp[0]}: Esc closes the schedule first, then the biography', k == [False, True, False, 0], k)
        errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/mentors/', user=ADMIN)
    await pg.locator('#pair-HG .read-bio').click(); await pg.wait_for_timeout(500)
    await pg.evaluate("toggleEdit&&toggleEdit()"); await pg.wait_for_timeout(500)
    r = await pg.evaluate("[document.body.classList.contains('edit-mode'),Math.round(document.getElementById('drawer').getBoundingClientRect().top-document.querySelector('.edit-banner').getBoundingClientRect().bottom),document.getElementById('toast').getBoundingClientRect().right<=document.getElementById('drawer').getBoundingClientRect().left]")
    ok('Split views · Mentors, editing: the pane sits under the Editing bar, and messages stay off its buttons', r == [True, 12, True], r)
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/mentors/', (820, 1180))
    await pg.locator('#pair-HG .read-bio').click(); await pg.wait_for_timeout(1500); s = await pg.evaluate(STATE, '#drawer')
    ok('Split views · Mentors on iPad portrait: still a sheet', [s['role'], s['modal'], s['dim'], s['gap']] == ['dialog', 'true', 1, 0], s)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
