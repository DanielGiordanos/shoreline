"""SGVP — the n542 build's own checks (Dec 11 2026): HIG Icons, Layout, Materials.
Typed characters stood in for symbols (the plan's ‹ › and the current block's ●). On an iPhone the Overview's figures broke inside
a number ("9 · / 10"), and Assets squeezed its tiles into 48-62 pt columns, cutting "Dayforce", "SharePoint", "Calendar". With
larger text (200 %) page titles broke inside words ("Veterinari / an", "Asse / ts") or ran out of their card (Mentors)."""
from core import *
from helpers import *

INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'

# words of the titles that break across lines, and titles wider than their card
BROKEN = r"""(sel)=>{const out=[];document.querySelectorAll(sel).forEach(t=>{if(!t.getBoundingClientRect().width)return;
  const w=document.createTreeWalker(t,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const re=/\S+/g;let m;while(m=re.exec(n.textContent)){
    const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);const tops=new Set([...r.getClientRects()].filter(q=>q.width>0).map(q=>Math.round(q.top)));
    if(tops.size>1)out.push(['broken',m[0]])}}
  let c=t.parentElement;while(c&&getComputedStyle(c).overflow==='visible'&&c!==document.body)c=c.parentElement;
  const tr=t.getBoundingClientRect(),cr=(c||document.body).getBoundingClientRect();const words=[...t.querySelectorAll('*')].concat([t]);
  const right=Math.max(...words.map(e=>{const rr=document.createRange();rr.selectNodeContents(e);return Math.max(0,...[...rr.getClientRects()].map(q=>q.right))}));
  if(right>cr.right+1||right>innerWidth)out.push(['overflows',t.textContent.trim().slice(0,24),Math.round(right),Math.round(Math.min(cr.right,innerWidth))])});return out}"""


async def page(br, path, vp=(1440, 900), big=False, touch=False):
    ctx, pg, errs = await new_page(br, user=INTERN, vp=vp, touch=touch)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2500)
    if big:
        await pg.evaluate("document.documentElement.style.fontSize='200%'"); await pg.wait_for_timeout(700)
    return ctx, pg, errs


@section(id='s542', title='n542 · SGVP · Icons, Layout, Materials: symbols instead of typed ‹ › ●; on an iPhone the Overview’s figures stay whole and Assets’ tiles fit their names; with larger text titles keep words whole',
         apps=['sgvp'], topics=['icons', 'layout'], engines=('chromium', 'webkit'))
async def s_s542(br):
    errs = []
    # 1. symbols, not typed characters
    for path in ('sgvp/', 'sgvp/interns/kristi-wenger/curriculum/'):
        ctx, pg, e = await page(br, path)
        r = await pg.evaluate("""(()=>{const typed=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
          while(n=w.nextNode()){const s=n.textContent.trim();if(/^[‹›●]$/.test(s)&&!n.parentElement.closest('script,style'))typed.push(s)}
          const pn=[...document.querySelectorAll('.pvx-pn')].map(b=>(b.getAttribute('aria-label')||'')+':'+!!b.querySelector('svg[aria-hidden=true]'));
          const dots=[...document.querySelectorAll('.status-chip.current')].filter(c=>c.querySelector('svg[aria-hidden=true] circle')).length;
          return {typed:typed.slice(0,6),pn,dots}})()""")
        ok(f'Icons · {path}: the plan’s scroll buttons are chevron symbols (still named Earlier / Later blocks) and the current block’s dot is a symbol, not a typed ‹ › ●',
           not r['typed'] and r['pn'] == ['Earlier blocks:true', 'Later blocks:true'] and r['dots'] >= 3, r)
        errs += e; await ctx.close()
    # 2. iPhone: the Overview's figures stay whole
    ctx, pg, e = await page(br, 'sgvp/', (390, 844), touch=True)
    r = await pg.evaluate("[...document.querySelectorAll('.hero-stat-num')].map(n=>{const rr=document.createRange();rr.selectNodeContents(n);return [n.textContent.trim(),new Set([...rr.getClientRects()].map(q=>Math.round(q.top))).size]})")
    ok('Layout · iPhone: the Overview’s figures stay whole on one line (“9 · 10” and “11 · 30” broke inside the number)', len(r) >= 4 and all(x[1] == 1 for x in r), r)
    errs += e; await ctx.close()
    # 3. Assets: tiles fit their names on an iPhone (and at 200 %); a wide window keeps 4 and 5 columns
    for vp, big, what in (((390, 844), False, 'iPhone'), ((390, 844), True, 'iPhone with larger text'), ((1440, 900), True, 'Mac with larger text')):
        ctx, pg, e = await page(br, 'sgvp/assets/', vp, big, touch=vp[0] < 500)
        r = await pg.evaluate("""[...document.querySelectorAll('.featured-grid .app-card,.resource-grid .app-card')].filter(c=>c.getBoundingClientRect().width).map(c=>{const n=c.querySelector('.app-name');
          const rr=document.createRange();rr.selectNodeContents(n);const cr=c.getBoundingClientRect();const outside=[...rr.getClientRects()].some(q=>q.left<cr.left-1||q.right>cr.right+1);
          return [n.textContent.trim(),Math.round(cr.width),outside]}).filter(x=>x[2])""")
        ok(f'Layout · Assets on {what}: every tile’s name fits inside its tile (“Dayforce”, “SharePoint”, “Calendar” were cut, tiles 48 pt wide)', not r, r[:6])
        errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/assets/')
    cols = await pg.evaluate("[...document.querySelectorAll('.featured-grid,.resource-grid')].map(g=>getComputedStyle(g).gridTemplateColumns.split(' ').length)")
    ok('Layout · Assets on a Mac keeps its 4 featured and 5 resource columns', cols[:2] == [4, 5], cols)
    errs += e; await ctx.close()
    # 4. larger text (200 %): titles keep words whole and stay inside their card
    for path, sel in (('sgvp/', '.hero-title'), ('sgvp/mentors/', '.hero-h1'), ('sgvp/assets/', '.hero-h1'), ('sgvp/shadow-schedule/', '.page-title'),
                      ('sgvp/interns/kristi-wenger/', '.hero-name'), ('sgvp/interns/kristi-wenger/curriculum/', '.hero-title')):
        ctx, pg, e = await page(br, path, (390, 844), True, touch=True)
        r = await pg.evaluate(BROKEN, sel)
        ok(f'Layout · iPhone with larger text: {path}’s title keeps its words whole and inside its card (“Veterinari / an”, “Asse / ts”; Mentors’ ran out of its card)', not r, r[:4])
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:4])
