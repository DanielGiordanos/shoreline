"""n705 · Forms against the HIG: Collaboration and sharing, Drag and drop, Entering data (round 6 of Forms' own pass).
Forms on the fake Firebase, signed in as Daniel, with the synthetic test PDF from forms_t700 (fictional names only)."""
import base64
from core import *
from forms_t700 import forms700, add700, _fx

DRAG705 = r"""([kind,type,name,drop])=>{const dt=new DataTransfer();dt.items.add(new File(['%PDF-1.4'],name,{type}));
 const ev=t=>{const e=new DragEvent(t,{dataTransfer:dt,bubbles:true,cancelable:true});document.body.dispatchEvent(e);return e};
 ev('dragenter');const o=ev('dragover');const z=document.querySelector('.dropzone');
 const r={zone:z?(z.classList.contains('no')?'no':'ok'):null,text:z?z.querySelector('b').textContent:'',effect:dt.dropEffect,over:o.defaultPrevented};
 if(drop){const d=ev('drop');r.dropPrevented=d.defaultPrevented}return r}"""
RECT705 = "(id)=>{const b=document.getElementById('box-'+id);return b?[b.style.left,b.style.top,b.style.width,b.style.height].join(' '):null}"


@section(id='t705', title='n705 · Forms: Collaboration and sharing, Drag and drop, Entering data (⌘Z undoes moves, resizes and new boxes; the drop area says when a drop won\'t work; a PDF can be pasted; the name\'s full text on hover)',
         apps=['forms'], topics=['drag-and-drop', 'undo', 'entering-data'], engines=('chromium', 'webkit'))
