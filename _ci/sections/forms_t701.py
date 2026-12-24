"""n701 · Forms against the HIG: Branding, Color, Dark Mode (round 2 of Forms' own pass).
Forms on the fake Firebase, signed in as Daniel, with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700
from core import until

# contrast of a symbol (its stroke) or a text against what is painted behind it
CR701 = r"""(sel)=>{const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
 const rgb=s=>{const m=(s||'').match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,/]+/).filter(Boolean).map(Number);return [p[0],p[1],p[2],p.length>3?p[3]:1]};
 const bgOf=e=>{const L=[];for(let x=e;x;x=x.parentElement){const b=rgb(getComputedStyle(x).backgroundColor);if(b&&b[3]>0){L.push(b);if(b[3]>=1)break}}const bb=rgb(getComputedStyle(document.body).backgroundColor);let c=bb.slice(0,3);if(L.length&&L[L.length-1][3]>=1)c=L.pop().slice(0,3);for(let i=L.length-1;i>=0;i--){const l=L[i];c=c.map((v,k)=>v*(1-l[3])+l[k]*l[3])}return c};
 return [...document.querySelectorAll(sel)].filter(e=>e.getBoundingClientRect().width).map(e=>{const cs=getComputedStyle(e.querySelector('path,circle,rect,line')||e);const c=rgb(e instanceof SVGElement?(cs.stroke!=='none'?cs.stroke:cs.fill):cs.color);const bg=bgOf(e);const a=lum(c.slice(0,3).map((v,k)=>v*c[3]+bg[k]*(1-c[3]))),b=lum(bg);return +((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)})}"""
PH701 = r"""(()=>{const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
 const rgb=s=>(s.match(/[\d.]+/g)||[]).map(Number);const e=document.querySelector('#fsearch');if(!e)return null;const p=getComputedStyle(e,'::placeholder');
 let bg=null;for(let x=e;x;x=x.parentElement){const b=rgb(getComputedStyle(x).backgroundColor);if(b.length===3||(b.length>3&&b[3]>.9)){bg=b;break}}
 const c=rgb(p.color),a=lum(c),b=lum(bg);return [+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2),p.opacity]})()"""


@section(id='t701', title='n701 · Forms: Branding, Color, Dark Mode (the colour scheme follows the look, readable placeholders, a softer page in dark, light variants of the slot symbols, no other company\'s name)',
         apps=['forms'], topics=['color', 'dark-mode', 'branding'], engines=('chromium', 'webkit'))
async def s_t701(br):
    # 1 · the colour scheme follows the look; the Publish sheet's radios are drawn dark in dark
    cs = {}; ph = {}; pg_dim = {}
    for dark in (True, False):
        k = 'dark' if dark else 'light'
        ctx, pg, errs = await forms700(br, dark=dark)
        ph[k] = await pg.evaluate(PH701)
        await add700(pg); await until(pg, "!!document.querySelector('.page canvas')", 15000); await pg.wait_for_timeout(300)
        pg_dim[k] = await pg.evaluate("(()=>{const p=document.querySelector('.page'),c=p&&p.querySelector('canvas');return c?[getComputedStyle(c).filter,getComputedStyle(p).backgroundColor]:null})()")
        await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(350)
        cs[k] = await pg.evaluate("[getComputedStyle(document.documentElement).colorScheme,[...document.querySelectorAll('.scrim input[type=radio],.scrim select')].map(e=>getComputedStyle(e).colorScheme).filter((v,i,a)=>a.indexOf(v)===i)]")
        if errs: cs[k + ' errors'] = errs[:2]
        await ctx.close()
    ok('n701: the page declares its colour scheme per look, so the Publish sheet\'s radios and the Verify code pop-up are dark in dark (they were the browser\'s light controls)',
       cs.get('dark') == ['dark', ['dark']] and cs.get('light') == ['light', ['light']] and len(cs) == 2, cs)
    ok('n701: the search placeholder reads at 4.5 : 1 or more in both looks (the browser\'s grey was 3.9 : 1 in dark)',
       all(ph[k] and ph[k][0] >= 4.5 for k in ph), ph)
    # 2 · soften white in dark; full white in light and with Increase Contrast
    ctx, pg, errs = await forms700(br, dark=True, ic=True)
    await add700(pg); await until(pg, "!!document.querySelector('.page canvas')", 15000); await pg.wait_for_timeout(300)
    pg_dim['dark-ic'] = await pg.evaluate("(()=>{const p=document.querySelector('.page'),c=p.querySelector('canvas');return [getComputedStyle(c).filter,getComputedStyle(p).backgroundColor]})()")
    await ctx.close()
    ok('n701: in dark the PDF page is shown at 91 % so it doesn\'t glow; full white in light and with Increase Contrast',
       pg_dim.get('dark') == ['brightness(0.91)', 'rgb(232, 232, 232)'] and pg_dim.get('light') == ['none', 'rgb(255, 255, 255)'] and pg_dim.get('dark-ic') == ['none', 'rgb(255, 255, 255)'], pg_dim)
    # 3 · the slots' symbols have light variants; 4 · no other company's name
    sym = {}
    for dark, ic in ((True, False), (False, False), (False, True)):
        k = ('dark' if dark else 'light') + ('-ic' if ic else '')
        ctx, pg, errs = await forms700(br, dark=dark, ic=ic)
        sym[k] = await pg.evaluate(CR701, '.slot .blank svg')
        if k == 'light':
            words = await pg.evaluate("[document.body.innerText.includes('Final Gift'),[...document.querySelectorAll('.slot .btn')].map(b=>b.textContent.trim())]")
        await ctx.close()
    ok('n701: the slots\' symbols read at 3 : 1 or more in both looks and 4.5 with Increase Contrast in light (1.3-2.0 : 1 in light before)',
       len(sym['light']) == 3 and min(sym['light']) >= 3 and min(sym['dark']) >= 3 and min(sym['light-ic']) >= 4.5, sym)
    ok('n701: no other company\'s name on a control: the aftercare slot says "Upload a PDF…" like the others',
       words == [False, ['Upload a PDF…', 'Upload a PDF…', 'Upload a PDF…']], words)
    # 5 · Increase Contrast in light: the Publish checklist's green ticks
    ctx, pg, errs = await forms700(br, dark=False, ic=True)
    await add700(pg); await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(350)
    ticks = await pg.evaluate(CR701, '.scrim svg.ok-ic')
    ok('n701: with Increase Contrast in light the Publish checklist\'s ticks read at 4.5 : 1 or more (4.0 before)', ticks and min(ticks) >= 4.5, ticks)
    await ctx.close()
    # the look still follows the device while open, and a press is saved for the person
    ctx, pg, errs = await forms700(br, dark=True)
    a = await pg.evaluate("document.documentElement.getAttribute('data-theme')")
    await pg.emulate_media(color_scheme='light'); await pg.wait_for_timeout(600)
    b = await pg.evaluate("[document.documentElement.getAttribute('data-theme'),getComputedStyle(document.documentElement).colorScheme]")
    await pg.click('#darkBtn'); await pg.wait_for_timeout(500)
    c = await pg.evaluate("[document.documentElement.getAttribute('data-theme'),getComputedStyle(document.documentElement).colorScheme,!!(window.__fs['ts_prefs/dg1']||{}).theme]")
    ok('n701: with no choice saved Forms follows the device while open (Auto), the colour scheme with it; pressing the switch saves the person\'s look',
       a == 'dark' and b == ['light', 'light'] and c == ['dark', 'dark', True] and not errs, (a, b, c, errs[:2]))
    await ctx.close()
