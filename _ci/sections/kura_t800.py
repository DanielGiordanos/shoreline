"""n800 · Kura against the HIG: Design principles, Accessibility, App icons (round 1 of Kura's own pass).

Kura runs its own engine (Pyodide) on a fake in-memory Firebase (fixtures/kura_fake.js: the suite's fakefs plus Firestore Blobs,
ordered and limited queries). fixtures/kura_seed.json is a pretend hospital made through Kura's own commands: the synthetic
starter data (8 items, 4 areas, "Example Medical Supply") and four uses. Never the real workspace."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
DEV = {'mac': ((1440, 900), False), 'ipad': ((820, 1180), True), 'iphone': ((390, 844), True)}
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
CR = """(el)=>{ const rgb=s=>(s.match(/[\\d.]+/g)||[]).map(Number);
  const lum=c=>{const a=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2];};
  const mix=(f,b)=>{const a=f[3]===undefined?1:f[3]; return [0,1,2].map(i=>f[i]*a+b[i]*(1-a));};
  const layers=[]; for(let e=el;e;e=e.parentElement){ const s=getComputedStyle(e); let c=rgb(s.backgroundColor);
    if(/gradient/.test(s.backgroundImage)){ const m=s.backgroundImage.match(/rgba?\\([^)]+\\)/); if(m) c=rgb(m[0]); }
    if(c.length===3) c[3]=1; if(c.length&&c[3]>0){ layers.push(c); if(c[3]>=1) break; } }
  let b=[255,255,255]; for(let i=layers.length-1;i>=0;i--) b=mix(layers[i],b);
  const fc=rgb(getComputedStyle(el).color); const f=mix(fc,b); const x=lum(f), y=lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }"""

async def k800(br, device='mac', dark=False, hash='#overview'):
    vp, touch = DEV[device]
    mobile = touch and ENGINE == 'chromium' and device == 'iphone'
    ctx = await br.new_context(viewport={'width': vp[0], 'height': vp[1]}, color_scheme='dark' if dark else 'light', has_touch=touch, is_mobile=mobile,
                               device_scale_factor=2 if touch else 1, service_workers='block', timezone_id='America/New_York', locale='en-US')
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'dark' if dark else 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE)
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        elif u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route); await kura_clock(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(f'http://127.0.0.1:{PORT}/kura/{hash}')
    await until(pg, READY, 120000); await pg.wait_for_timeout(1500)
    return ctx, pg, errs

async def go(pg, h):
    await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(1300)

@section(id='t800', title="n800 · Kura: Design principles, Accessibility, App icons (problems wait for Dismiss, 4.5 : 1, 44 pt on touch, focus rings, larger text, no synthetic stock on the web, a returning visitor gets the build)",
         apps=['kura'], topics=['accessibility', 'color', 'layout', 'hig'], engines=('chromium', 'webkit'))
async def s_t800(br):
    K = os.path.join(BUILD, 'kura')
    # ── a returning visitor gets this build: the service worker keeps the URLs the page asks for ──
    import re
    idx = open(os.path.join(K, 'index.html'), encoding='utf-8').read(); sw = open(os.path.join(K, 'sw.js'), encoding='utf-8').read()
    asked = re.findall(r"""(?:href|import \{ install \} from|import\()\s*=?\s*['"]\.?/?(src/[^'"?]+\.(?:css|js))\?v=([0-9a-f]{10})""", idx)
    missing = [f'{p}?v={v}' for p, v in asked if f'"{p}?v={v}"' not in sw]
    ok('t800 the service worker keeps every file the page asks for, at the same version', asked and not missing, missing)

    # ── Mac, light: messages, contrast, focus, the area map, the drawer ──
    ctx, pg, errs = await k800(br, 'mac', False)
    comp = await pg.evaluate("[...document.querySelectorAll('script[type=module]')].map(s=>s.textContent).join('')")
    await pg.evaluate("""async()=>{const v=[...performance.getEntriesByType('resource')].map(r=>r.name).find(n=>/ui\\/components\\.js\\?v=/.test(n));
        const c=await import(v); c.Toast({message:'Kura couldn’t save that (t800)',tone:'critical'}); c.Toast({message:'Saved (t800)'}); }""")
    await pg.wait_for_timeout(8000)
    left = await pg.evaluate("[...document.querySelectorAll('.pv-toast')].map(n=>n.textContent.trim())")
    ok('t800 an error is still there after 8 s; a success has gone', any('couldn’t save' in t for t in left) and not any('Saved (t800)' in t for t in left), left)
    had = await pg.evaluate("[...document.querySelectorAll('.pv-toast')].some(n=>/couldn’t save/.test(n.textContent))")
    if had: await pg.click('.pv-toast button[aria-label^="Dismiss"]'); await pg.wait_for_timeout(300)
    ok('t800 Dismiss takes the error away', had and not await pg.evaluate("[...document.querySelectorAll('.pv-toast')].some(n=>/couldn’t save/.test(n.textContent))"))
    heads = await pg.evaluate(f"[...document.querySelectorAll('.kura-nav-head')].map(e=>({CR})(e))")
    ok('t800 light: the sidebar group headings read at 4.5 : 1', heads and min(heads) >= 4.5, heads)
    cells = await pg.evaluate("""[...document.querySelectorAll('.ovx-cell')].map(c=>{const r=c.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
        return [[x-13,y],[x+13,y],[x,y-13],[x,y+13]].every(([a,b])=>{const h=document.elementFromPoint(a,b); return h===c||c.contains(h);});})""")
    ok('t800 the area map: each cell answers 28 pt around it with a mouse', cells and all(cells), cells)
    await go(pg, '#inventory')
    sel = await pg.evaluate("[...document.querySelectorAll('.kura-main select')].length")
    for _ in range(40):
        await pg.keyboard.press('Tab')
        if await pg.evaluate("document.activeElement.tagName==='SELECT'"): break
    ring = await pg.evaluate("(e=>e.tagName==='SELECT'&&(getComputedStyle(e).outlineStyle!=='none'&&parseFloat(getComputedStyle(e).outlineWidth)>=2))(document.activeElement)")
    ok('t800 the inventory filters show a focus ring', sel and ring, sel)
    badge = await pg.evaluate(f"(()=>{{const b=[...document.querySelectorAll('.pv-badge[data-tone=critical]')].find(e=>e.offsetParent); return b?({CR})(b):0;}})()")
    ok('t800 light: the "Out of stock" badge reads at 4.5 : 1', badge >= 4.5, badge)
    await pg.locator('.kura-main tbody tr, .kura-main [role=row]').filter(has_text='Sterile gauze').first.click(); await pg.wait_for_timeout(1200)
    dts = await pg.evaluate(f"[...document.querySelectorAll('dialog[open] dt, dialog[open] .pv-metric-label')].filter(e=>e.offsetParent).map(e=>({CR})(e))")
    ok("t800 light: an item's field labels in its drawer read at 4.5 : 1", dts and min(dts) >= 4.5, dts)
    sizes = await pg.evaluate("[...document.querySelectorAll('dialog[open] dt')].slice(0,2).map(e=>getComputedStyle(e).fontSize)")
    await pg.evaluate("document.documentElement.style.fontSize='24px'"); await pg.wait_for_timeout(300)
    sizes2 = await pg.evaluate("[...document.querySelectorAll('dialog[open] dt')].slice(0,2).map(e=>getComputedStyle(e).fontSize)")
    ok("t800 a drawer's labels follow the person's text size", sizes and sizes != sizes2, [sizes, sizes2])
    await pg.evaluate("document.documentElement.style.fontSize=''"); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    await go(pg, '#settings')
    txt = await pg.evaluate("document.querySelector('.kura-main').innerText")
    ok('t800 Settings on the web offers no synthetic starter data (the real workspace)', 'synthetic starter data' not in txt.lower() and 'Settings' in txt, txt[:200])
    ok('t800 no page errors (Mac, light)', not errs, errs[:3])
    await ctx.close()

    # ── Mac, dark: the main button ──
    ctx, pg, errs = await k800(br, 'mac', True, '#inventory')
    prim = await pg.evaluate(f"[...document.querySelectorAll('.kura-main .pv-button--primary, .ovx-primary')].filter(e=>e.offsetParent&&!e.disabled).map(e=>[e.textContent.trim(),({CR})(e)])")
    ok('t800 dark: a main button reads at 4.5 : 1 (dark ink on the cyan)', prim and min(p[1] for p in prim) >= 4.5, prim)
    ok('t800 no page errors (Mac, dark)', not errs, errs[:3])
    await ctx.close()

    # ── iPad: 44 pt on touch ──
    ctx, pg, errs = await k800(br, 'ipad', False, '#inventory')
    side = await pg.evaluate("[...document.querySelectorAll('.kura-nav .pv-sidebar-item')].filter(e=>e.offsetParent).map(e=>Math.round(e.getBoundingClientRect().height))")
    ok('t800 iPad: the sidebar pages are 44 pt tall', side and min(side) >= 44, side)
    await pg.get_by_role('button', name='Add item').first.click(); await pg.wait_for_timeout(1000)
    close = await pg.evaluate("(b=>b?[Math.round(b.getBoundingClientRect().width),Math.round(b.getBoundingClientRect().height)]:null)([...document.querySelectorAll('dialog[open] .pv-dialog-head .pv-button')].find(b=>/^Close/.test(b.getAttribute('aria-label')||'')))")
    ok("t800 iPad: a sheet's Close is 44 × 44 pt", close and min(close) >= 44, close)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    await go(pg, '#insights')
    ins = await pg.evaluate("[...document.querySelectorAll('.ins-round, .ins-notch-tab')].filter(e=>e.offsetParent).map(e=>[e.getAttribute('aria-label')||e.textContent.trim().slice(0,14),Math.round(e.getBoundingClientRect().width),Math.round(e.getBoundingClientRect().height)])")
    ok("t800 iPad: Insights' round buttons and tabs are 44 pt", ins and all(min(w, h) >= 44 if 'notch' not in n else h >= 44 for n, w, h in ins), ins)
    ok('t800 no page errors (iPad)', not errs, errs[:3])
    await ctx.close()

    # ── iPhone: the tab bar's words, the header, and larger text ──
    ctx, pg, errs = await k800(br, 'iphone', False, '#brief')
    tabs = await pg.evaluate(f"[...document.querySelectorAll('.kura-tab:not([aria-current]) .kura-tab-label')].map(e=>({CR})(e))")
    ok("t800 light: the iPhone tab bar's labels read at 4.5 : 1", tabs and min(tabs) >= 4.5, tabs)
    await go(pg, '#overview'); await pg.evaluate("window.scrollTo(0, 700)"); await pg.wait_for_timeout(600)
    ttl = await pg.evaluate("(t=>!t||getComputedStyle(t).display==='none'||+getComputedStyle(t).opacity===0)(document.querySelector('.kura-header-title'))")
    ok("t800 iPhone: the scrolled page title doesn't sit on Sign out", ttl)
    await pg.evaluate("window.scrollTo(0,0); document.documentElement.style.fontSize='34px'"); await pg.wait_for_timeout(500)
    bad = {}
    for h in ['#overview', '#brief', '#inventory', '#scan', '#expiry', '#insights', '#integrations', '#settings']:
        await go(pg, h)
        r = await pg.evaluate("""(()=>{const W=innerWidth, o=[];
            const hdr=[...document.querySelectorAll('.kura-brand, .header-actions > *, .kura-tab')].map(e=>e.getBoundingClientRect());
            hdr.forEach((r,i)=>{ if(r.width&&(r.left<-0.5||r.right>W+0.5)) o.push('off screen '+i); });
            const b=document.querySelector('.kura-brand').getBoundingClientRect(), a=document.querySelector('.header-actions').getBoundingClientRect();
            if(a.left<b.right-0.5) o.push('header overlaps the wordmark');
            document.querySelectorAll('.kura-main *').forEach(e=>{const r=e.getBoundingClientRect(); if(!r.width||e.closest('[inert]')) return;
              for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){ if(/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return; }
              if(r.right>W+1||r.left<-1) o.push(e.tagName+'.'+String(e.className.baseVal??e.className).slice(0,24)); });
            return o.slice(0,5);})()""")
        if r: bad[h] = r
    ok('t800 iPhone at 200 % text: nothing runs off the screen, the header and all five tabs fit', not bad, bad)
    ok('t800 no page errors (iPhone)', not errs, errs[:3])
    await ctx.close()