async def s_t705(br):
    mod = 'Meta' if ENGINE == 'webkit' else 'Control'
    # 1 · Drag and drop: the drop area says whether a drop will work
    dd = {}
    ctx, pg, errs = await forms700(br, dark=True)
    dd['library, a text file'] = await pg.evaluate(DRAG705, ['file', 'text/plain', 'notes.txt', False])
    await pg.evaluate("document.body.dispatchEvent(new DragEvent('dragleave',{bubbles:true}))"); await pg.wait_for_timeout(600)
    dd['library, a PDF'] = await pg.evaluate(DRAG705, ['file', 'application/pdf', 'x.pdf', False])
    await pg.evaluate("document.body.dispatchEvent(new DragEvent('dragleave',{bubbles:true}))"); await pg.wait_for_timeout(600)
    await add700(pg); await pg.wait_for_timeout(300)
    dd['mapper, a PDF'] = await pg.evaluate(DRAG705, ['file', 'application/pdf', 'x.pdf', True])
    await pg.wait_for_timeout(300)
    dd['mapper, still in Forms'] = await pg.evaluate("[location.pathname,!!document.querySelector('.paper'),(document.querySelector('.mtoast,.toast')||{}).textContent||'']")
    await ctx.close()
    ok('n705: while a file is dragged over Forms, the drop area says whether it can be added: "Only PDFs can be added" for other files, and on a form being mapped "Add forms from the library" (the PDF was opened by the browser there)',
       dd['library, a text file']['zone'] == 'no' and dd['library, a text file']['text'] == 'Only PDFs can be added'
       and dd['library, a PDF']['zone'] == 'ok' and dd['mapper, a PDF']['zone'] == 'no' and dd['mapper, a PDF']['text'] == 'Add forms from the library'
       and dd['mapper, a PDF']['over'] and dd['mapper, a PDF'].get('dropPrevented') and dd['mapper, still in Forms'][1]
       and 'go back to Forms' in dd['mapper, still in Forms'][2], dd)
    # 2 · Undo after a drag (and its keyboard and button alternatives), newest first
    un = {}
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(300)
    ids = await pg.evaluate("[...document.querySelectorAll('.paper .box')].map(b=>b.dataset.box)")
    a, b2 = ids[0], ids[1]
    r0 = await pg.evaluate(RECT705, a)
    await pg.evaluate(f"document.getElementById('box-{a}').focus()"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    for _ in range(3): await pg.keyboard.press('ArrowRight')
    await pg.wait_for_timeout(150); r1 = await pg.evaluate(RECT705, a)
    await pg.evaluate(f"document.getElementById('box-{a}').focus()"); await pg.keyboard.press(f'{mod}+z'); await pg.wait_for_timeout(300)
    un['arrow keys'] = [r0 != r1, await pg.evaluate(RECT705, a) == r0, await pg.evaluate("(document.querySelector('#pstatus .mtoast')||{}).textContent||''")]
    # a mouse drag
    bb = await pg.evaluate(f"(()=>{{const r=document.getElementById('box-{b2}').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}})()")
    rb0 = await pg.evaluate(RECT705, b2)
    await pg.mouse.move(bb[0], bb[1]); await pg.mouse.down(); await pg.mouse.move(bb[0] + 40, bb[1] + 30, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(200)
    rb1 = await pg.evaluate(RECT705, b2)
    await pg.evaluate("document.activeElement&&document.activeElement.blur&&document.activeElement.blur()")
    await pg.keyboard.press(f'{mod}+z'); await pg.wait_for_timeout(300)
    un['mouse drag'] = [rb0 != rb1, await pg.evaluate(RECT705, b2) == rb0]
    # Draw a box, then remove another box: ⌘Z brings back the removed box first, then takes the new box away
    n0 = await pg.evaluate("document.querySelectorAll('.paper .box').length")
    await pg.evaluate("document.querySelector('[data-act=addhelp]').click()"); await pg.wait_for_timeout(300)
    n1 = await pg.evaluate("document.querySelectorAll('.paper .box').length")
    await pg.evaluate(f"document.getElementById('box-{a}').focus()"); await pg.keyboard.press('Enter'); await pg.keyboard.press('Delete'); await pg.wait_for_timeout(200)
    n2 = await pg.evaluate("document.querySelectorAll('.paper .box').length")
    await pg.evaluate("document.activeElement&&document.activeElement.blur&&document.activeElement.blur()")
    await pg.keyboard.press(f'{mod}+z'); await pg.wait_for_timeout(250); n3 = await pg.evaluate(f"[document.querySelectorAll('.paper .box').length,!!document.getElementById('box-{a}')]")
    await pg.evaluate("document.activeElement&&document.activeElement.blur&&document.activeElement.blur()")
    await pg.keyboard.press(f'{mod}+z'); await pg.wait_for_timeout(250); n4 = await pg.evaluate("document.querySelectorAll('.paper .box').length")
    un['new box, then a removal'] = [n0, n1, n2, n3, n4]
    await ctx.close()
    ok('n705: ⌘Z undoes a box moved with the arrow keys (one step for a run of presses) or by dragging, and says so',
       un['arrow keys'][:2] == [True, True] and 'moved back' in un['arrow keys'][2] and un['mouse drag'] == [True, True], un)
    ok('n705: ⌘Z goes newest first across kinds: after Draw a box then a removal, the removed box comes back, then the new box goes',
       un['new box, then a removal'] == [7, 8, 7, [8, True], 7], un['new box, then a removal'])
    # 3 · Entering data: a PDF can be pasted onto the library
    ctx, pg, errs = await forms700(br, dark=True)
    b64 = base64.b64encode(open(_fx, 'rb').read()).decode()
    await pg.evaluate("""(b)=>{const u=Uint8Array.from(atob(b),c=>c.charCodeAt(0));const dt=new DataTransfer();dt.items.add(new File([u],'pasted-test.pdf',{type:'application/pdf'}));
      const e=new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true});document.body.dispatchEvent(e);return e.defaultPrevented}""", b64)
    pasted = await until(pg, "document.querySelectorAll('.paper .box').length>=7", 15000)
    name = await pg.evaluate("(()=>{const i=document.querySelector('#tname');return i?[i.value,i.title]:null})()")
    await pg.fill('#tname', 'Synthetic consent, renamed'); await pg.wait_for_timeout(200)
    name2 = await pg.evaluate("document.querySelector('#tname').title")
    await ctx.close()
    ok('n705: a PDF pasted onto the library (⌘V after copying it in Finder) is added like a dropped one', bool(pasted) and name and name[0].lower().startswith('pasted test'), name)
    ok('n705: the form\'s name field shows the whole name on hover, and keeps up while it\'s renamed', name and name[1] == name[0] and name2 == 'Synthetic consent, renamed', (name, name2))
    ok('n705: no errors on the page', not errs, errs[:3])
