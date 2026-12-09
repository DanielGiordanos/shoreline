"""n524 · Directory against the HIG: Scroll views, Sheets, Windows."""
from core import *
from helpers import *

U524 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'


async def dir524(br, vp, touch=False, dark=True):
    ctx, pg, errs = await new_page(br, user=U524, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


HIT = """(sel)=>{const b=document.querySelector(sel); if(!b||!b.getClientRects().length) return 'missing'; const r=b.getBoundingClientRect();
  if(r.bottom>innerHeight||r.top<0) return 'off screen';
  const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return e&&(e===b||b.contains(e))?'ok':'covered by '+(e?e.className||e.tagName:null)}"""

BAR = """(sel)=>{const p=document.querySelector(sel); const r=p.getBoundingClientRect();
  const q=s=>{const e=p.querySelector(s); if(!e) return null; const x=e.getBoundingClientRect(); return {t:(e.textContent||'').trim(),x:Math.round(x.x),y:Math.round(x.y),r:Math.round(x.right),b:Math.round(x.bottom),cx:Math.round(x.x+x.width/2),col:getComputedStyle(e).color,bg:getComputedStyle(e).backgroundColor}};
  return {top:Math.round(r.top),bottom:Math.round(r.bottom),h:Math.round(r.height),vh:innerHeight,vw:innerWidth,cancel:q('.n524-cancel'),act:q('.n524-act'),title:q('.n524-title'),
    grab:getComputedStyle(p,'::before').backgroundImage.indexOf('svg')>=0, scrolls:p.scrollHeight>p.clientHeight+1}}"""

SWIPE = """async ([sel,dist])=>{const p=document.querySelector(sel); const t=p.querySelector('.n524-title'); const r=t.getBoundingClientRect();
  const x=r.x+r.width/2, y=r.y+r.height/2;
  const mk=(type,yy)=>{let touch; try{ touch=new Touch({identifier:1,target:t,clientX:x,clientY:yy,pageX:x,pageY:yy}); }catch(e){ return null; }
    return new TouchEvent(type,{touches:type==='touchend'?[]:[touch],changedTouches:[touch],targetTouches:type==='touchend'?[]:[touch],bubbles:true,cancelable:true});};
  const s=mk('touchstart',y); if(!s) return 'no-touch'; t.dispatchEvent(s);
  for(let i=1;i<=8;i++){ t.dispatchEvent(mk('touchmove',y+dist*i/8)); await new Promise(f=>setTimeout(f,16)); }
  t.dispatchEvent(mk('touchend',y+dist)); return 'ok'}"""


@section(id='t524', title='n524 · Directory: the page holds still behind a sheet, a sheet’s buttons stay in reach (a foot on a Mac, Cancel | title | action at the top of a sheet from the bottom edge on an iPhone, swipe down to close), Share closes with Close, Organization’s List shows only the list, and a person opens in a new window',
         apps=['directory'], topics=['sheets', 'scroll-views', 'windows'], engines=('chromium', 'webkit'))
async def s_t524(br):
    # ── Mac ──
    ctx, pg, errs = await dir524(br, (1440, 900))
    await pg.evaluate("window.scrollTo(0,600)"); await pg.wait_for_timeout(300)
    y0 = await pg.evaluate("scrollY")
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(700)
    ok('Mac: with Add team member open the page is held still (locked)', await pg.evaluate("document.documentElement.classList.contains('n524-lock') && getComputedStyle(document.body).overflowY==='hidden'"), None)
    ok('Mac: Add contact is in reach without scrolling the sheet', await pg.evaluate(HIT, '#n505Add') == 'ok', await pg.evaluate(HIT, '#n505Add'))
    ok('Mac: Cancel too', await pg.evaluate(HIT, '#addModalOverlay .n524-cancel') == 'ok', None)
    und = await pg.evaluate("(()=>{const p=document.querySelector('#addModalOverlay .add-modal'); return [p.scrollHeight>p.clientHeight+1, p.classList.contains('n524-under'), getComputedStyle(p.querySelector('.n524-foot')).borderTopColor]})()")
    ok('Mac: while more of the form is below, a hairline marks the buttons’ edge', (not und[0]) or (und[1] and und[2] != 'rgba(0, 0, 0, 0)'), und)
    box = await pg.evaluate("(()=>{const r=document.querySelector('#addModalOverlay .add-modal').getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]})()")
    await pg.mouse.move(*box)
    for _ in range(8):
        await pg.mouse.wheel(0, 600); await pg.wait_for_timeout(50)
    await pg.wait_for_timeout(300)
    y1 = await pg.evaluate("scrollY")
    ok('Mac: the mouse wheel over the sheet scrolls the sheet, never the list behind it', y1 == y0, (y0, y1))
    ok('Mac: scrolled to its end, Add contact is still in reach', await pg.evaluate(HIT, '#n505Add') == 'ok', None)
    await pg.evaluate("closeAddModal()"); await pg.wait_for_timeout(500)
    st = await pg.evaluate("[document.documentElement.classList.contains('n524-lock'), scrollY]")
    ok('Mac: closed, the page is free again where it was', st == [False, y0], st)
    id_ = await pg.evaluate("EMPLOYEES[3].id")
    await pg.evaluate(f"openReport({id_})"); await pg.wait_for_timeout(700)
    ok('Mac: Report a problem’s Cancel and Write email… are in reach', await pg.evaluate(HIT, '#reportScrim .n524-cancel') == 'ok' and await pg.evaluate(HIT, '#reportScrim .n524-act') == 'ok', None)
    await pg.evaluate("dxClose('reportScrim')"); await pg.wait_for_timeout(400)
    await pg.evaluate(f"openShare({id_})"); await pg.wait_for_timeout(700)
    sb = await pg.evaluate("[...document.querySelectorAll('#shareScrim .dx-foot button')].map(b=>b.textContent.trim())")
    ok('Share has nothing to save: it closes with Close, not Done', 'Close' in sb and 'Done' not in sb, sb)
    await pg.click('#shareScrim .n524-cancel'); await pg.wait_for_timeout(400)
    ok('Close closes Share', await pg.evaluate("!document.getElementById('shareScrim').classList.contains('show')"), None)
    nm = await pg.evaluate(f"EMPLOYEES.find(e=>e.id==={id_}).name")
    await pg.evaluate(f"dirEditMode=true; schedOpen({nm!r})"); await pg.wait_for_timeout(700)
    so = await pg.evaluate("document.getElementById('schedScrim').classList.contains('show')")
    if so:
        ok('Mac: Edit schedule’s Save is in reach and the page is held', await pg.evaluate(HIT, '#schedScrim .n524-act') == 'ok' and await pg.evaluate("document.documentElement.classList.contains('n524-lock')"), None)
        await pg.evaluate("schedClose()"); await pg.wait_for_timeout(400)
    else:
        ok('Edit schedule opens', False, None)
    await pg.evaluate("dirEditMode=false")
    # the person menu and a new window
    await pg.evaluate("window.scrollTo(0,0)"); await pg.wait_for_timeout(300)
    card = await pg.query_selector('.emp-card')
    cid = await card.get_attribute('data-id')
    await card.click(button='right'); await pg.wait_for_timeout(450)
    labels = await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list [role^=menuitem] .l')].map(e=>e.textContent)")
    ok('Mac: the person menu has Open in new window, after Open profile', labels[:2] == ['Open profile', 'Open in new window'], labels)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    async with ctx.expect_page() as pi:
        await card.click(modifiers=['Control'])
    np = await pi.value
    await np.wait_for_load_state(); await np.wait_for_timeout(2600)
    nu = np.url
    nd = await np.evaluate("(()=>{const d=document.getElementById('drawer'); return !!(d&&d.classList.contains('open'))})()")
    ok('Ctrl-click (⌘-click on a Mac) on a card opens that person in a new window', ('profile=' + cid) in nu and nd, (nu, nd))
    ok('…and the profile doesn’t also open in this window', await pg.evaluate("!document.getElementById('drawer').classList.contains('open')"), None)
    await np.close()
    async with ctx.expect_page() as pi2:
        await card.click(button='middle')
    np2 = await pi2.value
    ok('a middle click on a card opens it in a new window too', ('profile=' + cid) in np2.url, np2.url)
    await np2.close()
    # Organization's list scrolls with the page
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(1000)
    await pg.click('[data-oclist]'); await pg.wait_for_timeout(900)
    nest = await pg.evaluate("(()=>{const o=document.querySelector('#orgView .oc-outline'), l=document.querySelector('#orgView .oc-layout'); if(!o) return 'no list'; return [getComputedStyle(o).overflowY, l?l.getClientRects().length:0]})()")
    ok('Mac: Organization’s List shows the list only, scrolling with the page (the chart and its scrolling box aren’t drawn under it)', nest == ['visible', 0], nest)
    await pg.click('[data-occhart]'); await pg.wait_for_timeout(900)
    ok('Mac: Chart brings the chart back', await pg.evaluate("document.querySelector('#orgView .oc-layout').getClientRects().length>0"), None)
    ok('no page errors (Mac)', not errs, errs)
    await ctx.close()

    # ── iPhone ──
    ctx, pg, errs = await dir524(br, (390, 844), touch=True)
    ok('iPhone: no Open in new window (an iPhone has no windows)', await pg.evaluate("window.pvxN524CanWin()===false"), None)
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(800)
    b = await pg.evaluate(BAR, '#addModalOverlay .add-modal')
    ok('iPhone: Add team member rises from the bottom edge, nearly the whole screen', b['bottom'] == b['vh'] and 0 <= b['top'] <= 24, b)
    ok('iPhone: Cancel leads at the top, Add contact trails, the title between them', b['cancel'] and b['act'] and b['title'] and b['cancel']['b'] < 70 and b['act']['b'] < 70 and b['cancel']['x'] < 60 and b['act']['r'] > b['vw'] - 40 and b['cancel']['r'] <= b['title']['x'] + 2 and b['title']['r'] <= b['act']['x'] + 2, b)
    ok('iPhone: the title is centred on the sheet', b['title'] and abs(b['title']['cx'] - b['vw'] / 2) <= 12, b and b['title'])
    ok('iPhone: the bar’s buttons are words, no fill; a waiting Add contact is grey', b['cancel']['bg'] == 'rgba(0, 0, 0, 0)' and b['act']['col'] == 'rgb(142, 142, 147)', (b['cancel'], b['act']))
    ok('iPhone: a grabber shows the sheet can be swiped', b['grab'], None)
    await pg.evaluate("document.querySelector('#addModalOverlay .add-modal').scrollTop=9999"); await pg.wait_for_timeout(300)
    b2 = await pg.evaluate(BAR, '#addModalOverlay .add-modal')
    ok('iPhone: scrolled to the end, the bar stays at the top with Cancel and Add contact', b2['cancel']['y'] == b['cancel']['y'] and b2['act']['y'] == b['act']['y'], (b['cancel'], b2['cancel']))
    ok('iPhone: Add contact can be tapped from there', await pg.evaluate(HIT, '#n505Add') == 'ok', await pg.evaluate(HIT, '#n505Add'))
    await pg.evaluate("document.querySelector('#addModalOverlay .add-modal').scrollTop=0"); await pg.wait_for_timeout(200)
    r = await pg.evaluate(SWIPE, ['#addModalOverlay .add-modal', 200]); await pg.wait_for_timeout(600)
    if r == 'ok':
        ok('iPhone: swiping down an empty sheet closes it', await pg.evaluate("!document.getElementById('addModalOverlay').classList.contains('show')"), None)
        await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(800)
        await pg.fill('#f-firstName', 'Test')
        await pg.evaluate(SWIPE, ['#addModalOverlay .add-modal', 200]); await pg.wait_for_timeout(600)
        st = await pg.evaluate("[document.getElementById('addModalOverlay').classList.contains('show'), !!document.querySelector('#addModalOverlay .n508-ask')]")
        ok('iPhone: swiping down after typing asks first (the sheet stays, Discard this team member?)', st == [True, True], st)
        await pg.click('#addModalOverlay .n508-ask [data-discard]'); await pg.wait_for_timeout(400)
        await pg.evaluate(SWIPE, ['#addModalOverlay .add-modal', 30]) if await pg.evaluate("document.getElementById('addModalOverlay').classList.contains('show')") else None
    else:
        ok('touch events can be made in this engine (swipe checked in the other engine)', True, r)
    await pg.evaluate("document.getElementById('addModalOverlay').classList.contains('show')&&closeAddModal()"); await pg.wait_for_timeout(400)
    id_ = await pg.evaluate("EMPLOYEES[3].id")
    await pg.evaluate(f"openReport({id_})"); await pg.wait_for_timeout(800)
    b = await pg.evaluate(BAR, '#reportScrim .dx-panel')
    ok('iPhone: Report a problem has Cancel leading and Write email… trailing at the top', b['cancel'] and b['act'] and b['cancel']['t'] == 'Cancel' and b['act']['t'].startswith('Write email') and b['cancel']['b'] < 70 and b['act']['b'] < 70, b)
    await pg.evaluate("dxClose('reportScrim')"); await pg.wait_for_timeout(400)
    await pg.evaluate(f"openShare({id_})"); await pg.wait_for_timeout(800)
    b = await pg.evaluate(BAR, '#shareScrim .dx-panel')
    ok('iPhone: Share is as tall as what it holds, from the bottom edge, with Close at the top', b['bottom'] == b['vh'] and b['h'] < b['vh'] - 100 and b['cancel'] and b['cancel']['t'] == 'Close' and b['cancel']['b'] - b['top'] < 70, b)
    await pg.evaluate("dxClose('shareScrim')"); await pg.wait_for_timeout(400)
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(1000)
    side = await pg.evaluate("(()=>{const s=document.querySelector('#orgView .oc-side'); if(!s) return 'none'; return getComputedStyle(s).overflowY+':'+(s.scrollHeight<=s.clientHeight+1)})()")
    ok('iPhone: Organization’s details scroll with the page, not in a box of their own', side in ('visible:true', 'none'), side)
    ok('no page errors (iPhone)', not errs, errs)
    await ctx.close()

    # iPhone, light: the bar's words in the light accent
    ctx, pg, errs = await dir524(br, (390, 844), touch=True, dark=False)
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(800)
    b = await pg.evaluate(BAR, '#addModalOverlay .add-modal')
    ok('iPhone, light: Cancel is #0F6B82 on the sheet', b['cancel']['col'] == 'rgb(15, 107, 130)', b['cancel'])
    await ctx.close()
