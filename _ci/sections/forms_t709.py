"""n709 · Forms against the HIG: Offering help, Onboarding, Playing audio (round 10 of Forms' own pass).
Forms on the fake Firebase, with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700

PLAT = "(p=>{try{Object.defineProperty(Navigator.prototype,'platform',{configurable:true,get:()=>p})}catch(e){}})"


async def keys(br, plat):
    """What Forms tells people to press, with navigator.platform set to plat."""
    ctx, pg, errs = await forms700(br)
    await ctx.add_init_script(PLAT + "('" + plat + "')"); await pg.reload()
    await until(pg, "!!document.querySelector('main [data-act=\"upload\"]')", 8000); await pg.wait_for_timeout(300)
    r = {'kbd': await pg.evaluate("(document.querySelector('.srch kbd')||{}).textContent"),
         'add': await pg.evaluate("document.querySelector('main [data-act=upload]').title")}
    await add700(pg); await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelector('[data-act=addhelp]').click()"); await pg.wait_for_timeout(300)
    r['added'] = await pg.evaluate("(document.querySelector('#pstatus')||{}).textContent||''")
    await pg.click('.paper .box >> nth=0'); await pg.wait_for_timeout(150); await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(300)
    r['undo'] = await pg.evaluate("(document.querySelector('#pstatus .undo')||{}).title||''")
    await ctx.close()
    return r, errs


@section(id='t709', title='n709 · Forms: Offering help, Onboarding, Playing audio (keys named for the device, no keyboard tips on a touchscreen, tooltips that say what a control does)',
         apps=['forms'], topics=['help', 'onboarding'], engines=('chromium', 'webkit'))
async def s_t709(br):
    allerrs = []
    # 1 · keys named for the device
    win, e1 = await keys(br, 'Win32'); mac, e2 = await keys(br, 'MacIntel'); allerrs += e1 + e2
    ok('n709: on a Windows PC the hints say Ctrl and Alt (Ctrl+K, Ctrl+O, Ctrl+Z, Alt-arrow keys); on a Mac they say ⌘ and Option (Windows was told ⌘ and Option)',
       win['kbd'] == 'Ctrl+K' and 'Ctrl+O' in win['add'] and win['undo'] == 'Undo (Ctrl+Z)' and 'Alt-arrow keys' in win['added'] and '⌘' not in ''.join(win.values())
       and mac['kbd'] == '⌘K' and '⌘O' in mac['add'] and mac['undo'] == 'Undo (⌘Z)' and 'Option-arrow keys' in mac['added'], (win, mac))
    # 2 · no keyboard tips where there's only a touchscreen
    tips = {}
    for k, vp, touch in (('mac', (1440, 900), False), ('ipad', (820, 1180), True)):
        ctx, pg, errs = await forms700(br, vp=vp, touch=touch)
        await pg.evaluate("localStorage.removeItem('pvx_forms_tip1')")
        await add700(pg); await pg.wait_for_timeout(4600)
        await pg.evaluate("document.querySelector('[data-zoom=fit]').click()"); await pg.wait_for_timeout(300)
        tip = await pg.evaluate("(document.querySelector('#tip')||{}).textContent||''")
        await pg.evaluate("document.querySelector('[data-act=addhelp]').click()"); await pg.wait_for_timeout(300)
        tips[k] = [tip, await pg.evaluate("(document.querySelector('#pstatus')||{}).textContent||''")]
        allerrs += errs; await ctx.close()
    ok('n709: on a touch iPad the tips leave out arrow keys ("Box added."), and a Mac still gets them (an iPad without a keyboard was told to use arrow keys)',
       tips['ipad'][0].startswith('Touch and hold, then drag on the page') and 'Arrow keys' not in tips['ipad'][0] and tips['ipad'][1].strip() == 'Box added.'
       and 'Arrow keys move a box' in tips['mac'][0] and 'Arrow keys move it' in tips['mac'][1], tips)
    # 3 · tooltips say what a control does, and don't just repeat its name
    ctx, pg, errs = await forms700(br); await add700(pg); await pg.wait_for_timeout(400)
    tt = await pg.evaluate("""(()=>{const g=s=>{const e=document.querySelector(s);return e?[e.getAttribute('aria-label')||e.textContent.trim(),e.title]:null};
      return {rename:g('[data-act=rename]'),out:g('[data-zoom="-1"]'),in:g('[data-zoom="1"]'),fit:g('[data-zoom=fit]')}})()""")
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(500)
    add = await pg.evaluate("document.querySelector('main [data-act=upload]').title")
    allerrs += errs; await ctx.close()
    good = all(v and v[1] and v[1].lower() != v[0].lower() and v[1].split()[0] in ('Change', 'Make', 'Fit') for v in tt.values())
    ok('n709: the mapper\'s icon-only controls have tooltips that say what they do (Rename, Zoom out, Zoom in had none), and Add a form…\'s doesn\'t repeat its name',
       good and add.startswith('Choose a PDF to add'), (tt, add))
    ok('n709: no errors on the page', not allerrs, allerrs[:3])
