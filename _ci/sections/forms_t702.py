"""n702 · Forms against the HIG: Icons, Layout, Materials (round 3 of Forms' own pass).
Forms on the fake Firebase, signed in as Daniel, with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700

ICONS702 = r"""(()=>{const top=document.querySelector('#pvxTopnav');
 return [...document.querySelectorAll('svg')].filter(s=>{const r=s.getBoundingClientRect();return r.width>=13&&r.width<=17&&!(top&&top.contains(s))&&getComputedStyle(s).visibility!=='hidden'})
  .map(s=>{const r=s.getBoundingClientRect(),vb=(s.getAttribute('viewBox')||'0 0 24 24').split(/[ ,]+/).map(Number),p=s.querySelector('path,circle,rect,line,polyline')||s;
   return +(parseFloat(getComputedStyle(p).strokeWidth)*r.width/vb[2]).toFixed(2)})})()"""
NAMES702 = r"""(()=>{const top=document.querySelector('#pvxTopnav');const svgs=[...document.querySelectorAll('svg')].filter(s=>!(top&&top.contains(s)));
 return {unhidden:svgs.filter(s=>!(s.getAttribute('aria-hidden')==='true'||s.closest('[aria-hidden=true]'))).length,
  unnamed:[...document.querySelectorAll('button,a[href],[role=button]')].filter(b=>!(top&&top.contains(b))&&b.querySelector('svg')&&!b.textContent.trim()&&!(b.getAttribute('aria-label')||b.title)).length}})()"""
PINNED702 = r"""(()=>{let m=0;for(const s of ['#pvxTopnav','.map-bar']){const e=document.querySelector(s);if(!e)continue;const p=getComputedStyle(e).position,r=e.getBoundingClientRect();
 if((p==='sticky'||p==='fixed')&&r.bottom>0)m=Math.max(m,r.bottom)}
 const inner=['.side','.insp'].map(s=>{const e=document.querySelector(s);return e&&getComputedStyle(e).position!=='sticky'&&e.scrollHeight>e.clientHeight+2});
 return [+(m/innerHeight).toFixed(2),inner]})()"""
LINES702 = r"""(sel)=>[...document.querySelectorAll(sel)].filter(e=>e.getBoundingClientRect().width).map(e=>{const r=document.createRange();r.selectNodeContents(e);
 const tops=[...r.getClientRects()].filter(q=>q.width>1).map(q=>Math.round(q.top));return [e.textContent.trim().slice(0,12),new Set(tops).size]})"""


@section(id='t702', title='n702 · Forms: Icons, Layout, Materials (one icon stroke weight, the PDF gets a phone\'s screen, no list inside a list, larger text keeps words whole, safe areas, flat floating layer)',
         apps=['forms'], topics=['icons', 'layout', 'materials', 'text-size'], engines=('chromium', 'webkit'))
async def s_t702(br):
    # 1 · Icons: one stroke weight, and every icon is either decorative (hidden) or names its button
    w = []; names = []
    ctx, pg, errs = await forms700(br, vp=(1440, 900), dark=True)
    w += await pg.evaluate(ICONS702); names.append(await pg.evaluate(NAMES702))
    await add700(pg); await pg.wait_for_timeout(300)
    w += await pg.evaluate(ICONS702); names.append(await pg.evaluate(NAMES702))
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(400)
    w += await pg.evaluate(ICONS702); names.append(await pg.evaluate(NAMES702))
    await ctx.close()
    ok('n702: every 14-16 px interface icon draws the same 1.4 px line (they were 1.25-1.6 px)',
       len(w) >= 10 and all(abs(x - 1.4) <= 0.06 for x in w), sorted(set(w)))
    ok('n702: icons are decorative to VoiceOver, and an icon-only button says what it does',
       all(n['unhidden'] == 0 and n['unnamed'] == 0 for n in names), names)
    # 2 · Layout: on a phone the PDF gets the screen; a list under the page has no scroll area of its own
    pin = {}
    for k, vp in (('iphone', (390, 844)), ('iphone-landscape', (844, 390))):
        ctx, pg, errs = await forms700(br, vp=vp, dark=True, touch=True)
        await add700(pg); await pg.wait_for_timeout(400)
        await pg.evaluate("scrollTo(0,700)"); await pg.wait_for_timeout(300)
        pin[k] = await pg.evaluate(PINNED702)
        await ctx.close()
    ok('n702: scrolled into the form, pinned bars take at most a fifth of an iPhone (49 % in portrait and 54 % in landscape before)',
       pin['iphone'][0] <= 0.2 and pin['iphone-landscape'][0] <= 0.2, pin)
    ok('n702: when the box list and the details sit under the page, they scroll with the page, not inside a box of their own',
       not any(pin['iphone'][1]) and not any(pin['iphone-landscape'][1]), pin)
    # 3 · Larger text (the person's text size): words stay whole and the columns stack
    big = {}
    ctx, pg, errs = await forms700(br, vp=(1440, 900), dark=True)
    await pg.evaluate("document.documentElement.style.fontSize='200%'"); await pg.wait_for_timeout(200)
    await add700(pg); await pg.wait_for_timeout(500)
    big['mac-bar'] = await pg.evaluate(LINES702, '.map-bar .zoom button, .map-bar [data-act=publish]')
    big['mac-columns'] = await pg.evaluate("['.side','.insp'].map(s=>getComputedStyle(document.querySelector(s)).position)")
    await ctx.close()
    ctx, pg, errs = await forms700(br, vp=(390, 844), dark=True, touch=True)
    await pg.evaluate("document.documentElement.style.fontSize='200%'"); await pg.wait_for_timeout(200)
    await add700(pg); await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(400)
    big['iphone-sheet'] = await pg.evaluate(LINES702, '.pub header .btn')
    await ctx.close()
    ok('n702: with larger text "Fit", "Publish…" and the sheet\'s "Cancel" stay one word on one line (they broke letter by letter)',
       big['mac-bar'] and all(n == 1 for _, n in big['mac-bar'] + big['iphone-sheet']) and big['iphone-sheet'], big)
    ok('n702: with larger text on a Mac the box list and the details move under the page instead of squeezing it (they stayed three narrow columns)',
       big['mac-columns'] == ['static', 'static'], big['mac-columns'])
    # the ordinary Mac and iPad layouts are unchanged
    ctx, pg, errs = await forms700(br, vp=(1440, 900), dark=True)
    await add700(pg); await pg.wait_for_timeout(300)
    mac = await pg.evaluate("['.side','.insp','.map-bar'].map(s=>getComputedStyle(document.querySelector(s)).position)")
    # 4 · safe areas; 5 · Materials: the floating layer is flat and opaque over a dimming scrim, none of it in the content layer
    safe = await pg.evaluate("(()=>{let t='';for(const ss of document.styleSheets){try{for(const r of ss.cssRules)t+=r.cssText+'\\n'}catch(e){}}const has=(sel,w)=>t.split('\\n').some(l=>l.startsWith(sel)&&l.includes(w));return [has('.toast','safe-area-inset-bottom'),has('.scrim','safe-area-inset-left')]})()")
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(400)
    mat = await pg.evaluate("(()=>{const a=s=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e);const m=c.backgroundColor.match(/[\\d.]+/g).map(Number);return [m.length>3?m[3]:1,(c.backdropFilter||c.webkitBackdropFilter||'none')]};return {scrim:a('.scrim'),sheet:a('.scrim .sheet'),content:['.paper','.side','.insp','.map-bar'].map(s=>{const c=getComputedStyle(document.querySelector(s));return c.backdropFilter||c.webkitBackdropFilter||'none'})}})()")
    await ctx.close()
    ok('n702: the ordinary Mac layout is unchanged: three columns with the lists pinned beside the page', mac == ['sticky', 'sticky', 'sticky'], mac)
    ok('n702: notices and sheets stay inside the safe area (the home indicator, the notch in landscape)', safe == [True, True], safe)
    ok('n702: Materials: sheets are flat and opaque over a scrim that dims the page; nothing in the content layer is glass',
       mat['scrim'] and mat['scrim'][0] >= 0.5 and mat['sheet'] == [1, 'none'] and all(x == 'none' for x in mat['content']), mat)
