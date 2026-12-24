"""n723 · Forms against the HIG: Page controls, Panels, Popovers (round 24 of Forms' own pass).
Forms on the fake Firebase with a synthetic four-page PDF drawn for the test (grey bars, no text) and the t700 consent PDF."""
import tempfile
from core import *
from forms_t700 import forms700, add700

PICK = "(n=>{[...document.querySelectorAll('.bitem')].find(e=>new RegExp(n).test(e.textContent)).click()})"
NEXT = "document.querySelector('[data-pg=\"1\"]').click()"
ST = """(()=>{const v=document.querySelector('#pgno,.pgno'),off=b=>b.disabled||b.getAttribute('aria-disabled')==='true',q=d=>document.querySelector('[data-pg="'+d+'"]');
  let c=0;for(const s of ['#pvxTopnav','.map-bar']){const e=document.querySelector(s);if(/sticky|fixed/.test(getComputedStyle(e).position))c=Math.max(c,e.getBoundingClientRect().bottom)}
  const n=parseInt(v.textContent),p=document.querySelectorAll('.page')[n-1].getBoundingClientRect(),l=document.querySelector('.pgpill');
  const r=l&&!l.hidden?l.getBoundingClientRect():null;
  return {n,top:Math.round(p.top-c),off:[off(q(-1)),off(q(1))],tip:q(1).title,pill:r?[Math.round((r.left+r.right)/2),Math.round(innerHeight-r.bottom),Math.round(l.querySelector('button').getBoundingClientRect().height)]:null}})()"""


def _pdf723(n=4):
    objs = [b'<< /Type /Catalog /Pages 2 0 R >>', b'<< /Type /Pages /Kids [' + b' '.join(b'%d 0 R' % (3 + 2 * i) for i in range(n)) + b'] /Count %d >>' % n]
    for i in range(n):
        c = b'0.2 0.2 0.2 rg 72 700 %d 14 re f 72 640 200 10 re f' % (100 + 80 * i)
        objs += [b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents %d 0 R /Resources << >> >>' % (4 + 2 * i),
                 b'<< /Length %d >>\nstream\n' % len(c) + c + b'\nendstream']
    out = bytearray(b'%PDF-1.4\n'); offs = []
    for i, o in enumerate(objs):
        offs.append(len(out)); out += b'%d 0 obj\n' % (i + 1) + o + b'\nendobj\n'
    x = len(out)
    out += b'xref\n0 %d\n0000000000 65535 f \n' % (len(objs) + 1) + b''.join(b'%010d 00000 n \n' % o for o in offs)
    out += b'trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (len(objs) + 1, x)
    p = os.path.join(tempfile.gettempdir(), 'pvx-t723-four-pages-%d.pdf' % os.getpid()); open(p, 'wb').write(bytes(out)); return p


async def _still(pg):
    """wait until the page has stopped scrolling"""
    last = None; same = 0
    for _ in range(40):
        y = await pg.evaluate("scrollY"); same = same + 1 if y == last else 0; last = y
        if same >= 4: break
        await pg.wait_for_timeout(100)
    await pg.wait_for_timeout(250)


async def _open4(pg):
    async with pg.expect_file_chooser() as fc:
        await pg.evaluate("document.querySelector('main [data-act=\"upload\"]').click()")
    await (await fc.value).set_files(_pdf723())
    await until(pg, "document.querySelectorAll('.paper .page canvas').length>=4", 20000); await pg.wait_for_timeout(1200)


@section(id='t723', title='n723 · Forms: Page controls, Panels, Popovers (Next lands below the bars and never loses a press, the ends say so, a pager at the bottom of an iPhone, a click on the empty page puts the box down)',
         apps=['forms'], topics=['navigation', 'layout', 'touch'], engines=('chromium', 'webkit'))
