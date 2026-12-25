"""n610 · Grid against the HIG: Playing haptics, Printing, Ratings and reviews (round 11 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600
import re

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
NOTE = 'Grid can’t print a workbook from the browser yet. Choose Export as PDF… in the workbook’s menu (its name, top left), then print the PDF.'
KEY = """(k)=>{ const t=document.activeElement||document.body, e=new KeyboardEvent('keydown',Object.assign({bubbles:true,cancelable:true},k)); t.dispatchEvent(e); return e.defaultPrevented; }"""
SHOWN = """(sel)=>{ const e=document.querySelector(sel); return !!e && getComputedStyle(e).display!=='none'; }"""
PAPER = """(()=>{ const p=document.getElementById('rp'), cs=getComputedStyle(p), b=p.querySelector('.rp-b'), show=s=>{const e=p.querySelector(s); return !!e && getComputedStyle(e).display!=='none'};
  return {pos:cs.position, bg:cs.backgroundColor, ink:cs.color, scheme:getComputedStyle(document.documentElement).colorScheme, over:getComputedStyle(b).overflowY,
    full: b.scrollHeight<=b.clientHeight+1,
    gone:['.rp-x','.rp-acts','.rp-seg','#rp-forms','.rp-acct','.rp-weeks'].filter(show),
    kept:['h2','.rp-svc','.rp-trends','.rp-flag'].filter(show),
    flag:getComputedStyle(p.querySelector('.rp-flag b')).color,
    page:['main.stage','#rp-pill','#rp-scrim','#rp-toast'].filter(s=>{const e=document.querySelector(s); return e && getComputedStyle(e).display!=='none'})}; })()"""


async def page(br, hash='', dark=False, engine=False):
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=dark, seed=False)
    await ctx.add_init_script(SEED600)
    await ctx.add_init_script("window.__printed=0; window.print=function(){ window.__printed++; };")
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + hash)
    if engine: await until(pg, "(document.getElementById('grid-live')||{}).textContent==='Grid is open.'", 90000)
    await until(pg, "!!document.getElementById('rp-pill') && !document.getElementById('rp-pill').hidden", 8000)
    if hash: await until(pg, OPEN, 6000)
    await pg.wait_for_timeout(400)
    return ctx, pg, errs


@section(id='t610', title='n610 · Grid: Playing haptics, Printing, Ratings and reviews (the report prints as a paper copy, light and full length, and has a Print button; ⌘P on the sheet says how to print instead of a blank page; no haptics or rating prompts)',
         apps=['grid'], topics=['printing', 'haptics', 'ratings', 'hig'], engines=('chromium', 'webkit'))
async def s_t610(br):
    # ── Printing: the report is a paper copy, in either look ──
    for dark in (False, True):
        ctx, pg, errs = await page(br, '#report/2026-10-12', dark=dark)
        await pg.emulate_media(media='print'); await pg.wait_for_timeout(200)
        r = await pg.evaluate(PAPER)
        look = 'dark' if dark else 'light'
        ok(f'n610 (HIG Printing, {look}): a printed report is the report alone, in the page and full length (it printed one screen of the floating panel over the sheet)',
           r['pos'] == 'static' and r['over'] == 'visible' and r['full'] and r['page'] == [], r)
        ok(f'n610 ({look}): on paper it is light, whatever the look on screen (white, dark ink, the orange figure stays orange)',
           r['bg'] in ('rgb(255, 255, 255)', 'rgba(0, 0, 0, 0)') and r['ink'] == 'rgb(27, 32, 51)' and r['scheme'] == 'light' and r['flag'] == 'rgb(178, 80, 0)', r)
        ok(f'n610 ({look}): the buttons, service switcher, forms, earlier weeks and account line stay off paper; the figures, trends and notes print',
           r['gone'] == [] and r['kept'] == ['h2', '.rp-svc', '.rp-trends', '.rp-flag'], r)
        await pg.emulate_media(media='screen')
        if not dark:
            b = await pg.evaluate("(()=>{ const b=document.querySelector('#rp .rp-acts [data-act=print]'); return b ? [b.textContent, b.title] : null })()")
            await pg.click('#rp .rp-acts [data-act=print]'); await pg.wait_for_timeout(200)
            ok('n610 (HIG Printing): the report has a Print button beside the downloads, and it prints', b[0] in ('Print', 'Print…') and b[1] == 'Print a paper copy of this report' and await pg.evaluate("window.__printed") == 1, b)
            k = await pg.evaluate(KEY, {'key': 'p', 'code': 'KeyP', 'metaKey': True})
            ok('n610: with the report open, ⌘P is left to the browser (it prints the report)', k is False, k)
        ok(f'n610: no page errors (report, {look})', not errs, errs[:3])
        await ctx.close()

    # ── Printing: a list prints too ──
    ctx, pg, errs = await page(br, '#visits/2026-10-12/door-to-doctor')
    await pg.emulate_media(media='print'); await pg.wait_for_timeout(200)
    v = await pg.evaluate("""(()=>{ const p=document.getElementById('rp'); return [getComputedStyle(p).position, !!p.querySelector('.rp-rec') && getComputedStyle(p.querySelector('.rp-rec')).display!=='none',
        [...p.querySelectorAll('.rp-back,.rp-x,a.go')].filter(e=>getComputedStyle(e).display!=='none').length]; })()""")
    ok('n610: a list of visits prints as a page too, without its buttons', v == ['static', True, 0], v)
    await ctx.close()

    # ── Printing: ⌘P on the sheet ──
    ctx, pg, errs = await page(br, '')
    keys = [await pg.evaluate(KEY, k) for k in ({'key': 'p', 'code': 'KeyP', 'metaKey': True}, {'key': 'p', 'code': 'KeyP', 'ctrlKey': True})]
    t = await pg.evaluate("(()=>{const t=document.getElementById('rp-toast'); return [!t.hidden, t.querySelector('span').textContent]})()")
    ok('n610 (HIG Printing): on the sheet, ⌘P and Ctrl+P don\'t print a blank page; Grid says how to print a workbook (Export as PDF…)', keys == [True, True] and t == [True, NOTE], (keys, t))
    await pg.emulate_media(media='print'); await pg.wait_for_timeout(200)
    n = await pg.evaluate("[getComputedStyle(document.getElementById('rp-printnote')).display, document.getElementById('rp-printnote').textContent, ['main.stage','#rp-pill'].filter(s=>getComputedStyle(document.querySelector(s)).display!=='none')]")
    ok('n610: printing the sheet from the browser\'s menu prints that sentence, not a blank page with the Weekly report button on it', n == ['block', NOTE, []], n)
    await pg.emulate_media(media='screen')
    n2 = await pg.evaluate(SHOWN, '#rp-printnote')
    ok('n610: on screen the sentence never shows', n2 is False, n2)
    ok('n610: no page errors (sheet)', not errs, errs[:3])
    await ctx.close()

    # ── Playing haptics, Ratings and reviews ──
    src = ''.join(open(os.path.join(BUILD, 'grid', f), encoding='utf-8').read() for f in ('index.html', 'reports.js', 'gridcraft_web.js'))
    ok('n610 (HIG Playing haptics, Ratings and reviews): no vibration and no rating or review prompts', not re.search(r'navigator\.vibrate|requestReview|rate (this|Grid)|leave a review', src, re.I))
