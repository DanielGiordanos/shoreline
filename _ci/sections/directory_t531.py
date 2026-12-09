"""n531 · Directory against the HIG: Focus and selection, Gestures, Keyboards."""
from core import *
from helpers import *
from directory_t530 import dir530

# where the keyboard is: the focused person, the control, whether it shows a ring, and how many people are marked
WHERE = """()=>{const a=document.activeElement; const c=a&&a.closest&&a.closest('#favGrid .emp-card,#empGrid .emp-card');
  return {id:c?c.dataset.id:null, cls:a?String(a.className).split(' ')[0]:null, tag:a?a.tagName:null,
          ring:c?getComputedStyle(c).outlineStyle:null, sel:document.querySelectorAll('.emp-card.kbd-sel').length,
          selIsFocus:!!(c&&c.classList.contains('kbd-sel'))}}"""
VIS = "[...document.querySelectorAll('#favGrid .emp-card,#empGrid .emp-card')].filter(c=>!c.classList.contains('search-hidden')&&c.getClientRects().length)"
STOPS = """()=>[...document.querySelectorAll('#favGrid .emp-card,#empGrid .emp-card')].filter(c=>!c.classList.contains('search-hidden')&&c.getClientRects().length)
  .reduce((n,c)=>n+[...c.querySelectorAll('button,a[href],input,select,textarea,[tabindex]')].filter(x=>x.tabIndex>=0&&x.getClientRects().length).length,0)"""


