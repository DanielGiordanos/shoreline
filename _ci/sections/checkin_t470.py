"""Client Check-In — the n470 build's own checks (Dec 1 2026): HIG Launching, Live-viewing apps, Loading.
The page was 1.8 MB, 1.35 MB of it five pictures drawn far larger than shown (the language flags at up to 1429 px wide for
36 px, the VCA logo at 1184 px for 70 px), all ahead of the first thing on screen; the Firebase scripts held up the first
screen too. At 4 Mbit/s the first paint came at 2.9 s."""
import os
from core import *
from helpers import *

PICS = """(async()=>{const out={};const v=document.querySelector('img.vca'),r=v.getBoundingClientRect();
out.vca=[v.naturalWidth,v.naturalHeight,Math.round(r.width),Math.round(r.height)];
for(const c of ['us','fr','co','jp','kr']){const e=document.querySelector('.flag-'+c);const bg=getComputedStyle(e).backgroundImage;const m=bg.match(/url\\("?(data:[^")]+)"?\\)/);
 if(!m){out[c]=null;continue}const im=new Image();im.src=m[1];await im.decode().catch(()=>{});const rr=e.getBoundingClientRect();out[c]=[im.naturalWidth,im.naturalHeight,Math.round(rr.width)];}
return out})()"""


async def ci(br, vp=(820, 1180)):
    ctx, pg, errs = await new_page(br, vp=vp, touch=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1200)
    return ctx, pg, errs


@section(id='c470', title='n470 · Check-In · Launching, Live-viewing apps, Loading: the page is a quarter of its size, its pictures drawn near the size they’re shown, the first screen no longer waits for 1.1 MB or for Firebase; sending still works; any orientation',
         apps=['checkin'], topics=['launching', 'loading', 'performance'], engines=('chromium', 'webkit'))
async def s_c470(br):
    errs = []
    sizes = {}
    for f in ('checkin/index.html', 'flow-client-checkin.html'):
        b = open(os.path.join(BUILD, f), 'rb').read()
        sizes[f] = [len(b), b.find(b'<body')]
    ok('Launching / Loading · the page is under 700 KB (it was 1.8 MB) and the first screen starts within its first 200 KB (it started after 1.1 MB), in both copies',
       all(v[0] < 700_000 and 0 < v[1] < 200_000 for v in sizes.values()), sizes)
    ctx, pg, e = await ci(br)
    pics = await pg.evaluate(PICS)
    vca = pics['vca']; flags = {k: v for k, v in pics.items() if k != 'vca'}
    ok('Loading · every picture is drawn at no more than 4× the size it’s shown (the logo was 1184 px for 70, a flag 1429 px for 36), and still shows with its own proportions',
       vca[0] <= 4 * vca[2] and vca[0] >= 2 * vca[2] and abs(vca[0] / vca[1] - 1184 / 944) < 0.02
       and all(v and 2 * v[2] <= v[0] <= 4 * v[2] for v in flags.values()), pics)
    fb = await pg.evaluate("[...document.querySelectorAll('script[src]')].filter(s=>/gstatic|firebase/.test(s.src)).map(s=>s.defer||s.async)")
    db = await pg.evaluate("!!window.__ciDB")
    await pg.evaluate("current=5;update()"); await pg.wait_for_timeout(150)
    await pg.evaluate("submit()")
    sent = await pg.evaluate("window.__ciSubmitPromise.then(()=>'sent',()=>'failed')")
    await pg.wait_for_timeout(300)
    h2 = await pg.evaluate("document.querySelector('#complete h2').textContent")
    ok('Loading · the Firebase scripts load in the background (they held up the first screen), the connection is still made once the page is read, and a check-in still reaches the hospital',
       len(fb) >= 2 and all(fb) and db and sent == 'sent' and h2 == 'Check-in submitted', [fb, db, sent, h2])
    errs += e; await ctx.close()
    land = {}
    for vp in ((1180, 820), (844, 390)):
        ctx, pg, e = await ci(br, vp)
        land[vp] = await pg.evaluate("[document.documentElement.scrollWidth,innerWidth,!!document.getElementById('next').getClientRects().length,(document.querySelector('.card-title,.section-title,h1')||{}).textContent]")
        errs += e; await ctx.close()
    ok('Launching · opens straight on step 1 in whichever way the iPad or phone is held: landscape iPad and a phone sideways, nothing wider than the screen, Continue there',
       all(v[0] <= v[1] and v[2] for v in land.values()), land)
    ok('No page errors (n470)', not errs, errs)
