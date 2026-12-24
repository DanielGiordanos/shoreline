"""n716 · Forms against the HIG: Split views, Tab views, Activity views (round 17 of Forms' own pass).
Forms on the fake Firebase with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700, C700

RECT = "JSON.stringify((window.__forms.state.tpl.boxes.find(b=>b.id===window.__forms.state.sel)||{}).rect)"
PICK = "(n=>{[...document.querySelectorAll('.bitem')].find(e=>new RegExp(n).test(e.textContent)).click()})"
SHARE = """(()=>{window.__shared=[];window.__dl=0;Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
  Object.defineProperty(navigator,'share',{configurable:true,value:d=>{window.__shared.push((d.files||[]).map(f=>[f.name,f.type]));return Promise.reject(Object.assign(new Error('x'),{name:'AbortError'}))}});
  const c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download){window.__dl++;return}return c.call(this)};return 0})()"""
INSP = """(()=>{const i=document.querySelector('.insp').getBoundingClientRect(),n=document.querySelector('#pvxTopnav').getBoundingClientRect(),c=document.querySelector('.bcrop'),cv=c&&c.querySelector('canvas');
  return {stacked:document.querySelector('.map').classList.contains('stacked'),top:Math.round(i.top),navB:Math.round(n.bottom),inView:i.top>=n.bottom-1&&i.top<innerHeight*0.5,
    crop:!!c&&getComputedStyle(c).display!=='none',cw:cv?cv.width:0,ch:cv?cv.height:0,txt:c?c.textContent.trim():'',name:(document.querySelector('.insp h3')||{}).textContent}})()"""


@section(id='t716', title='n716 · Forms: Split views, Tab views, Activity views (on narrow screens the list leads to the box\'s panel with a crop of the box, arrow keys switch choices instead of moving the box, the test copy goes to the share sheet on iPhone and iPad)',
         apps=['forms'], topics=['layout', 'keyboard', 'accessibility', 'sharing'], engines=('chromium', 'webkit'))
async def s_t716(br):
    allerrs = []
    # 1 · Tab views / keyboard: arrow keys in the View control, Kind of box and the box list switch choices; they used to move the box
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(500)
    await pg.evaluate(PICK + "('Owner · phone')"); await pg.wait_for_timeout(300)
    r0 = await pg.evaluate(RECT)
    await pg.focus('[role=radio][data-type=text]'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200)
    kind = await pg.evaluate("[document.activeElement.dataset.type,document.querySelector('[data-type=text]').getAttribute('aria-checked')]")
    await pg.keyboard.press('Space'); await pg.wait_for_timeout(300)
    kind2 = await pg.evaluate("document.querySelector('[data-type=check]').getAttribute('aria-checked')")
    await pg.keyboard.press('ControlOrMeta+z'); await pg.wait_for_timeout(300)
    r1 = await pg.evaluate(RECT)
    ok('n716: in Kind of box, an arrow key moves to the next kind without moving the box; Space chooses it (an arrow moved the box on the PDF and saved it)',
       kind == ['check', 'true'] and kind2 == 'true' and r1 == r0, (kind, kind2, r0, r1))
    await pg.focus('.bitem.on'); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(400)
    lst = await pg.evaluate("[document.activeElement.classList.contains('bitem'),document.activeElement.getAttribute('aria-selected'),document.activeElement.getAttribute('aria-label')]")
    await pg.evaluate(PICK + "('Owner · phone')"); await pg.wait_for_timeout(300)
    r2 = await pg.evaluate(RECT)
    ok('n716: in the box list, the down arrow selects the next box and keeps focus in the list; the box that was selected stays where it was',
       lst[0] and lst[1] == 'true' and lst[2].startswith('Agree') and r2 == r0, (lst, r0, r2))
    await pg.focus('[data-mode=edit]'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(500)
    v1 = await pg.evaluate("[window.__forms.state.mode,document.activeElement.dataset.mode]")
    await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(400)
    v2 = await pg.evaluate("[window.__forms.state.mode,document.activeElement.dataset.mode]")
    ok('n716: in the View control, the arrow keys switch between Edit and Show with Rosie, and focus follows', v1 == ['rosie', 'rosie'] and v2 == ['edit', 'edit'], (v1, v2))
    tabs = await pg.evaluate("""(()=>{const g=[...document.querySelectorAll('[role=radiogroup],[role=listbox]')].map(x=>[x.getAttribute('aria-label'),[...x.querySelectorAll('[role=radio],[role=option]')].filter(b=>b.tabIndex===0).length]);return g})()""")
    await pg.evaluate(PICK + "('Owner · phone')"); await pg.wait_for_timeout(300)
    tabs2 = await pg.evaluate("""[...document.querySelectorAll('[role=radiogroup],[role=listbox]')].map(x=>[x.getAttribute('aria-label'),[...x.querySelectorAll('[role=radio],[role=option]')].filter(b=>b.tabIndex===0).length])""")
    ok('n716: the View control, Kind of box and the box list are one Tab stop each (the list was one stop per box)',
       all(n == 1 for _, n in tabs + tabs2) and len(tabs2) == 3, (tabs, tabs2))
    # the page still takes arrow keys: a focused box moves by a point
    sel = await pg.evaluate("window.__forms.state.sel")
    await pg.focus('#box-' + sel); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(300)
    r3 = await pg.evaluate(RECT)
    ok('n716: on the page, a focused box still moves with the arrow keys', json.loads(r3)[0] == json.loads(r0)[0] + 1, (r0, r3))
    ok('n716: on a Mac-sized window the panes sit side by side, there is no crop, and choosing in the list still shows the box on the page',
       (await pg.evaluate(INSP))['stacked'] is False and (await pg.evaluate(INSP))['crop'] is False, await pg.evaluate(INSP))
    allerrs += errs; await ctx.close()

    # 2 · Split views on an iPhone and an iPad in portrait: the list leads to the box's panel, with a crop of the box
    res = {}
    for nm, vp, dk in (('iphone', (390, 844), False), ('ipad', (820, 1180), True)):
        ctx, pg, errs = await forms700(br, vp=vp, dark=dk, touch=True)
        await add700(pg); await pg.wait_for_timeout(900)
        await pg.evaluate("scrollTo(0,0)"); await pg.wait_for_timeout(100)
        await pg.evaluate(PICK + "('Owner · phone')"); await pg.wait_for_timeout(300)
        await until(pg, "(()=>{const i=document.querySelector('.insp').getBoundingClientRect();return i.top<innerHeight*0.5})()", 4000); await pg.wait_for_timeout(300)
        a = await pg.evaluate(INSP)
        await pg.evaluate("document.querySelector('[data-act=confirm]').click()"); await pg.wait_for_timeout(300)
        await until(pg, "(()=>{const i=document.querySelector('.insp').getBoundingClientRect();return i.top<innerHeight*0.5})()", 4000); await pg.wait_for_timeout(300)
        b = await pg.evaluate(INSP)
        low = await pg.evaluate(C700, False)
        await pg.evaluate("document.querySelector('.bcrop').click()"); await pg.wait_for_timeout(1200)
        c = await pg.evaluate("""(()=>{const a=document.activeElement,r=a.getBoundingClientRect();return [a.classList.contains('box'),a.id==='box-'+window.__forms.state.sel,r.top>=0&&r.bottom<=innerHeight]})()""")
        res[nm] = (a, b, c, low[1])
        allerrs += errs; await ctx.close()
    ok('n716: on an iPhone and an iPad in portrait, choosing a box in the list brings its panel into view under the top bar, with a crop of the box on the page (the panel sat under the whole page)',
       all(r[0]['stacked'] and r[0]['inView'] and r[0]['crop'] and r[0]['cw'] > 50 and r[0]['ch'] > 10 and r[0]['name'] == 'Owner · phone' and r[0]['txt'] == 'Show it on the page' for r in res.values()), res)
    ok('n716: Confirm moves on to the next box and its panel stays in view, with the new box\'s crop',
       all(r[1]['inView'] and r[1]['crop'] and r[1]['name'] != 'Owner · phone' and r[1]['cw'] > 10 for r in res.values()), {k: v[1] for k, v in res.items()})
    ok('n716: tapping the crop goes to the box on the page and puts focus on it', all(r[2] == [True, True, True] for r in res.values()), {k: v[2] for k, v in res.items()})
    ok('n716: the crop\'s label reads at 4.5 : 1 or better in light and dark', all(not r[3] for r in res.values()), {k: v[3] for k, v in res.items()})

    # a redraw keeps the screen where it was: on an iPhone in Safari, choosing a kind of box jumped the screen up and out of the panel
    ctx, pg, errs = await forms700(br, vp=(390, 844), dark=False, touch=True)
    await add700(pg); await pg.wait_for_timeout(900)
    await pg.evaluate(PICK + "('Owner · phone')"); await pg.wait_for_timeout(1200)
    await pg.evaluate("document.querySelector('[data-type=date]').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-type=date]').click()"); await pg.wait_for_timeout(900)
    kd = await pg.evaluate("(()=>{const e=document.querySelector('[data-type=date]'),r=e.getBoundingClientRect();return [e.getAttribute('aria-checked'),Math.round(r.top),r.top>0&&r.bottom<innerHeight]})()")
    allerrs += errs; await ctx.close()
    ok('n716: on an iPhone, choosing a kind of box keeps the screen where it was (in Safari it jumped up, out of the panel)', kd[0] == 'true' and kd[2], kd)

    # 3 · Activity views: the test copy goes to the share sheet on touch screens; the Mac keeps its download
    sh = {}
    for nm, vp, touch in (('iphone', (390, 844), True), ('mac', (1440, 900), False)):
        ctx, pg, errs = await forms700(br, vp=vp, touch=touch)
        await add700(pg); await pg.wait_for_timeout(500)
        await pg.evaluate(SHARE)
        await pg.evaluate("document.querySelector('[data-mode=rosie]').click()"); await pg.wait_for_timeout(300)
        await until(pg, "!!document.querySelector('[data-act=dl-test]:not([disabled])')", 15000)
        lbl = await pg.evaluate("document.querySelector('[data-act=dl-test]').textContent.trim()")
        await pg.click('[data-act=dl-test]'); await pg.wait_for_timeout(500)
        sh[nm] = [lbl, await pg.evaluate("window.__shared"), await pg.evaluate("window.__dl")]
        allerrs += errs; await ctx.close()
    ok('n716: on an iPhone or iPad, Share test copy opens the share sheet with the filled PDF (it downloaded out of sight); cancelling the sheet does nothing more',
       sh['iphone'][0] in ('Share test copy', 'Share test copy…') and sh['iphone'][1] == [[['Pvx t700 test consent - test.pdf', 'application/pdf']]] and sh['iphone'][2] == 0, sh['iphone'])
    ok('n716: on a Mac it stays Download test copy and downloads', sh['mac'][0] == 'Download test copy' and sh['mac'][1] == [] and sh['mac'][2] == 1, sh['mac'])
    ok('n716: no page errors', not allerrs, allerrs[:3])
