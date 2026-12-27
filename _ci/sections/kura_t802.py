"""n802 · Kura against the HIG: Icons, Layout, Materials (round 3 of Kura's own pass).

Same setup as t800 and t801: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio, re
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
DEV = {'mac': ((1440, 900), False), 'ipad': ((820, 1180), True), 'iphone': ((390, 844), True)}
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"

async def k802(br, device='mac', dark=False, more=False, hash='#overview', noblur=False, textpx=None):
    vp, touch = DEV[device]
    mobile = touch and ENGINE == 'chromium' and device == 'iphone'
    opts = dict(viewport={'width': vp[0], 'height': vp[1]}, color_scheme='dark' if dark else 'light', has_touch=touch, is_mobile=mobile,
                device_scale_factor=2 if touch else 1, service_workers='block', timezone_id='America/New_York', locale='en-US')
    if more: opts['contrast'] = 'more'
    ctx = await br.new_context(**opts)
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'dark' if dark else 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
    pre = "try{localStorage.setItem('anesia:v1:blur','0')}catch(e){};" if noblur else ''
    await ctx.add_init_script(pre + 'window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE)
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        elif u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route); await kura_clock(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    if textpx:   # the browser's own text size (media queries in rem follow it), Chromium only
        cdp = await ctx.new_cdp_session(pg); await cdp.send('Page.setFontSizes', {'fontSizes': {'standard': textpx, 'fixed': int(textpx * .8)}})
    await pg.goto(f'http://127.0.0.1:{PORT}/kura/{hash}')
    await until(pg, READY, 120000); await pg.wait_for_timeout(1500)
    return ctx, pg, errs

async def go(pg, h):
    await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(1300)
    await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")

TOASTS = """async()=>{const v=[...performance.getEntriesByType('resource')].map(r=>r.name).find(n=>/ui\\/components\\.js\\?v=/.test(n));
  const c=await import(v); c.Toast({message:'Saved (t802)'}); c.Toast({message:'Kura couldn’t save that (t802)',tone:'critical'});
  await new Promise(r=>setTimeout(r,500));
  const cr=(f,b)=>{const L=c=>{const m=c.match(/[\\d.]+/g).map(Number);return m.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)};const x=L(f),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  return [...document.querySelectorAll('.pv-toast')].map(t=>{const s=getComputedStyle(t),i=t.querySelector('.pv-icon, svg');
    const m=s.backgroundColor.match(/[\\d.]+/g).map(Number), a=m[3]===undefined?1:m[3], solid='rgb('+m.slice(0,3).join(',')+')';
    return {tone:t.dataset.tone, bg:s.backgroundColor, alpha:a, bf:(s.backdropFilter||s.webkitBackdropFilter||'none'), shadow:s.boxShadow, icon:i?getComputedStyle(i).color:null, ink:s.color, ratio:+cr(s.color, solid).toFixed(2)};});}"""
WARN = {'light': 'rgb(179, 38, 30)', 'dark': 'rgb(255, 138, 128)'}

@section(id='t802', title="n802 · Kura: Icons, Layout, Materials (messages and the iPhone tab bar wear the suite's glass and go solid when asked, one scrim, the drawer floats, safe areas, rows stack at large text, symbols grow with their words)",
         apps=['kura'], topics=['materials', 'layout', 'icons', 'hig'], engines=('chromium', 'webkit'))
async def s_t802(br):
    # ── Materials: messages, the scrim, the drawer, both looks on a Mac ──
    for dark in (False, True):
        look = 'dark' if dark else 'light'
        ctx, pg, errs = await k802(br, 'mac', dark)
        ts = await pg.evaluate(TOASTS)
        glass = ts and all(abs(t['alpha'] - .86) < .01 and 'blur(12px)' in t['bf'] for t in ts)
        ok(f"t802 {look}: messages wear the suite's glass (86 %, blur 12, saturate 160 %)", glass, ts)
        crit = [t for t in ts if t['tone'] == 'critical']
        ok(f"t802 {look}: an error keeps the glass and is marked by its warning symbol and a red edge", crit and crit[0]['icon'] == WARN[look] and WARN[look] in crit[0]['shadow'], crit)
        ok(f"t802 {look}: a message's words read at 4.5 : 1 on the glass", ts and min(t['ratio'] for t in ts) >= 4.5, [t['ratio'] for t in ts])
        await pg.evaluate("document.querySelectorAll('.pv-toast button').forEach(b=>b.click())")
        await go(pg, '#inventory')
        await pg.locator('.kura-main tbody tr').filter(has_text='Sterile gauze').first.click(); await pg.wait_for_timeout(1200)
        d = await pg.evaluate("""(()=>{const d=document.querySelector('dialog[open]'),r=d.getBoundingClientRect(),s=getComputedStyle(d),b=getComputedStyle(d,'::backdrop');
            return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(innerWidth-r.right),b:Math.round(innerHeight-r.bottom),rad:s.borderTopLeftRadius,rad2:s.borderBottomRightRadius,scrim:b.backgroundColor,blur:b.backdropFilter||'none'}})()""")
        ok(f"t802 {look}: an item's drawer floats 12 pt from the window's edges with 20 pt corners", d['t'] == 12 and d['r'] == 12 and d['b'] == 12 and d['rad'] == '20px' and d['rad2'] == '20px', d)
        ok(f"t802 {look}: the scrim is the suite's one dim (.42) and never blurs", d['scrim'] == 'rgba(8, 14, 26, 0.42)' and d['blur'] in ('none', ''), d)
        ok(f't802 no page errors (Mac, {look})', not errs, errs[:3])
        await ctx.close()

    # ── Solid when asked: Increase Contrast, a slow device (the shared anesia:v1:blur guard), Reduce Transparency ──
    ctx, pg, errs = await k802(br, 'mac', False, True)
    ts = await pg.evaluate(TOASTS)
    ok('t802 Increase Contrast: messages are solid, with no blur', ts and all(t['alpha'] == 1 and t['bf'] in ('none', '') for t in ts), ts)
    await ctx.close()
    ctx, pg, errs = await k802(br, 'iphone', True, noblur=True)
    tb = await pg.evaluate("(()=>{const s=getComputedStyle(document.querySelector('.kura-tabbar'));return [document.documentElement.classList.contains('pvx-noblur'), s.backgroundColor, s.backdropFilter||s.webkitBackdropFilter||'none']})()")
    ok('t802 a device the suite found too slow (shared guard): the tab bar is solid', tb[0] and tb[1] == 'rgb(23, 36, 64)' and tb[2] in ('none', ''), tb)
    await ctx.close()
    if ENGINE == 'chromium':
        ctx, pg, errs = await k802(br, 'iphone', False)
        cdp = await ctx.new_cdp_session(pg); await cdp.send('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-reduced-transparency', 'value': 'reduce'}]}); await pg.wait_for_timeout(300)
        tb = await pg.evaluate("(()=>{const s=getComputedStyle(document.querySelector('.kura-tabbar'));return [s.backgroundColor, s.backdropFilter||'none']})()")
        ok('t802 Reduce Transparency: the tab bar is solid', tb[0] == 'rgb(255, 255, 255)' and tb[1] in ('none', ''), tb)
        await ctx.close()

    # ── iPhone: the tab bar's glass, the drawer full screen inside the safe areas, the safe-area rules ──
    ctx, pg, errs = await k802(br, 'iphone', False)
    tb = await pg.evaluate("(()=>{const s=getComputedStyle(document.querySelector('.kura-tabbar'));return [s.backgroundColor, s.backdropFilter||s.webkitBackdropFilter||'none']})()")
    ok("t802 iPhone: the tab bar wears the glass", tb[0] == 'rgba(255, 255, 255, 0.86)' and 'blur(12px)' in tb[1], tb)
    safe = await pg.evaluate("""(()=>{const want={'.kura-header':'safe-area-inset-left','.kura-rail':'safe-area-inset-left','.kura-main':'safe-area-inset-right','.pv-drawer':'safe-area-inset-top','.pv-dialog:not(.pv-drawer)':'safe-area-inset-top'};const got={};
        const walk=rs=>{for(const r of rs){ if(r.cssRules) walk(r.cssRules); if(!r.selectorText) continue; for(const k in want){ if(r.selectorText.includes(k)&&r.cssText.includes(want[k])) got[k]=true; } }};
        for(const s of document.styleSheets){ try{ walk(s.cssRules); }catch(e){} } return Object.keys(want).filter(k=>!got[k]);})()""")
    ok('t802 the header, sidebar, pages, the phone drawer and sheets keep clear of the safe areas', not safe, safe)
    await go(pg, '#inventory')
    await pg.locator('.inventory-mobile-row').filter(has_text='Sterile gauze').first.click(); await pg.wait_for_timeout(1200)
    dr = await pg.evaluate("(()=>{const d=document.querySelector('dialog[open].pv-drawer');if(!d)return null;const r=d.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]})()")
    ok("t802 iPhone: an item's drawer fills the screen", dr == [0, 0, 390, 844], dr)
    ok('t802 no page errors (iPhone)', not errs, errs[:3])
    await ctx.close()

    # ── Layout at the default text size: Insights' value tabs keep their words whole; symbols grow with their words ──
    ctx, pg, errs = await k802(br, 'mac', False)
    await go(pg, '#insights')
    tabs = await pg.evaluate("""[...document.querySelectorAll('.ins-tab-name')].map(e=>{const r=document.createRange();r.selectNodeContents(e);return [e.textContent.trim(),[...r.getClientRects()].filter(q=>q.width>0).length]})""")
    ok("t802 Insights' value tabs never break a word (\"Emergency\")", tabs and all(n <= len(t.split()) for t, n in tabs), tabs)
    await pg.evaluate("document.documentElement.style.fontSize='24px'"); await pg.wait_for_timeout(300)
    arr = await pg.evaluate("(e=>e?Math.round(e.getBoundingClientRect().width):null)(document.querySelector('.ins-arrow'))")
    ok("t802 Insights' arrow grows with the text (in rem)", arr == 21, arr)
    await ctx.close()

    # ── Large text on a phone (the browser's own text size, 200 %): rows stack, nothing breaks inside a word ──
    if ENGINE == 'chromium':
        ctx, pg, errs = await k802(br, 'iphone', False, textpx=32)
        BROKEN = """(sel)=>[...document.querySelectorAll(sel)].filter(e=>e.getBoundingClientRect().width).flatMap(e=>{const n=[...e.childNodes].find(x=>x.nodeType===3&&x.textContent.trim());if(!n)return [];
            return n.textContent.trim().split(/\\s+/).filter(w=>{const i=n.textContent.indexOf(w);const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+w.length);return [...r.getClientRects()].filter(q=>q.width>0).length>1}).map(w=>e.className.split(' ')[0]+': '+w)})"""
        bad = {}
        for h, sel in [('#overview', '.ovx-prod'), ('#expiry', '.pv-metric-label'), ('#activity', '.kl-title'), ('#locations', '.kl-title'), ('#insights', '.ins-row-name strong')]:
            await go(pg, h)
            b = await pg.evaluate(BROKEN, sel)
            if b: bad[h] = b[:5]
        ok('t802 iPhone at 200 % text: rows stack and no name or label breaks inside a word', not bad, bad)
        await go(pg, '#overview')
        bd = await pg.evaluate("(e=>e?[Math.round(e.getBoundingClientRect().height),Math.round(e.parentElement.getBoundingClientRect().height)]:null)(document.querySelector('.ovx-round .ovx-badge'))")
        ok("t802 iPhone at 200 % text: the alerts badge stays small enough to leave its symbol in view", bd and bd[0] <= 22, bd)
        ok('t802 no page errors (iPhone, 200 % text)', not errs, errs[:3])
        await ctx.close()