async def s_t723(br):
    allerrs = []
    res = {}
    for nm, vp in (('mac', (1440, 900)), ('ipad', (820, 1180))):
        ctx, pg, errs = await forms700(br, vp=vp, dark=nm == 'mac', touch=nm != 'mac')
        await _open4(pg); a = await pg.evaluate(ST)
        await pg.evaluate(NEXT); await _still(pg); b = await pg.evaluate(ST)
        await pg.evaluate(NEXT); await pg.wait_for_timeout(120); await pg.evaluate(NEXT); await _still(pg); c = await pg.evaluate(ST)
        await pg.evaluate(NEXT); await _still(pg); d = await pg.evaluate(ST)
        res[nm] = (a, b, c, d); allerrs += errs; await ctx.close()
    ok('n723: Next page lands with the page\'s top below the pinned bars (139 to 263 px of it was hidden under them)', all(0 <= r[1]['top'] <= 60 and r[1]['n'] == 2 for r in res.values()), {k: v[1] for k, v in res.items()})
    ok('n723: two quick presses of Next go two pages', all(r[2]['n'] == 4 for r in res.values()), {k: v[2] for k, v in res.items()})
    ok('n723: Previous is unavailable on the first page and Next on the last, and each says what it does on hover',
       all(r[0]['off'] == [True, False] and r[1]['off'] == [False, False] and r[3]['off'] == [False, True] and r[3]['n'] == 4 and r[0]['tip'] == 'Go to the next page' for r in res.values()), res)

    ctx, pg, errs = await forms700(br, vp=(390, 844), dark=True, touch=True)
    await _open4(pg); p0 = await pg.evaluate(ST)
    await pg.evaluate(NEXT); await _still(pg); p1 = await pg.evaluate(ST)
    has = await pg.evaluate("(()=>{const b=document.querySelector('.pgpill [data-pg=\"1\"]');if(b)b.click();return !!b})()"); await _still(pg); p2 = await pg.evaluate(ST)
    await pg.evaluate("scrollTo({top:0,behavior:'auto'})"); await _still(pg); p3 = await pg.evaluate(ST)
    allerrs += errs; await ctx.close()
    ok('n723: on an iPhone, once the toolbar has scrolled away, the pager sits centred at the bottom at 44 pt and works from there; back at the top it steps aside',
       has and p0['pill'] is None and p1['pill'] and abs(p1['pill'][0] - 195) <= 2 and 10 <= p1['pill'][1] <= 40 and p1['pill'][2] >= 44 and p2['n'] == 3 and p3['pill'] is None, (p0, p1, p2, p3))

    r2 = {}
    for nm, vp in (('mac', (1440, 900)), ('iphone', (390, 844))):
        ctx, pg, errs = await forms700(br, vp=vp, dark=True, touch=nm != 'mac')
        await add700(pg); await pg.wait_for_timeout(700)
        l0 = await pg.evaluate("document.querySelector('.insp').getAttribute('aria-label')")
        await pg.evaluate(PICK + "('Pet · name')"); await pg.wait_for_timeout(1000)
        l1 = await pg.evaluate("document.querySelector('.insp').getAttribute('aria-label')")
        await pg.evaluate("document.querySelector('.page').scrollIntoView({block:'center',behavior:'auto'})"); await pg.wait_for_timeout(300)
        xy = await pg.evaluate("(()=>{const p=document.querySelector('.page').getBoundingClientRect();return [p.left+12,p.top+p.height*0.6]})()")
        n0 = await pg.evaluate("document.querySelectorAll('.box').length")
        await pg.mouse.click(*xy); await pg.wait_for_timeout(500)
        r2[nm] = (l0, l1, await pg.evaluate("[document.querySelectorAll('.bitem.on').length,document.querySelectorAll('.box').length,document.querySelector('.insp').getAttribute('aria-label'),!!document.querySelector('.insp .facts')]"), n0)
        allerrs += errs; await ctx.close()
    ok('n723: a click or tap on the empty page puts the box down and brings back This form (only Escape did, so a touchscreen had no way), without drawing anything',
       all(v[2][0] == 0 and v[2][1] == v[3] and v[2][3] for v in r2.values()), r2)
    ok('n723: the side panel is titled by what it shows: Selected box or This form', all(v[0] == 'This form' and v[1] == 'Selected box' and v[2][2] == 'This form' for v in r2.values()), r2)
    ok('n723: no page errors', not allerrs, allerrs[:3])
