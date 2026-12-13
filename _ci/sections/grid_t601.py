"""n601 · Grid against the HIG: Branding, Color, Dark Mode (round 2 of Grid's own pass)."""
import json
from core import *
from helpers import *
from grid_t600 import U600, SEED600, g600

READY = "(document.getElementById('grid-live')||{}).textContent==='Grid is open.'"
# every text in the report or visits panel: its contrast against what is painted behind it (fills composited)
ALLCR = """()=>{ function rgb(s){const m=s.match(/[\\d.]+/g)||[0,0,0,0];return m.map(Number);}
  function lum(c){const a=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2];}
  function bgOf(el){const L=[];for(let e=el;e;e=e.parentElement){const c=rgb(getComputedStyle(e).backgroundColor);if(c.length<4)c[3]=1;if(c[3]>0){L.push(c);if(c[3]>=1)break;}}
    let b=L.length&&L[L.length-1][3]>=1?L.pop().slice(0,3):rgb(getComputedStyle(document.body).backgroundColor).slice(0,3);
    for(const l of L.reverse()) b=b.map((v,i)=>v*(1-l[3])+l[i]*l[3]); return b;}
  const out=[], w=document.createTreeWalker(document.getElementById('rp'),NodeFilter.SHOW_TEXT); let n;
  while(n=w.nextNode()){ const t=n.textContent.trim(); if(!t) continue; const el=n.parentElement; if(!el.getClientRects().length) continue;
    const cs=getComputedStyle(el), bg=bgOf(el); let fg=rgb(cs.color); if(fg.length>3&&fg[3]<1) fg=fg.slice(0,3).map((v,i)=>v*fg[3]+bg[i]*(1-fg[3]));
    const x=lum(fg),y=lum(bg); out.push([t.slice(0,24), parseFloat(cs.fontSize), Math.round((Math.max(x,y)+.05)/(Math.min(x,y)+.05)*100)/100]); }
  return out; }"""
PH = """()=>{ function rgb(s){return (s.match(/[\\d.]+/g)||[]).map(Number);}
  function lum(c){const a=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2];}
  const i=document.querySelector('#rp input[placeholder]'); const f=rgb(getComputedStyle(i,'::placeholder').color), b=rgb(getComputedStyle(i).backgroundColor);
  const a=f.length>3?f[3]:1, fg=f.slice(0,3).map((v,k)=>v*a+b[k]*(1-a)); const x=lum(fg),y=lum(b); return Math.round((Math.max(x,y)+.05)/(Math.min(x,y)+.05)*100)/100; }"""


async def g601(br, dark=True, contrast=None):
    ctx, pg, errs = await g600(br, dark=dark)
    if contrast: await pg.emulate_media(contrast=contrast)
    return ctx, pg, errs


@section(id='t601', title='n601 · Grid: Branding, Color, Dark Mode (Grid\'s switch is the person\'s choice, colour scheme and placeholders, Increase Contrast at 7 : 1, no "Excel")',
         apps=['grid'], topics=['color', 'dark-mode', 'branding', 'hig'], engines=('chromium', 'webkit'))
async def s_t601(br):
    # ── Dark Mode: Grid's own switch is remembered for the person, and switching back to the device's look forgets it ──
    ctx, pg, errs = await g601(br, dark=True)
    st = "(()=>({t:document.documentElement.dataset.theme, c:localStorage.getItem('pvx:theme:u-d'), fs:((window.__fs||{})['ts_prefs/u-d']||{}).theme||null}))()"
    a = await pg.evaluate(st)
    await pg.mouse.click(1396, 26); await until(pg, "document.documentElement.dataset.theme==='light'", 4000); await pg.wait_for_timeout(600)
    b = await pg.evaluate(st)
    ok('n601: pressing Grid\'s day/night switch is saved as the person\'s look (this browser and their account), as in every other app', a['t'] == 'dark' and b == {'t': 'light', 'c': 'light', 'fs': 'light'}, (a, b))
    # the test database lives in the page; carry the account's saved look across the reload, as Firestore keeps it
    saved = await pg.evaluate("JSON.stringify((window.__fs||{})['ts_prefs/u-d']||null)")
    await ctx.add_init_script("(function(){var d=%s; if(d) window.__fs['ts_prefs/u-d']=d;})();" % saved)
    await pg.reload(); await until(pg, READY, 90000); await pg.wait_for_timeout(800)
    c = await pg.evaluate("document.documentElement.dataset.theme")
    ok('n601: after a reload Grid opens in the look the person chose (it went back to the device\'s)', c == 'light', c)
    await pg.mouse.click(1396, 26); await until(pg, "document.documentElement.dataset.theme==='dark'", 4000); await pg.wait_for_timeout(600)
    d = await pg.evaluate(st)
    await pg.emulate_media(color_scheme='light'); await pg.wait_for_timeout(1500)
    e = await pg.evaluate("document.documentElement.dataset.theme")
    ok('n601: switching back to the device\'s look means "follow my device": the choice is cleared and Auto switches Grid again', d['c'] is None and e == 'light', (d, e))
    ok('n601: no page errors (switch)', not errs, errs[:2])
    await ctx.close()

    # ── colour scheme, placeholders, the accent's meaning, no other company's trademark ──
    for dark in (True, False):
        ctx, pg, errs = await g601(br, dark=dark)
        await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, "!!document.querySelector('#rp [data-act=xlsx]')", 4000); await pg.wait_for_timeout(300)
        cs = await pg.evaluate("getComputedStyle(document.documentElement).colorScheme")
        ph = await pg.evaluate(PH)
        look = 'dark' if dark else 'light'
        ok(f'n601 ({look}): the page declares its colour scheme ({look}) and placeholders read at 4.5 : 1 or more (the browser’s grey was 4.0 in Chromium’s dark, 2.35 in Safari’s light)', cs == look and ph >= 4.5, (cs, ph))
        x = await pg.evaluate("[document.querySelector('#rp [data-act=xlsx]').textContent, /Excel/.test(document.getElementById('rp').innerText), getComputedStyle(document.querySelector('#rp .rp-k.acc')).color===getComputedStyle(document.querySelector('#rp .rp-stat b.focus')).color]")
        ok(f'n601 ({look}): the download says "Download .xlsx" (no "Excel" anywhere in the report), and "Your service first" isn\'t in the accent', x == ['Download .xlsx', False, False], x)
        await ctx.close()

    # ── Increase Contrast: every text in the report and the visits list at 7 : 1 (4.5 for 18 pt and up) ──
    for dark in (True, False):
        ctx, pg, errs = await g601(br, dark=dark, contrast='more')
        look = 'dark' if dark else 'light'
        await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, "!!document.querySelector('#rp .rp-seg')", 4000); await pg.wait_for_timeout(300)
        r = await pg.evaluate(ALLCR)
        await pg.evaluate("location.hash='#visits/2026-10-12/door-to-doctor'"); await until(pg, "!!document.querySelector('#rp .rp-rec')", 4000); await pg.wait_for_timeout(300)
        r += await pg.evaluate(ALLCR)
        low = [t for t in r if t[2] < (4.5 if t[1] >= 18 else 7)]
        ok(f'n601 ({look}, Increase Contrast): every text in the weekly report and its visits reads at 7 : 1 (it went down to 4.6 in light, 4.9 in dark)', len(r) > 40 and not low, (len(r), low[:6]))
        ok(f'n601 ({look}): no page errors', not errs, errs[:2])
        await ctx.close()
