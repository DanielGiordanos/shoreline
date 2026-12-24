"""n718 · Forms against the HIG: Edit menus, Home Screen quick actions, Menus (round 19 of Forms' own pass).
Forms on the fake Firebase with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700

PICK = "(n=>{[...document.querySelectorAll('.bitem')].find(e=>new RegExp(n).test(e.textContent)).click()})"
SAY = "[...document.querySelectorAll('.toast,#pstatus .mtoast')].map(t=>t.textContent.trim()).join(' | ')"
SELTXT = "(q=>{const r=document.createRange();r.selectNodeContents(document.querySelector(q));const s=getSelection();s.removeAllRanges();s.addRange(r);const t=s.toString().replace(/\\s+/g,' ');s.removeAllRanges();return t})"
BOXES = "(()=>{const t=window.__forms.state.tpl;const s=t.boxes.find(b=>b.id===window.__forms.state.sel)||{};return {n:t.boxes.length,sel:s.id,src:s.src,rect:s.rect,field:s.field||null,page:s.page}})()"


@section(id='t718', title='n718 · Forms: Edit menus, Home Screen quick actions, Menus (Copy, Cut and Paste work on a box; copying text leaves out the controls\' labels)',
         apps=['forms'], topics=['editing', 'keyboard', 'undo'], engines=('chromium', 'webkit'))
async def s_t718(br):
    allerrs = []
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(400)
    await pg.evaluate(PICK + "('Owner · phone')"); await pg.wait_for_timeout(300)
    # 1 · copying text copies content, not control labels
    insp = await pg.evaluate(SELTXT + "('.insp')"); side = await pg.evaluate(SELTXT + "('.side')"); bar = await pg.evaluate(SELTXT + "('.map-bar')")
    labels = [w for w in ('Confirm', 'Remove box', 'Fill it with something else', 'Tick box', 'Review next', 'Draw a box', 'Show with Rosie', 'Publish…', 'Fit') if w in insp + side + bar]
    ok('n718: copying text from the form screen takes its content ("Owner · phone", the PDF field, the groups) and leaves out the controls\' labels (Confirm, Review next, Show with Rosie, Fit came along)',
       not labels and 'Owner · phone' in insp and 'owner_phone' in insp and 'Pet · name' in side, (labels, insp[:160], side[:120]))
    # 2 · ⌘C / ⌘V on the selected box
    a = await pg.evaluate(BOXES)
    await pg.focus('#box-' + a['sel']); await pg.keyboard.press('ControlOrMeta+c'); await pg.wait_for_timeout(200)
    said_c = await pg.evaluate(SAY)
    await pg.keyboard.press('ControlOrMeta+v'); await pg.wait_for_timeout(400)
    b = await pg.evaluate(BOXES)
    await pg.keyboard.press('ControlOrMeta+v'); await pg.wait_for_timeout(400)
    c = await pg.evaluate(BOXES); said_v = await pg.evaluate(SAY)
    ok('n718: ⌘C copies the selected box and ⌘V pastes it on the page, a little below and right, selected, filled the same way; a second paste steps further (there was no way to copy a box)',
       'Box copied' in said_c and b['n'] == a['n'] + 1 and b['sel'] != a['sel'] and b['src'] == a['src'] and b['field'] is None
       and abs(b['rect'][0] - a['rect'][0] - 12) < .01 and abs(a['rect'][1] - b['rect'][1] - 12) < .01
       and c['n'] == a['n'] + 2 and abs(c['rect'][0] - a['rect'][0] - 24) < .01 and 'Box pasted' in said_v, (said_c, a, b, c))
    await pg.keyboard.press('ControlOrMeta+z'); await pg.wait_for_timeout(400)
    u = await pg.evaluate(BOXES); said_u = await pg.evaluate(SAY)
    ok('n718: ⌘Z takes a pasted box away and says so', u['n'] == a['n'] + 1 and 'Pasted box taken away' in said_u, (u, said_u))
    # ⌘X removes the box (with Undo on screen) and ⌘V brings it back
    await pg.evaluate(PICK + "('Pet · species')"); await pg.wait_for_timeout(300)
    x0 = await pg.evaluate(BOXES)
    await pg.focus('#box-' + x0['sel']); await pg.keyboard.press('ControlOrMeta+x'); await pg.wait_for_timeout(400)
    x1 = await pg.evaluate("window.__forms.state.tpl.boxes.length"); said_x = await pg.evaluate(SAY)
    await pg.evaluate("document.activeElement&&document.activeElement.blur()")
    await pg.keyboard.press('ControlOrMeta+v'); await pg.wait_for_timeout(400)
    x2 = await pg.evaluate(BOXES)
    ok('n718: ⌘X cuts the box (with Undo on screen) and ⌘V puts it back where it was', x1 == x0['n'] - 1 and 'Box cut' in said_x and 'Undo' in said_x and x2['n'] == x0['n'] and x2['src'] == x0['src'] and x2['rect'] == x0['rect'], (x0, x1, said_x, x2))
    # 3 · text first: in a field, or with text selected, the keys copy and paste text as usual
    n0 = await pg.evaluate("window.__forms.state.tpl.boxes.length")
    await pg.focus('#tname'); await pg.keyboard.press('ControlOrMeta+a'); await pg.keyboard.press('ControlOrMeta+v'); await pg.wait_for_timeout(300)
    n1 = await pg.evaluate("window.__forms.state.tpl.boxes.length")
    await pg.evaluate("document.activeElement.blur();(()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('.insp h3'));const s=getSelection();s.removeAllRanges();s.addRange(r)})();document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await pg.keyboard.press('ControlOrMeta+c'); await pg.wait_for_timeout(200)
    said_t = await pg.evaluate(SAY)
    ok('n718: in the form\'s name, ⌘V pastes text and adds no box; with words selected, ⌘C copies the words, not the box', n1 == n0 and 'Box copied' not in said_t, (n0, n1, said_t))
    allerrs += errs; await ctx.close()
    # 4 · the library copies the forms' words, not its buttons; touch and hold on a thumbnail shows no image menu (WebKit)
    ctx, pg, errs = await forms700(br, dark=False, touch=True, vp=(820, 1180))
    await add700(pg); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(800)
    lib = await pg.evaluate(SELTXT + "('main')")
    tc = await pg.evaluate("(e=>e?getComputedStyle(e).webkitTouchCallout:null)(document.querySelector('.tile img,.tthumb'))")
    allerrs += errs; await ctx.close()
    ok('n718: copying the library takes the forms\' names and descriptions, not "Add a form…" or "Upload a PDF…"',
       'Pvx t700 test consent' in lib and 'Upload a PDF' not in lib and 'Add a form' not in lib, lib[:200])
    src = open(os.path.join(BUILD, 'forms', 'index.html'), encoding='utf-8').read()
    ok('n718: touch and hold on a form\'s thumbnail opens the form\'s tile, not an image menu (-webkit-touch-callout: none on the thumbnails)',
       '.tile img,.tthumb,.mini,.mini img{-webkit-touch-callout:none}' in src and tc in (None, 'none'), tc)
    ok('n718: no page errors', not allerrs, allerrs[:3])
