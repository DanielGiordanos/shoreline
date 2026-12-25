"""n613 · Grid against the HIG: Web views, Boxes, Collections (round 14 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
# contrast of an element's focus outline against what's behind it (the report's own background)
RING = """(sel)=>{ const e=document.querySelector(sel); e.focus({focusVisible:true}); const c=getComputedStyle(e);
  const rgb=s=>{const m=s.match(/[\\d.]+/g).map(Number); return [m[0],m[1],m[2],m.length>3?m[3]:1]};
  const back=x=>{ while(x){ const b=rgb(getComputedStyle(x).backgroundColor); if(b[3]>0) return b; x=x.parentElement;} return [255,255,255,1]; };
  const o=rgb(c.outlineColor), bg=back(e.parentElement), mix=o.slice(0,3).map((v,i)=>v*o[3]+bg[i]*(1-o[3]));
  const L=a=>{const f=v=>{v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}; return 0.2126*f(a[0])+0.7152*f(a[1])+0.0722*f(a[2])};
  const l1=L(mix), l2=L(bg); return {style:c.outlineStyle, width:parseFloat(c.outlineWidth), ratio:Math.round(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05))*100)/100}; }"""


@section(id='t613', title='n613 · Grid: Web views, Boxes, Collections (the focus ring on the trend cards and every control in Grid\'s shell is the solid accent, 8:1, in both looks; boxes don\'t nest; no web views)',
         apps=['grid'], topics=['collections', 'boxes', 'web-views', 'focus', 'hig'], engines=('chromium', 'webkit'))
async def s_t613(br):
    for dark in (False, True):
        look = 'dark' if dark else 'light'
        ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=dark, seed=False)
        await ctx.add_init_script(SEED600)
        await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 8000); await pg.wait_for_timeout(500)
        await pg.keyboard.press('Tab'); await pg.keyboard.press('Shift+Tab')   # keyboard focus, so :focus-visible applies
        rings = {s: await pg.evaluate(RING, s) for s in ('#rp .rp-tt', '#rp .rp-x', '#rp [data-act=print]', '#rp-recip [data-k=email]')}
        ok(f'n613 (HIG Collections, {look}): the focus ring on a trend card is easy to see: solid, 3 px, at least 3:1 against the report (it was 1.5:1 light, about 2:1 dark)',
           rings['#rp .rp-tt']['style'] == 'solid' and rings['#rp .rp-tt']['width'] >= 3 and rings['#rp .rp-tt']['ratio'] >= 3, rings['#rp .rp-tt'])
        ok(f'n613 ({look}): so is it on the report\'s Close, its buttons and its fields', all(r['ratio'] >= 3 for r in rings.values()), rings)
        if not dark:
            cards = await pg.evaluate("""(()=>{ const t=document.querySelector('#rp .rp-trends'), a=[...t.querySelectorAll('.rp-tt')].map(e=>e.getBoundingClientRect());
                return {cols:getComputedStyle(t).gridTemplateColumns.split(' ').length, w:Math.round(a[0].width), h:Math.round(a[0].height), gap:Math.round(a[1].left-a[0].right)}; })()""")
            ok('n613 (HIG Collections): the trend cards sit in a standard grid of large targets with room between (3 columns on a Mac)', cards['cols'] == 3 and cards['w'] >= 44 and cards['h'] >= 44 and cards['gap'] >= 8, cards)
            nest = await pg.evaluate("""(()=>{ const B=['.rp-status','.rp-svc','.rp-flag','.rp-acct','.rp-big']; const els=B.flatMap(s=>[...document.querySelectorAll('#rp '+s)]);
                return els.filter(e=>els.some(o=>o!==e && o.contains(e))).length; })()""")
            titles = await pg.evaluate("[...document.querySelectorAll('#rp .rp-b h3, #rp .rp-b h4')].map(h=>h.textContent.trim())")
            ok('n613 (HIG Boxes): the report\'s boxes don\'t nest, and their titles are short, in sentence case, with no full stop',
               nest == 0 and titles and all(t[0].isupper() and not t.endswith('.') and len(t) <= 40 for t in titles), (nest, titles))
            ok('n613 (HIG Web views): Grid embeds no web views', await pg.evaluate("document.querySelectorAll('iframe,embed,object,webview').length") == 0)
        ok(f'n613: no page errors ({look})', not errs, errs[:3])
        await ctx.close()
    # the sign-in card's field and eye
    ctx, pg, errs = await new_page(br, user='null', vp=(1440, 900), dark=False, seed=False)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await until(pg, "document.getElementById('gate').classList.contains('on')", 8000)
    await pg.keyboard.press('Tab')
    g = await pg.evaluate(RING, '#gate-email')
    ok('n613: the sign-in card\'s fields show the same clear ring', g['ratio'] >= 3, g)
    await ctx.close()
