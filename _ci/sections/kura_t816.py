"""n816 · Kura against the HIG: Tab views, Activity views, Buttons, Context menus (round 17 of Kura's own pass).

Same setup as t800 to t815: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"

async def k816(br, hash='#overview', phone=False):
    ctx = await br.new_context(viewport={'width': 390, 'height': 844} if phone else {'width': 1440, 'height': 900}, has_touch=phone, service_workers='block', timezone_id='America/New_York', locale='en-US')
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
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

MENU = "[...document.querySelectorAll('.kura-ctx [role=menuitem]')].map(b=>b.textContent)"
SHEET = "[...document.querySelectorAll('dialog[open]')].pop()?.querySelector('h2')?.textContent||''"
PLAIN = "[...document.querySelectorAll('.kura-main .pv-button--primary')].filter(b=>b.checkVisibility()).map(b=>b.textContent)"
async def go(pg, h): await pg.evaluate(f"location.hash='#{h}'"); await pg.wait_for_timeout(1500)
async def shut(pg):
    for _ in range(3):
        if await pg.evaluate("!!document.querySelector('dialog[open]')"): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)

@section(id='t816', title="n816 · Kura: Tab views, Activity views, Buttons, Context menus (a menu on every item, place, vendor and order; buttons that press, wait and say what they open; tabs with a name)",
         apps=['kura'], topics=['buttons', 'context-menus', 'tab-views', 'hig'], engines=('chromium', 'webkit'))
async def s_t816(br):
    ctx, pg, errs = await k816(br, '#inventory')
    row = pg.locator('.kura-main tbody tr', has_text='Surgical drape')
    await row.locator('td').first.click(button='right'); await pg.wait_for_timeout(300); m = await pg.evaluate(MENU)
    ok("t816 a right-click on an item offers its commands (it was the browser's menu)", m == ['Use stock…', 'Add stock…', 'Move stock…', 'Order…', 'Count…', 'Edit item…', 'Print label…'], m)
    if m:
        n = await pg.evaluate("[document.querySelector('.kura-ctx').getAttribute('aria-label'),document.querySelectorAll('.kura-ctx kbd').length,document.querySelectorAll('.kura-ctx-on').length]")
        await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowUp'); last = await pg.evaluate("document.activeElement.textContent")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); back = await pg.evaluate("[document.querySelectorAll('.kura-ctx,.kura-ctx-on').length,document.activeElement.textContent.includes('Surgical drape')]")
        ok("t816 it's named for the item, walks with the arrows, and Esc goes back to the row", n == ['Actions for Surgical drape', 0, 1] and last == 'Print label…' and back == [0, True], [n, last, back])
        await row.locator('td').first.click(button='right'); await pg.wait_for_timeout(250); other = pg.locator('.kura-main tbody tr', has_text='Sterile gauze').locator('td').last
        await other.click(); await pg.wait_for_timeout(700); s = await pg.evaluate("[document.querySelectorAll('.kura-ctx').length,document.querySelectorAll('dialog[open]').length]")
        ok("t816 a click elsewhere only closes the menu", s == [0, 0], s)
        await row.locator('td').first.click(button='right'); await pg.wait_for_timeout(250); await pg.locator('.kura-ctx [role=menuitem]', has_text='Edit item').click(); await pg.wait_for_timeout(900)
        s = [await pg.evaluate(SHEET), await pg.evaluate("[...document.querySelectorAll('dialog[open] input')].some(i=>i.value==='Surgical drape')")]
        ok("t816 a command opens that item's sheet", s == ['Edit item', True], s); await shut(pg)
        got = {}
        for pgn, sel in (('locations', '.kl-item'), ('vendors', '.kura-main tbody tr'), ('overview', '.ovx-zone')):
            await go(pg, pgn); await pg.locator(sel).first.click(button='right'); await pg.wait_for_timeout(300); got[pgn] = await pg.evaluate(MENU); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.locator('button.ovx-tr').first.scroll_into_view_if_needed(); await pg.wait_for_timeout(500); await pg.locator('button.ovx-tr').first.click(button='right'); await pg.wait_for_timeout(300); got['list'] = (await pg.evaluate(MENU))[:1]; await pg.keyboard.press('Escape')
        ok("t816 places and vendors have one too, wherever they show", got['locations'][:2] == ['Start count…', 'Move stock here…'] and got['overview'] == got['locations'] and got['vendors'] == ['Create order…', 'Edit vendor…'] and got['list'] == ['Use stock…'], got)
    # labels
    await go(pg, 'inventory'); await pg.locator('.kura-main tbody tr td').first.click(); await pg.wait_for_timeout(1000); await pg.locator('dialog[open] .pv-menu > button').click(); await pg.wait_for_timeout(300)
    d = await pg.evaluate("[...document.querySelectorAll('dialog[open] .pv-menu-item')].map(b=>b.textContent)"); tb = await pg.evaluate("document.querySelector('dialog[open] [role=tablist]').getAttribute('aria-label')")
    await pg.keyboard.press('Escape'); await shut(pg); h = await pg.evaluate("[...document.querySelectorAll('.kura-main .pv-page-header button')].map(b=>b.textContent)")
    ok("t816 a button that opens a sheet ends in an ellipsis", all(x.endswith('…') for x in d + h) and len(d) >= 8 and h == ['Import CSV…', 'Add item…'], [d, h])
    ok("t816 an item's tabs are named for the item (every tab group was \"Views\")", tb.endswith(', details') and tb != 'Views', tb)
    # one prominent button
    p = {}
    for pgn in ('orders', 'counts', 'kits'): await go(pg, pgn); p[pgn] = await pg.evaluate(PLAIN)
    ok("t816 one prominent button on an empty page (there were two of the same)", all(len(v) == 1 for v in p.values()), p)
    await go(pg, 'vendors'); w = await pg.evaluate("[...document.querySelectorAll('.kura-main tbody tr button:not(.pv-table-row-action)')].map(b=>[b.textContent,document.getElementById(b.getAttribute('aria-describedby'))?.textContent])")
    ok("t816 Edit on a row is described by its row", bool(w) and w[0][0] == 'Edit…' and w[0][1] == 'Example Medical Supply', w)
    # a button that waits
    await go(pg, 'inventory')
    b = await pg.evaluate("""(async()=>{const x=[...document.querySelectorAll('.kura-main button')].find(b=>b.textContent.trim()==='Export');const real=URL.createObjectURL;let n=0;
      const m=await import([...document.querySelectorAll('script[type=module]')].map(s=>s.src).find(s=>/app\\.js/.test(s))).catch(()=>null);
      const c=performance.getEntriesByType('resource').map(r=>r.name).find(u=>/ui\\/components\\.js/.test(u));const {Button,working}=await import(c);if(!working)return null;
      let done;const t=Button({label:'Test',onClick:()=>{n++;return new Promise(r=>done=r);}});document.body.append(t);t.click();t.click();const at0=t.className.includes('is-busy');await new Promise(r=>setTimeout(r,450));
      const mid=[n,t.getAttribute('aria-busy'),!!t.querySelector('.kura-spinner'),getComputedStyle(t).opacity];done();await new Promise(r=>setTimeout(r,60));const end=[t.getAttribute('aria-busy'),!!t.querySelector('.kura-spinner'),t.textContent];
      const s=Button({label:'Save'});document.body.append(s);const back=working(s,'Saving…');const w=[s.textContent,s.disabled,getComputedStyle(s).opacity];back();const w2=[s.textContent,s.disabled];t.remove();s.remove();return [at0,mid,end,w,w2];})()""")
    ok("t816 a button at work shows a spinner after a moment, can't be pressed twice, stays readable and comes back", b == [False, [1, 'true', True, '1'], [None, False, 'Test'], ['Saving…', True, '1'], ['Save', False]], b)
    # press
    sel = {'Search': '.kura-search-trigger', 'primary': '.kura-main .pv-page-header .pv-button--primary', 'nav': '.kura-rail .kura-nav button, .kura-rail nav button'}; pr = {}
    for k, q in sel.items():
        r = await pg.evaluate("q=>{const r=[...document.querySelectorAll(q)].find(b=>b.checkVisibility()).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}", q)
        await pg.mouse.move(*r); await pg.wait_for_timeout(350); await pg.mouse.down(); await pg.wait_for_timeout(300)
        pr[k] = await pg.evaluate("q=>getComputedStyle([...document.querySelectorAll(q)].find(b=>b.checkVisibility())).filter", q); await pg.mouse.move(2, 895); await pg.mouse.up(); await pg.wait_for_timeout(200)
    ok("t816 buttons answer a press (the main button's hover hid it, Search had none)", all('brightness(0.88)' in v for v in pr.values()), pr); await shut(pg)
    # Insights' tabs
    await go(pg, 'insights'); t = pg.locator('.ins-notch [role=tab]'); await t.first.focus(); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(300)
    i = await pg.evaluate("[document.activeElement.id,[...document.querySelectorAll('.ins-notch [role=tab]')].filter(x=>x.tabIndex===0).length,document.getElementById(document.activeElement.getAttribute('aria-controls'))?.getAttribute('aria-labelledby')]")
    ok("t816 Insights' tabs are one Tab stop, the arrows switch, and each names its pane", i == ['ins-tab-waste', 1, 'ins-tab-waste'], i)
    ok("t816 no page errors on the Mac", not errs, errs[:3]); await ctx.close()
    # iPhone
    ctx, pg, errs = await k816(br, '#inventory', phone=True)
    await pg.evaluate("""(async()=>{const e=document.querySelector('.inventory-mobile-row .quantity'),r=e.getBoundingClientRect(),o={bubbles:true,cancelable:true,pointerType:'touch',isPrimary:true,pointerId:5,button:0,clientX:r.x+20,clientY:r.y+8};
      e.dispatchEvent(new PointerEvent('pointerdown',o));await new Promise(r=>setTimeout(r,650));e.dispatchEvent(new PointerEvent('pointerup',o));e.click();})()"""); await pg.wait_for_timeout(500)
    q = await pg.evaluate("(()=>{const m=document.querySelector('.kura-ctx');if(!m)return null;const r=m.getBoundingClientRect();return [m.querySelectorAll('[role=menuitem]').length,r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,document.querySelectorAll('dialog[open]').length]})()")
    ok("t816 iPhone: touch and hold opens the menu on the screen, and lifting the finger doesn't open the item too", q == [7, True, 0], q)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await pg.locator('.inventory-mobile-row').first.click(); await pg.wait_for_timeout(1200)
    a = await pg.evaluate("(()=>{const l=document.querySelector('dialog[open] [role=tablist]');return [l.dataset.more,getComputedStyle(l.parentElement,'::after').width]})()"); await pg.locator('dialog[open] [role=tab]').last.focus(); await pg.locator('dialog[open] [role=tab]').first.focus(); await pg.keyboard.press('End'); await pg.wait_for_timeout(500)
    z = await pg.evaluate("(()=>{const l=document.querySelector('dialog[open] [role=tablist]'),b=l.querySelector('[aria-selected=true]').getBoundingClientRect(),r=l.getBoundingClientRect();return [l.dataset.more,b.left>=r.left-1&&b.right<=r.right+1]})()")
    ok("t816 iPhone: tabs that run past the edge show it with a chevron, and the chosen one is in view", a == ['end', '8px'] and z == ['start', True], [a, z])
    ok("t816 no page errors on iPhone", not errs, errs[:3]); await ctx.close()
