"""n710 · Forms against the HIG: Playing haptics, Printing, Ratings and reviews (round 11 of Forms' own pass).
Forms on the fake Firebase, with the synthetic test PDF from forms_t700 (fictional names only)."""
import os, tempfile
from core import *
from forms_t700 import forms700, add700
from forms_t707 import SLOWDOC, KEEP, SAVE

PRINTED = """(()=>{const vis=s=>{const e=document.querySelector(s);return !!e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0};
  const pg=document.querySelector('.map .page'),r=pg&&pg.getBoundingClientRect(),cv=document.querySelector('.map .page canvas');
  return {bar:vis('.map-bar'),side:vis('.map>aside.side'),insp:vis('.map>aside.insp'),status:vis('.pstatus'),head:vis('.printhead'),
   headText:(document.querySelector('.printhead')||{}).textContent||'',w:r?Math.round(r.width):0,h:r?Math.round(r.height):0,
   bg:getComputedStyle(document.body).backgroundColor,filter:cv?getComputedStyle(cv).filter:'?'}})()"""


@section(id='t710', title='n710 · Forms: Playing haptics, Printing, Ratings and reviews (a form prints as itself on white, with a heading and its boxes; Print field map in the form\'s panel, only once there\'s something to print)',
         apps=['forms'], topics=['printing'], engines=('chromium', 'webkit'))
async def s_t710(br):
    allerrs = []
    # 1 · printing a form: only the form, on white, sized for Letter, with a heading; the screen comes back as it was
    ctx, pg, errs = await forms700(br, dark=True); await add700(pg); await pg.wait_for_timeout(1500)
    zoom0 = await pg.evaluate("document.querySelector('.zoom .z').textContent")
    await pg.evaluate("window.dispatchEvent(new Event('beforeprint'))"); await pg.emulate_media(media='print'); await pg.wait_for_timeout(300)
    p = await pg.evaluate(PRINTED)
    sheets = None
    if ENGINE == 'chromium':
        f = os.path.join(tempfile.mkdtemp(), 'fieldmap.pdf'); await pg.pdf(path=f, format='Letter')
        sheets = open(f, 'rb').read().count(b'/Type /Page') - open(f, 'rb').read().count(b'/Type /Pages')
    await pg.emulate_media(media='screen'); await pg.evaluate("window.dispatchEvent(new Event('afterprint'))"); await pg.wait_for_timeout(300)
    back = await pg.evaluate("[document.querySelector('.zoom .z').textContent,!!document.querySelector('.map-bar')]")
    allerrs += errs; await ctx.close()
    ok('n710: printing a form prints just the form: no toolbar, side panels or notices, the page on white and unsoftened, sized for Letter (it printed the dark screen, toolbars and panels, with the page cut off)',
       not (p['bar'] or p['side'] or p['insp'] or p['status']) and p['bg'] in ('rgb(255, 255, 255)', 'rgba(0, 0, 0, 0)') and p['filter'] == 'none' and 0 < p['w'] <= 720 and p['h'] <= 864, p)
    ok('n710: the printed form has a heading (its name, "Field map", its pages and boxes, that dashed boxes are guesses, and the date), fits one sheet for a one-page form, and the screen goes back to its zoom afterwards',
       p['head'] and 'Pvx t700 test consent' in p['headText'] and 'Field map · 1 page · 7 boxes' in p['headText'] and 'dashed boxes' in p['headText']
       and (sheets in (None, 1)) and back == [zoom0, True], (p['headText'], sheets, back, zoom0))
    # 2 · Print field map: in the form's panel, off until the PDF is there, and it opens the print dialog
    ctx, pg, errs = await forms700(br); await ctx.add_init_script(KEEP); await add700(pg); await pg.wait_for_timeout(800)
    await pg.evaluate("window.__printed=0;window.print=()=>{window.__printed++};0")
    b = await pg.evaluate("(b=>b?[b.textContent.trim(),b.disabled,b.title]:null)(document.querySelector('.insp [data-act=print]'))")
    await pg.click('.insp [data-act=print]'); await pg.wait_for_timeout(200)
    called = await pg.evaluate("window.__printed")
    await pg.evaluate("document.querySelector('[data-mode=rosie]').click()"); await pg.wait_for_timeout(600)
    rosie = await pg.evaluate("[document.querySelector('[data-mode=rosie]').getAttribute('aria-checked')==='true',!!document.querySelector('.insp [data-act=print]')]")
    await pg.evaluate("document.querySelector('[data-mode=edit]').click()"); await pg.wait_for_timeout(300)
    await ctx.add_init_script(SLOWDOC); await pg.evaluate(SAVE); await pg.reload(); await pg.wait_for_timeout(900)
    waiting = await pg.evaluate("(b=>b?b.disabled:null)(document.querySelector('.insp [data-act=print]'))")
    allerrs += errs; await ctx.close()
    ok('n710: the form\'s panel has Print field map (with its shortcut in the tooltip); it opens the print dialog, and stays off until the PDF has loaded (there was no way to print in Forms)',
       b and b[0] in ('Print field map', 'Print field map…') and b[1] is False and ('⌘P' in b[2] or 'Ctrl+P' in b[2]) and called == 1 and waiting is True, (b, called, waiting))
    ok('n710: Show with Rosie has no Print field map (its test copy has its own download)', rosie == [True, False], rosie)
    # 3 · the library prints in the light palette, without its upload and search controls
    ctx, pg, errs = await forms700(br, dark=True); await pg.wait_for_timeout(400)
    await pg.emulate_media(media='print'); await pg.wait_for_timeout(200)
    lib = await pg.evaluate("""(()=>{const vis=s=>{const e=document.querySelector(s);return !!e&&getComputedStyle(e).display!=='none'};
      return {ink:getComputedStyle(document.body).color,upload:vis('main [data-act=upload]'),search:vis('.subnav .srch'),foot:vis('.foot')}})()""")
    allerrs += errs; await ctx.close()
    ok('n710: the library prints dark text on white, without Add a form…, search or the drop hint (light text on white before)',
       lib['ink'] in ('rgb(20, 24, 31)',) and not lib['upload'] and not lib['search'] and not lib['foot'], lib)
    ok('n710: no errors on the page', not allerrs, allerrs[:3])
