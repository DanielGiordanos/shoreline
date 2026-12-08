"""n520 · Directory against the HIG: The menu bar, Toolbars, Path controls."""
from core import *
from helpers import *

U520 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'


async def dir520(br, vp=(1440, 900), dark=True, touch=False, init=None):
    ctx, pg, errs = await new_page(br, user=U520, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    if init: await ctx.add_init_script(init)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


CTL520 = """(()=>{const c=document.querySelector('#orgView .oc-controls');if(!c)return null;const card=c.closest('.oc-shell').getBoundingClientRect();
  const bs=[...c.querySelectorAll('button')].filter(b=>b.getClientRects().length);
  return {groups:[...c.children].filter(e=>e.getClientRects().length).length,
    texts:bs.map(b=>(b.textContent||'').trim()||b.getAttribute('aria-label')),
    hundred:[...c.querySelectorAll('button,span')].filter(e=>e.children.length===0&&e.textContent.trim()==='100%').length,
    typed:bs.filter(b=>/^[−+\\-]$/.test(b.textContent.trim())).length,
    out:bs.filter(b=>{const r=b.getBoundingClientRect();return r.right>card.right+0.5||r.left<card.left-0.5}).map(b=>b.textContent.trim()||b.getAttribute('aria-label')),
    radios:[...c.querySelectorAll('[role=radio]')].map(r=>r.textContent.trim()+':'+r.getAttribute('aria-checked')),
    keys:bs.map(b=>b.getAttribute('aria-keyshortcuts')).filter(Boolean)}})()"""


@section(id='t520', title='n520 · Directory: the window names what’s on screen; Organization’s chart controls in three groups that fit; the profile’s main action trails; Directory’s commands have keys',
         apps=['directory'], topics=['the-menu-bar', 'toolbars', 'path-controls'], engines=('chromium', 'webkit'))
async def s_t520(br):
    ctx, pg, errs = await dir520(br)
    # ── the window's title ──
    t = [await pg.title()]
    await pg.click('#filterChips .chip[data-filter="Doctors"]'); await until(pg, "document.title==='Doctors'", 2500); t.append(await pg.title())
    await pg.evaluate("setFilter('Intensive Care Unit',document.querySelector('.dept-menu .chip[data-filter=\"Intensive Care Unit\"]'))"); await until(pg, "document.title==='ICU'", 2500); t.append(await pg.title())
    await pg.evaluate("setFilter('all',document.querySelector('#filterChips>.chip[data-filter=all]'))"); await pg.wait_for_timeout(200)
    await pg.evaluate("EMPLOYEES[0].languages=[{name:'Spanish'}];buildLangMenu();setLang('Spanish')"); await until(pg, "document.title==='Speaks Spanish'", 2500); t.append(await pg.title())
    await pg.evaluate("setLang('')"); await pg.wait_for_timeout(200)
    await pg.evaluate("openDrawer(1)"); await until(pg, "document.getElementById('drawer').classList.contains('open')", 3000); await until(pg, "document.title==='Heather Galano'", 2500); t.append(await pg.title())
    await pg.keyboard.press('Escape'); await until(pg, "document.title==='All team members'", 2500); t.append(await pg.title())
    await pg.evaluate("setView('org')"); await until(pg, "document.title==='Organization'", 2500); t.append(await pg.title())
    await pg.evaluate("setView('directory')"); await pg.wait_for_timeout(400)
    ok('the window’s title names what’s on screen, not the app (it was “Directory · VCA Shoreline” everywhere): All team members, Doctors, ICU, Speaks Spanish, Heather Galano, back to All team members, Organization',
       t == ['All team members', 'Doctors', 'ICU', 'Speaks Spanish', 'Heather Galano', 'All team members', 'Organization'], t)
    await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(500)
    await pg.evaluate("window.dispatchEvent(new Event('beforeprint'))"); await pg.wait_for_timeout(150); pt = await pg.title()
    await pg.evaluate("window.dispatchEvent(new Event('afterprint'))"); await until(pg, "document.title==='Heather Galano'", 2500); at = await pg.title()
    ok('printing still names the file for what’s printed, and the title comes back after', pt == 'Heather Galano · Directory profile' and at == 'Heather Galano', (pt, at))

    # ── the profile's bar ──
    bar = await pg.evaluate("""(()=>{const a=document.getElementById('drawerActions');const k=[...a.children];const g=a.querySelector('.n520-acts');
      const p=a.querySelector('.drawer-action-btn.primary');const gb=g?[...g.querySelectorAll('.drawer-action-btn')].map(b=>getComputedStyle(b).borderTopWidth):[];
      return {last:k[k.length-1]===p, right:Math.round(p.getBoundingClientRect().right)>=Math.round(Math.max(...k.map(e=>e.getBoundingClientRect().right))), grp:g&&g.getAttribute('role')+':'+g.getAttribute('aria-label'),
        n:g?g.querySelectorAll('.drawer-action-btn').length:0, borders:gb,
        tab:[...a.querySelectorAll('a,button')].map(e=>e.getAttribute('aria-label')||e.textContent.trim())}})()""")
    ok('the profile’s main action (Email) sits at the trailing edge and comes last from the keyboard (it led the bar)', bar['last'] and bar['right'] and bar['tab'][-1] == 'Email', bar)
    ok('favorite, share and report are one group without borders of their own (each was a box)', bar['grp'] == 'group:Profile actions' and bar['n'] == 3 and all(b == '0px' for b in bar['borders']), bar)
    await pg.evaluate("openShare(1)"); await pg.wait_for_timeout(400)
    sh = await pg.evaluate("[...document.querySelectorAll('#shareScrim .dx-foot .dx-btn')].map(b=>b.textContent.trim())")
    ok('the Share sheet has one button that dismisses it (Close since n524, HIG Sheets: Done is paired with Cancel)', sh[-1:] in (['Done'], ['Close']) and not ('Done' in sh and 'Close' in sh), sh)
    await pg.evaluate("dxClose('shareScrim')"); await pg.wait_for_timeout(300); await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(400)

    # ── Organization's toolbar ──
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(700)
    await until(pg, "document.querySelector('#orgView .oc-controls [aria-keyshortcuts=\"Alt+I\"]')!==null", 3000)   # the details button gets its key a moment after the chart is drawn
    c = await pg.evaluate(CTL520)
    ok('Organization’s controls are three groups: zoom, Chart | List, the details (five loose groups before)', c['groups'] == 3, c)
    ok('“100%” appears once, as the zoom level, and the zoom uses symbols (it was a button too, beside typed − and +)', c['hundred'] == 1 and c['typed'] == 0 and c['texts'][:4] == ['Zoom out', 'Zoom in', 'Fit', 'Actual size'], c)
    ok('Chart | List says which is shown (List was a button whose label didn’t say its state)', c['radios'] == ['Chart:true', 'List:false'], c['radios'])
    ok('the controls name their keys', all(k in c['keys'] for k in ('Alt+-', 'Alt+=', 'Alt+9', 'Alt+0', 'Alt+I')), c['keys'])
    await pg.focus('#orgView [data-occhart]'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(500)
    l1 = await pg.evaluate("[!!document.querySelector('#orgView .oc-outline'),document.activeElement.textContent.trim(),[...document.querySelectorAll('#orgView .oc-controls [aria-disabled=true]')].map(b=>b.getAttribute('aria-label')||b.textContent.trim())]")
    ok('→ on Chart shows the List and keeps focus on List; in List the zoom and the details are dimmed (they had nothing to act on)', l1[0] and l1[1] == 'List' and l1[2] == ['Zoom out', 'Zoom in', 'Fit', 'Actual size', 'Hide details'], l1)
    await pg.click('#orgView [data-zoom="in"]', force=True); await pg.wait_for_timeout(400)
    ok('a dimmed zoom button does nothing (it switched back to the chart)', await pg.evaluate("!!document.querySelector('#orgView .oc-outline')"), None)
    await pg.focus('#orgView [data-oclist]'); await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(500)
    ok('← goes back to the chart', await pg.evaluate("!document.querySelector('#orgView .oc-outline')&&document.activeElement.textContent.trim()==='Chart'"), None)

    # ── the keys (the menu bar's commands) ──
    await pg.evaluate("document.activeElement.blur()")
    z = [await pg.evaluate("document.querySelector('.n520-zl').textContent")]
    for k in ('Alt+Equal', 'Alt+Minus', 'Alt+Minus', 'Alt+Digit0'):
        await pg.keyboard.press(k); await pg.wait_for_timeout(250); z.append(await pg.evaluate("document.querySelector('.n520-zl').textContent"))
    ok('⌥+ ⌥− ⌥0 zoom the chart in, out and back to actual size', z == ['100%', '110%', '100%', '90%', '100%'], z)
    await pg.keyboard.press('Alt+KeyI'); await pg.wait_for_timeout(300); s1 = await pg.evaluate("document.querySelector('[data-ocside]').getAttribute('aria-expanded')")
    await pg.keyboard.press('Alt+KeyI'); await pg.wait_for_timeout(300); s2 = await pg.evaluate("document.querySelector('[data-ocside]').getAttribute('aria-expanded')")
    ok('⌥I hides and shows the details', [s1, s2] == ['false', 'true'], [s1, s2])
    await pg.keyboard.press('?'); await pg.wait_for_timeout(300)
    ok('? shows the shortcuts in Organization (it did nothing there)', await pg.evaluate("document.getElementById('shortcutsOverlay').classList.contains('show')"), None)
    card = await pg.evaluate("[...document.querySelectorAll('#shortcutsOverlay .kbd-list > *')].map(r=>r.textContent)")
    o = await pg.evaluate("window.pvxN520OPT")
    ok('the shortcuts card is grouped like a menu bar, File, Edit, View, People, Help, and lists Directory’s own commands in this computer’s keys (⌥ on a Mac, Alt elsewhere)',
       [x for x in card if x in ('File', 'Edit', 'View', 'People', 'Help')] == ['File', 'Edit', 'View', 'People', 'Help'] and o + '1Show Directory' in card and o + '2Show Organization' in card and o + 'IShow or hide the chart’s details' in card, (o, card))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await pg.keyboard.press('Alt+Digit1'); await pg.wait_for_timeout(500)
    ok('⌥1 shows Directory, ⌥2 Organization', await pg.evaluate("dirView") == 'directory' and await pg.title() == 'All team members', await pg.title())
    await pg.evaluate("openDrawer(1)"); await until(pg, "document.getElementById('drawer').classList.contains('open')", 3000); await pg.wait_for_timeout(500); await pg.evaluate("document.activeElement.blur()")
    await pg.keyboard.press('?'); await pg.wait_for_timeout(300); a = await pg.evaluate("document.getElementById('shortcutsOverlay').classList.contains('show')")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    b = await pg.evaluate("[document.getElementById('shortcutsOverlay').classList.contains('show'),document.getElementById('drawer').classList.contains('open')]")
    ok('? shows them over an open profile too, and Esc closes only the card', a and b == [False, True], (a, b))
    await pg.keyboard.press('Alt+Digit2'); await pg.wait_for_timeout(400)
    ok('with a profile open the view keys wait (the profile is in front)', await pg.evaluate("dirView") == 'directory', None)
    ok('no page errors', not errs, errs)
    await ctx.close()

    # ── on a Mac the card shows ⌥; on an iPhone nothing is cut off ──
    for plat, ua in (('MacIntel', 'Macintosh'), ('Win32', 'Windows NT 10.0')):
        ctx, pg, errs = await dir520(br, init="Object.defineProperty(Navigator.prototype,'platform',{get:()=>'%s',configurable:true});Object.defineProperty(Navigator.prototype,'userAgent',{get:()=>'Mozilla/5.0 (%s) AppleWebKit/537.36',configurable:true})" % (plat, ua))
        await pg.evaluate("toggleShortcuts(true)"); await pg.wait_for_timeout(300)
        card = await pg.evaluate("[...document.querySelectorAll('#shortcutsOverlay .kbd-row')].map(r=>r.textContent).join(' | ')")
        if plat == 'MacIntel': ok('on a Mac the card shows ⌥ (never Alt)', '⌥1Show Directory' in card and 'Alt' not in card, card)
        else: ok('on Windows the card shows Alt (never ⌥ or ⌘)', 'Alt1Show Directory' in card and '⌥' not in card and '⌘' not in card, card)
        await ctx.close()
    for look in (True, False):
        ctx, pg, errs = await dir520(br, vp=(390, 844), touch=True, dark=look)
        await pg.evaluate("setView('org')"); await pg.wait_for_timeout(800)
        c = await pg.evaluate(CTL520)
        hs = await pg.evaluate("[...document.querySelectorAll('#orgView .oc-controls button')].map(b=>Math.round(b.getBoundingClientRect().height))")
        ok(f'iPhone ({"dark" if look else "light"}): every chart control is inside the card (Hide details was cut off at the edge) and 44 pt tall', not c['out'] and min(hs) >= 44, (c['out'], hs))
        ok(f'iPhone ({"dark" if look else "light"}): no page errors', not errs, errs)
        await ctx.close()
