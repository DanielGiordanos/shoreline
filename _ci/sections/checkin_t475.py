"""Client Check-In — the n475 build's own checks (Dec 2 2026): HIG Charts, Image views, Text views.
On the review step a long reason was a bold, right-aligned block that lost the owner's line breaks; the reason box stayed
106 px tall whatever was written, so a few sentences scrolled inside a four-line box."""
from core import *
from helpers import *

LONG = 'My dog ate something in the yard and has been vomiting since this morning.\nShe also seems tired and will not eat.'
ROW = """(label=>{const r=[...document.querySelectorAll('#review .review-row')].find(x=>x.querySelector('span').textContent===label);if(!r)return null;
const b=r.querySelector('b'),s=r.querySelector('span'),cs=getComputedStyle(b),rb=b.getBoundingClientRect(),rs=s.getBoundingClientRect(),rr=r.getBoundingClientRect();
return {long:r.classList.contains('ci-long'),align:cs.textAlign,weight:cs.fontWeight,ws:cs.whiteSpace,bl:Math.round(rb.left-rs.left),br:Math.round(rr.right-rb.right),lines:Math.round(rb.height/parseFloat(cs.lineHeight||20)),text:b.textContent}})"""
BOX = "(()=>{const t=document.getElementById('reason');return [t.offsetHeight,t.scrollHeight,t.clientHeight,getComputedStyle(t).overflowY,innerHeight]})()"


async def ci(br):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


@section(id='c475', title='n475 · Check-In · Charts, Image views, Text views: long answers on the review read at the leading edge with their line breaks; the reason box grows with what’s written',
         apps=['checkin'], topics=['text-views', 'typography', 'review'], engines=('chromium', 'webkit'))
async def s_c475(br):
    errs = []
    ctx, pg, e = await ci(br)
    await pg.evaluate("current=3;update()"); await pg.wait_for_timeout(250)
    b0 = await pg.evaluate(BOX)
    await pg.fill('#reason', 'Vomiting since this morning.\nWon’t eat.\nVery tired.\nDrank a lot of water.\nShaking a little.'); await pg.wait_for_timeout(250)
    b1 = await pg.evaluate(BOX)
    await pg.fill('#reason', (LONG + ' ') * 25); await pg.wait_for_timeout(250)
    b2 = await pg.evaluate(BOX)
    await pg.fill('#reason', ''); await pg.wait_for_timeout(250)
    b3 = await pg.evaluate(BOX)
    ok('Text views · the reason box grows with what’s written (five lines show without scrolling inside the box), stops at about half the screen and scrolls from there, and goes back to its size when cleared (it stayed 106 px)',
       b1[0] > b0[0] + 20 and b1[1] <= b1[2] + 2 and b2[0] <= b2[4] * 0.5 + 4 and b2[0] > b1[0] and b2[3] == 'auto' and abs(b3[0] - b0[0]) <= 2, [b0, b1, b2, b3])
    await pg.fill('#reason', LONG); await pg.evaluate("current=5;update()"); await pg.wait_for_timeout(300)
    rr = await pg.evaluate(ROW, 'Reason for visit'); cpr = await pg.evaluate(ROW, 'CPR preference')
    ok('Text views · on the review, the long reason sits under its label at the leading edge, in regular weight, with the owner’s line break kept; short answers stay on the right (it was a bold, right-aligned block)',
       rr and rr['long'] and rr['align'] in ('start', 'left') and int(rr['weight']) <= 500 and rr['ws'] == 'pre-wrap' and abs(rr['bl']) <= 2 and '\n' in rr['text']
       and cpr and not cpr['long'] and cpr['br'] <= 2, [rr, cpr])
    errs += e; await ctx.close()
    # Arabic: the leading edge is the right
    ctx, pg, e = await ci(br)
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="العربية"]'); await pg.wait_for_timeout(350)
    await pg.evaluate("current=3;update()"); await pg.fill('#reason', 'كلبي أكل شيئًا في الحديقة ويتقيأ منذ الصباح. وهي متعبة ولا تأكل ولا تشرب الماء جيدًا.'); await pg.evaluate("current=5;update()"); await pg.wait_for_timeout(300)
    ar = await pg.evaluate("""(()=>{const r=[...document.querySelectorAll('#review .review-row')].find(x=>x.classList.contains('ci-long'));if(!r)return null;const b=r.querySelector('b'),rr=r.getBoundingClientRect(),rb=b.getBoundingClientRect();return [document.documentElement.dir||getComputedStyle(r).direction,Math.round(rr.right-rb.right)]})()""")
    ok('Text views · in Arabic the long answer starts at the right, the leading edge there', ar and ar[1] <= 2, ar)
    errs += e; await ctx.close()
    ok('No page errors (n475)', not errs, errs)
