"""n719 · Forms against the HIG: Ornaments, Pop-up buttons, Pull-down buttons (round 20 of Forms' own pass).
Forms on the fake Firebase with a synthetic one-page PDF drawn for the test: grey bars only, no text, no names."""
import tempfile
from core import *
from forms_t700 import forms700


def _pdf719():
    """a Letter page with a grey footer block in the bottom-right corner, where the verify code goes by default"""
    content = b'0.2 0.2 0.2 rg 72 700 300 14 re f 72 640 200 10 re f 72 600 220 10 re f 430 18 165 70 re f'
    objs = [b'<< /Type /Catalog /Pages 2 0 R >>', b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << >> >>',
            b'<< /Length %d >>\nstream\n' % len(content) + content + b'\nendstream']
    out = bytearray(b'%PDF-1.4\n'); offs = []
    for i, o in enumerate(objs):
        offs.append(len(out)); out += b'%d 0 obj\n' % (i + 1) + o + b'\nendobj\n'
    x = len(out)
    out += b'xref\n0 %d\n0000000000 65535 f \n' % (len(objs) + 1) + b''.join(b'%010d 00000 n \n' % o for o in offs)
    out += b'trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (len(objs) + 1, x)
    p = os.path.join(tempfile.gettempdir(), 'pvx-t719-corner-footer.pdf'); open(p, 'wb').write(bytes(out)); return p


@section(id='t719', title='n719 · Forms: Ornaments, Pop-up buttons, Pull-down buttons (the verify code\'s menu names the corners that cover printing; 16 px pop-ups on touch)',
         apps=['forms'], topics=['controls', 'touch'], engines=('chromium', 'webkit'))
async def s_t719(br):
    allerrs = []
    fx = _pdf719()
    ctx, pg, errs = await forms700(br, dark=True)
    async with pg.expect_file_chooser() as fc:
        await pg.evaluate("document.querySelector('main [data-act=\"upload\"]').click()")
    await (await fc.value).set_files(fx)
    await until(pg, "!!document.querySelector('.paper .page canvas')", 15000); await pg.wait_for_timeout(900)
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(400)
    await until(pg, "/covers printing/.test(document.querySelector('#vcorner').textContent)", 6000)
    opts = await pg.evaluate("[...document.querySelectorAll('#vcorner option')].map(o=>[o.value,o.text,o.selected])")
    allerrs += errs; await ctx.close()
    br_ = [o for o in opts if o[0] == 'br']; others = [o for o in opts if o[0] in ('bl', 'tr', 'tl', 'off')]
    ok('n719: the verify code\'s menu says which corner would cover the form\'s printing ("Bottom right · covers printing"), so it can be avoided before choosing it',
       br_ and br_[0][1] == 'Bottom right · covers printing' and all('covers' not in o[1] for o in others), opts)
    ok('n719: the corner Pravix picks by default is one that covers nothing', any(o[2] and 'covers' not in o[1] for o in opts), opts)
    # on touch, the pop-ups' text is 16 px so iPhone Safari doesn't zoom in
    ctx, pg, errs = await forms700(br, vp=(390, 844), dark=False, touch=True)
    async with pg.expect_file_chooser() as fc:
        await pg.evaluate("document.querySelector('main [data-act=\"upload\"]').click()")
    await (await fc.value).set_files(fx)
    await until(pg, "!!document.querySelector('.paper .page canvas')", 15000); await pg.wait_for_timeout(600)
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(400)
    fz = await pg.evaluate("getComputedStyle(document.querySelector('#vcorner')).fontSize")
    rule = await pg.evaluate("""[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}}).filter(r=>r.media&&/coarse/.test(r.media.mediaText)).some(r=>/\\.fld select/.test(r.cssText)&&/font-size: 1rem/.test(r.cssText))""")
    allerrs += errs; await ctx.close()
    ok('n719: on an iPhone the pop-ups (where the verify code goes, the aftercare choice) are 16 px, so Safari doesn\'t zoom the page when one opens (14 px before)', fz == '16px' and rule, (fz, rule))
    ok('n719: no page errors', not allerrs, allerrs[:3])
