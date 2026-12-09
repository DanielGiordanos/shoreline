"""Client Check-In — the n464 build's own checks (Nov 30 2026): HIG Branding, Color, Dark Mode.
Rebuilt Nov 30 after the cloud workspace reset. Check-In was dark whatever the iPad was set to (Daniel: follow the
iPad), had no Increase Contrast values, theme-color was dark only, and "Instant translation" was 2.6 : 1."""
from core import *
from helpers import *
from checkin_t463 import CR

SCAN = "(sel)=>{const f=" + CR + ";document.querySelectorAll('[data-sc]').forEach(e=>e.removeAttribute('data-sc'));[...document.querySelectorAll(sel)].filter(e=>{if(e.closest('#staffPanel,[aria-hidden=true],.pvx-n463-sr,script,style'))return false;if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return false;let p=e;while(p){const c=getComputedStyle(p);if(c.display==='none'||c.visibility==='hidden'||+c.opacity===0)return false;p=p.parentElement}return true}).forEach((e,i)=>e.setAttribute('data-sc',i));return f('[data-sc]').filter(x=>x[1]<4.5)}"
BASICS = """(()=>{const g=e=>getComputedStyle(e);return {bg:g(document.documentElement).getPropertyValue('--bg').trim(),card:g(document.querySelector('.card')).backgroundColor,ink:g(document.getElementById('title')).color,
 scheme:g(document.documentElement).colorScheme,vca:g(document.querySelector('.brand img.vca')).content,pvx:g(document.querySelector('.brand .pvx img.i')).content,
 flag:g(document.querySelector('.lang-abbr.flag-fr')).backgroundImage.slice(0,30),themes:[...document.querySelectorAll('meta[name=theme-color]')].map(m=>m.media+'='+m.content)}})()"""


async def ci(br, dark, url='/checkin/'):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True, dark=dark)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}{url}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1200)
    return ctx, pg, errs


async def scan_all(pg):
    bad = []
    for n in (1, 2, 3, 4, 5):
        await pg.evaluate(f"current={n};update()"); await pg.wait_for_timeout(200)
        if n == 3:
            await pg.fill('#reason', 'She ate chocolate and is vomiting'); await pg.wait_for_timeout(600)
            await pg.evaluate("urgentInterrupt.classList.contains('show')&&urgentAck.click()")
        if n == 4: await pg.check('input[name=cpr][value=DNR]'); await pg.check('input[name=stab][value=DOCTOR_FIRST]')
        bad += [[n] + x for x in await pg.evaluate(SCAN, 'body *')]
    await pg.evaluate("current=3;update()"); await pg.fill('#reason', ''); await pg.click('#reason'); await pg.keyboard.type('He is not breathing well and collapsed', delay=3); await pg.wait_for_timeout(700)
    bad += [['urgent'] + x for x in await pg.evaluate(SCAN, '#urgentInterrupt *')]
    await pg.click('#urgentAck'); await pg.click('#langTrigger'); await pg.wait_for_timeout(400)
    bad += [['menu'] + x for x in await pg.evaluate(SCAN, '#langMenu *')]
    return bad


@section(id='c464', title='n464 · Check-In · Branding, Color, Dark Mode: follows the iPad’s Light or Dark setting (Daniel), the light-background logos, 4.5 : 1 everywhere in both, Increase Contrast, theme-color per appearance',
         apps=['checkin'], topics=['color', 'darkmode', 'branding'], engines=('chromium', 'webkit'))
async def s_c464(br):
    errs = []
    ctx, pg, e = await ci(br, dark=False)
    L = await pg.evaluate(BASICS)
    ok('Dark Mode · on a light iPad Check-In is light: page #EEF1F6, white card, navy text, color-scheme light; theme-color per appearance',
       L['bg'].upper() == '#EEF1F6' and L['card'] == 'rgb(255, 255, 255)' and L['ink'] == 'rgb(14, 26, 43)' and L['scheme'] == 'light'
       and sorted(L['themes']) == ["(prefers-color-scheme: dark)=#152033", "(prefers-color-scheme: light)=#FDFDFE"], L)
    ok('Branding · in light the logos are the suite’s light-background artwork; the flags keep their own images',
       'logo-light.png' in L['vca'] and 'pvx-icon-light.png' in L['pvx'] and L['flag'] != 'none', [L['vca'][-40:], L['pvx'][-40:], L['flag']])
    bad = await scan_all(pg)
    ok('Color · in light every text reads 4.5 : 1 or more against what’s behind it, on all five steps, the urgent notice and the language menu', not bad, bad[:6])
    # Auto: the iPad switches while Check-In is open
    await pg.keyboard.press('Escape'); await pg.evaluate("current=2;update()"); await pg.fill('#first', 'Alex')
    await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(300)
    d = await pg.evaluate("[getComputedStyle(document.querySelector('.card')).backgroundColor,document.getElementById('first').value]")
    await pg.emulate_media(color_scheme='light'); await pg.wait_for_timeout(300)
    l2 = await pg.evaluate("[getComputedStyle(document.querySelector('.card')).backgroundColor,document.getElementById('first').value]")
    ok('Dark Mode · on Auto, switching the iPad to Dark and back changes Check-In at once, and what was typed stays',
       d == ['rgb(18, 28, 48)', 'Alex'] and l2 == ['rgb(255, 255, 255)', 'Alex'], [d, l2])
    # Increase Contrast, light
    lc = await pg.evaluate("[getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(),getComputedStyle(document.getElementById('first')).borderTopColor]")
    await pg.emulate_media(color_scheme='light', contrast='more'); await pg.wait_for_timeout(200)
    lc2 = await pg.evaluate("[getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(),getComputedStyle(document.getElementById('first')).borderTopColor]")
    errs += e; await ctx.close()
    ctx, pg, e = await ci(br, dark=True)
    D = await pg.evaluate(BASICS)
    ok('Dark Mode · dark is as before: page #080E1A, card #121C30, its own logos; color-scheme dark',
       D['bg'].upper() == '#080E1A' and D['card'] == 'rgb(18, 28, 48)' and D['scheme'] == 'dark' and 'logo-light' not in D['vca'], D)
    badd = await scan_all(pg)
    await pg.keyboard.press('Escape'); await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(200)
    dc = await pg.evaluate("[getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(),getComputedStyle(document.getElementById('first')).borderTopColor]")
    await pg.emulate_media(color_scheme='dark', contrast='more'); await pg.wait_for_timeout(200)
    dc2 = await pg.evaluate("[getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(),getComputedStyle(document.getElementById('first')).borderTopColor]")
    ok('Color · in dark every text reads 4.5 : 1 or more too, the language menu included (“Instant translation” was 2.6 : 1)', not badd, badd[:6])
    ok('Color · Increase Contrast makes secondary text and field borders stronger, in light and in dark',
       lc[0] != lc2[0] and lc[1] != lc2[1] and dc[0] != dc2[0] and dc[1] != dc2[1], [lc, lc2, dc, dc2])
    errs += e; await ctx.close()
    ctx, pg, e = await ci(br, dark=False, url='/flow-client-checkin.html')
    G = await pg.evaluate("[getComputedStyle(document.querySelector('.card')).backgroundColor,getComputedStyle(document.getElementById('title')).color]")
    badg = await scan_all(pg)
    ok('The legacy copy (flow-client-checkin.html) follows the iPad with the same contrast', G[0] in ('rgb(255, 255, 255)', 'rgba(255, 255, 255, 0.86)') and G[1] == 'rgb(14, 26, 43)' and not badg, [G, badg[:4]])
    errs += e; await ctx.close()
    ok('No page errors (n464)', not errs, errs)
