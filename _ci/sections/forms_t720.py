"""n720 · Forms against the HIG: The menu bar, Toolbars, Path controls (round 21 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF; fictional names only."""
from core import *
from forms_t700 import forms700, add700

PICK = "(n=>{[...document.querySelectorAll('.bitem')].find(e=>new RegExp(n).test(e.textContent)).click()})"
BAR = """(()=>{const b=document.querySelector('.map-bar').getBoundingClientRect(),k=document.querySelector('.map-bar [data-act=back]').getBoundingClientRect(),
  p=document.querySelector('.map-bar [data-act=publish]').getBoundingClientRect();
  return {h:Math.round(b.height),pubTop:Math.round(p.top),backTop:Math.round(k.top),pubRight:Math.round(b.right-p.right),pubBottom:Math.round(p.bottom-b.top)}})()"""


@section(id='t720', title='n720 · Forms: The menu bar, Toolbars, Path controls (window title names the form; ⌘S saves; Publish stays trailing; the panel scroll finishes)',
         apps=['forms'], topics=['toolbars', 'keyboard', 'layout'], engines=('chromium', 'webkit'))
async def s_t720(br):
    allerrs = []
    # 1 · the window title names what's open
    ctx, pg, errs = await forms700(br, dark=True)
    lib = await pg.evaluate("document.title")
    await add700(pg); await pg.wait_for_timeout(600)
    mp = await pg.evaluate("document.title")
    await pg.fill('#tname', 'Pvx t720 renamed consent'); await pg.wait_for_timeout(200)
    rn = await pg.evaluate("document.title")
    # ⌘S saves now and keeps the browser's Save page away
    await pg.evaluate("window.__saves=0;document.body.addEventListener('keydown',()=>{},true)")
    await pg.evaluate("document.querySelector('.map-bar .zoom button').focus()")
    ev = await pg.evaluate("""(()=>{const e=new KeyboardEvent('keydown',{key:'s',metaKey:true,ctrlKey:true,bubbles:true,cancelable:true});document.activeElement.dispatchEvent(e);return e.defaultPrevented})()""")
    ok_saved = await until(pg, "/Saved/.test(document.querySelector('#saved').textContent)", 4000)
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(500)
    back = await pg.evaluate("document.title")
    await pg.evaluate("document.querySelector('[data-tab=signed]').click()"); await pg.wait_for_timeout(700)
    sg = await pg.evaluate("document.title")
    allerrs += errs; await ctx.close()
    ok('n720: the window title names what\'s open: the form\'s name while it\'s open, "Signed forms" for signed forms, the app on the library',
       lib == 'Forms · Pravix' and mp == 'Pvx t700 test consent' and back == 'Forms · Pravix' and sg == 'Signed forms', (lib, mp, back, sg))
    ok('n720: renaming the form renames the window as you type', rn == 'Pvx t720 renamed consent', rn)
    ok('n720: ⌘S saves the form now (and no longer opens the browser\'s "Save page" dialog)', ev is True and ok_saved, (ev, ok_saved))

    # 2 · the toolbar keeps Publish on the trailing edge
    res = {}
    for nm, vp in (('mac', (1440, 900)), ('ipad', (820, 1180)), ('iphone', (390, 844))):
        ctx, pg, errs = await forms700(br, vp=vp, dark=nm != 'ipad', touch=nm != 'mac')
        await add700(pg); await pg.wait_for_timeout(600)
        res[nm] = await pg.evaluate(BAR)
        allerrs += errs; await ctx.close()
    ok('n720: Publish… sits on the toolbar\'s trailing edge on a Mac and an iPad (it sat mid-row on an iPad)',
       res['mac']['pubRight'] <= 24 and res['ipad']['pubRight'] <= 24, res)
    ok('n720: on an iPhone, Publish… shares the first row with Back, and the toolbar is shorter (it was last, on a row of its own, in a 305 px bar)',
       abs(res['iphone']['pubTop'] - res['iphone']['backTop']) <= 4 and res['iphone']['pubRight'] <= 24 and res['iphone']['h'] < 260, res['iphone'])

    # 3 · n716 follow-up: a cut-short scroll to the panel is finished (a busy iPad in portrait)
    ctx, pg, errs = await forms700(br, vp=(820, 1180), dark=True, touch=True)
    await add700(pg); await pg.wait_for_timeout(900)
    await pg.evaluate("scrollTo(0,0)"); await pg.wait_for_timeout(100)
    await pg.evaluate(PICK + "('Owner · phone')")
    await pg.wait_for_timeout(60)
    await pg.evaluate("scrollTo({top:0,behavior:'auto'})")   # interrupt the smooth scroll, as a busy page does
    await pg.wait_for_timeout(1300)
    top = await pg.evaluate("Math.round(document.querySelector('.insp').getBoundingClientRect().top)")
    allerrs += errs; await ctx.close()
    ok('n720: on an iPad in portrait, if the scroll to the box\'s panel is cut short, it finishes (the panel was left 1,000 px down)', top < 590, top)
    ok('n720: no page errors', not allerrs, allerrs[:3])