async def focus_person(pg, i):
    await pg.evaluate("(i)=>{const c=%s[i]; c.querySelector('.emp-open').focus()}" % VIS, i)
    await pg.keyboard.press('Shift+Tab'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(150)
    return await pg.evaluate("(i)=>%s[i].dataset.id" % VIS, i)


@section(id='t531', title='n531 · Directory: the arrow keys move the focus itself, one ring; Tab reaches the list once; a redraw keeps the focus on the person; arrows stay with tabs and the A–Z index; Space presses; a pinch zooms the chart',
         apps=['directory'], topics=['focus', 'keyboards', 'gestures'], engines=('chromium', 'webkit'))
async def s_t531(br):
    ctx, pg, errs = await dir530(br)
    ok('the page carries n531', await pg.evaluate("!!window.pvxN531"), None)
    ids = await pg.evaluate("%s.map(c=>c.dataset.id)" % VIS)

    # one focus: the arrow keys move the keyboard focus, and the person focused is the one marked
    first = await focus_person(pg, 1)
    await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(250)
    w = await pg.evaluate(WHERE)
    ok('→ from a focused person moves the keyboard focus to the next person (it moved a second highlight and left the focus behind)', w['id'] == ids[2] and w['cls'] == 'emp-open', [w, ids[:3]])
    ok('… one marker: the focused person is the only one marked, and the mark is its focus ring', w['sel'] == 1 and w['selIsFocus'] and w['ring'] == 'solid', w)
    r0 = await pg.evaluate("(id)=>document.querySelector('#empGrid .emp-card[data-id=\"'+id+'\"]').getBoundingClientRect().toJSON()", w['id'])
    await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(350)
    w2 = await pg.evaluate(WHERE)
    r1 = await pg.evaluate("(id)=>document.querySelector('#empGrid .emp-card[data-id=\"'+id+'\"]').getBoundingClientRect().toJSON()", w2['id'])
    ok('↓ moves to the person right below', w2['cls'] == 'emp-open' and r1['top'] > r0['top'] + 4 and abs((r1['left'] + r1['width'] / 2) - (r0['left'] + r0['width'] / 2)) < 12, [r0, r1])
    await pg.keyboard.press('ArrowUp'); await pg.wait_for_timeout(350)
    ok('↑ comes back to the person above', (await pg.evaluate(WHERE))['id'] == w['id'], None)

    # Tab reaches the list once, at the person you were on
    stops = await pg.evaluate(STOPS)
    per = await pg.evaluate("(id)=>[...document.querySelector('#empGrid .emp-card[data-id=\"'+id+'\"]').querySelectorAll('button,a[href]')].filter(x=>x.getClientRects().length).length", w['id'])
    ok('Tab stops in the list are one person’s controls (they were every control of every person, 400+)', 0 < stops <= per, [stops, per])
    out = None
    for _ in range(8):
        await pg.keyboard.press('Tab'); await pg.wait_for_timeout(60)
        if (await pg.evaluate(WHERE))['id'] is None: out = await pg.evaluate("[document.activeElement.tagName+'.'+document.activeElement.className, document.querySelectorAll('.emp-card.kbd-sel').length]"); break
    ok('… so a few Tabs leave the list, and then no one is marked', out is not None and out[1] == 0, out)
    await pg.keyboard.press('Shift+Tab'); await pg.wait_for_timeout(150)
    ok('… and Shift-Tab comes back to the same person', (await pg.evaluate(WHERE))['id'] == w['id'], await pg.evaluate(WHERE))

    # a redraw keeps the focus on the person and the control
    await pg.evaluate("(id)=>document.querySelector('#empGrid .emp-card[data-id=\"'+id+'\"] .emp-open').focus()", w['id'])
    await pg.evaluate("render()"); await pg.wait_for_timeout(200)
    ok('a redraw of the list keeps the focus on the same person (it fell to the page)', (await pg.evaluate(WHERE))['id'] == w['id'], await pg.evaluate(WHERE))
    sid = ids[5]
    await pg.evaluate("(id)=>document.querySelector('#empGrid .emp-card[data-id=\"'+id+'\"] .star-btn').focus()", sid)
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
    a = await pg.evaluate(WHERE)
    ok('starring someone with the keyboard keeps the focus on their star, now in Favorites (it fell to the page)', a['id'] == sid and a['cls'] == 'star-btn' and await pg.evaluate("(id)=>!!document.querySelector('#favGrid .emp-card[data-id=\"'+id+'\"]')", sid), a)
    await pg.keyboard.press('Space'); await pg.wait_for_timeout(500)
    a = await pg.evaluate(WHERE)
    ok('… and taking the star off keeps it there too', a['id'] == sid and a['cls'] == 'star-btn', a)

    # arrows that belong to other controls stay with them
    await pg.evaluate("document.querySelector('[role=tab]').focus()"); await pg.wait_for_timeout(100)
    await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(250)
    t = await pg.evaluate("[document.activeElement.getAttribute('role'), document.querySelectorAll('.emp-card.kbd-sel').length]")
    ok('→ on the Directory | Organization tabs moves between the tabs only (it also moved the people)', t == ['tab', 0], t)
    await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(300)
    rail = await pg.evaluate("(()=>{const b=[...document.querySelectorAll('button')].find(b=>/^Jump to /.test(b.getAttribute('aria-label')||'')&&b.getClientRects().length); if(!b) return null; b.focus(); return b.getAttribute('aria-label')})()")
    if rail:
        await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(250)
        t = await pg.evaluate("[/^Jump to /.test(document.activeElement.getAttribute('aria-label')||''), document.querySelectorAll('.emp-card.kbd-sel').length]")
        ok('↓ in the A–Z index moves within the index only', t == [True, 0], t)

    # Space presses the focused control; the card says so
    await focus_person(pg, 3)
    await pg.keyboard.press('Space'); await pg.wait_for_timeout(700)
    ok('Space on a focused person opens their profile, as a button does', await pg.evaluate("document.getElementById('drawer').classList.contains('open')"), None)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    ok('… and closing it comes back to that person', (await pg.evaluate(WHERE))['id'] == ids[3], await pg.evaluate(WHERE))
    await pg.evaluate("document.activeElement.blur()")
    await pg.keyboard.press('?'); await pg.wait_for_timeout(400)
    rows = await pg.evaluate("[...document.querySelectorAll('#shortcutsOverlay .kbd-row')].map(r=>r.querySelector('.kbd-keys').textContent.replace(/\\s+/g,' ').trim()+' · '+r.querySelector('.kbd-desc').textContent)")
    ok('the shortcuts card no longer says Space favorites', not any('favorite' in r for r in rows), rows)
    ok('… it says Return or Space opens the person’s profile', any(r.endswith('orSpace · Open the person’s profile') for r in rows), rows)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)

    # the search field shows that it has the focus
    await pg.click('#searchInput'); await pg.wait_for_timeout(250)
    b = await pg.evaluate("(()=>{const cs=getComputedStyle(document.querySelector('.fs-search .fs-bar')); return [cs.borderTopColor, cs.boxShadow]})()")
    ok('the focused search field has a ring in the accent colour (#38BDD2 in dark)', b[0] == 'rgb(56, 189, 210)' and 'rgb(56, 189, 210)' in b[1], b)
    ok('no page errors', not errs, errs)
    await ctx.close()

    # light: the ring is the light accent
    ctx, pg, errs = await dir530(br, dark=False)
    await pg.click('#searchInput'); await pg.wait_for_timeout(250)
    b = await pg.evaluate("getComputedStyle(document.querySelector('.fs-search .fs-bar')).borderTopColor")
    ok('… and #0F6B82 in light', b == 'rgb(15, 107, 130)', b)
    await ctx.close()

    # gestures: a pinch zooms the chart, around the fingers, not the page
    ctx, pg, errs = await dir530(br)
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(900)
    await pg.evaluate("(()=>{const b=document.querySelector('#orgView [data-zoom=\"100\"]'); b&&b.click()})()"); await pg.wait_for_timeout(500)
    z0 = await pg.evaluate("document.querySelector('#orgView .n520-zl').textContent")
    PINCH = """(d)=>{const v=document.querySelector('#orgView .oc-viewport'), r=v.getBoundingClientRect();
      v.scrollLeft=300; v.scrollTop=200; const fx=r.width/2, fy=r.height/2;
      const before=[(v.scrollLeft+fx), (v.scrollTop+fy)];
      const e=new WheelEvent('wheel',{deltaY:d,ctrlKey:true,clientX:r.left+fx,clientY:r.top+fy,bubbles:true,cancelable:true});
      v.dispatchEvent(e); const n=document.querySelector('#orgView .oc-viewport');
      return {prevented:e.defaultPrevented, zl:document.querySelector('#orgView .n520-zl').textContent, x:n.scrollLeft+fx, y:n.scrollTop+fy, bx:before[0], by:before[1]}}"""
    p = await pg.evaluate(PINCH, -50)
    ok('pinching out on the chart (a trackpad pinch) zooms the chart, not the page (it zoomed the page)', p['prevented'] and p['zl'] != z0, [z0, p])
    p2 = await pg.evaluate(PINCH, 50)
    ok('… pinching in zooms it back', p2['zl'] == z0, [z0, p2])
    k = int(p['zl'].rstrip('%')) / int(z0.rstrip('%'))
    ok('… around the fingers: the point under them stays put', abs(p['x'] - p['bx'] * k) < 30 and abs(p['y'] - p['by'] * k) < 30, [p, k])
    g = await pg.evaluate("""(()=>{const v=document.querySelector('#orgView .oc-viewport'), r=v.getBoundingClientRect(); const mk=(t,s)=>{const e=new Event(t,{bubbles:true,cancelable:true}); Object.defineProperty(e,'scale',{value:s}); Object.defineProperty(e,'clientX',{value:r.left+r.width/2}); Object.defineProperty(e,'clientY',{value:r.top+r.height/2}); v.dispatchEvent(e); return e.defaultPrevented};
      const a=mk('gesturestart',1), b=mk('gesturechange',1.3), c=mk('gestureend',1.3); return [a,b,c,document.querySelector('#orgView .n520-zl').textContent]})()""")
    ok('a Safari pinch (trackpad, iPhone, iPad) zooms the chart too', g[0] and g[1] and g[3] != z0, [z0, g])
    w = await pg.evaluate("(()=>{const e=new WheelEvent('wheel',{deltaY:-50,ctrlKey:true,bubbles:true,cancelable:true}); document.querySelector('#orgView .oc-header').dispatchEvent(e); return e.defaultPrevented})()")
    ok('… only on the chart: elsewhere a pinch is the browser’s', w is False, w)
    ok('no page errors (chart)', not errs, errs)
    await ctx.close()

    # editing: every field stays in the Tab order
    ctx, pg, errs = await dir530(br)
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(800)
    n = await pg.evaluate("[...document.querySelectorAll('#empGrid .emp-card input')].filter(x=>x.getClientRects().length&&x.tabIndex<0).length")
    ok('while editing, every person’s fields stay in the Tab order', n == 0, n)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(300)
    await ctx.close()
