"""n733 · Forms against the HIG: VoiceOver, Machine learning, Generative AI (round 34 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF. What VoiceOver gets is read from the browser's accessibility tree; what it is told, from the one live region."""
from core import *
from forms_t700 import forms700, add700
from forms_t729 import page729
from forms_t731 import N, W

EAR = "window.__said=[];new MutationObserver(()=>{const e=document.getElementById('pvxLive'),t=e&&e.textContent;if(t&&t!==__said[__said.length-1])__said.push(t);if(!t)__said.push('')}).observe(document.documentElement,{subtree:true,childList:true,characterData:true})"


async def _said(pg, js, ms=750):
    await pg.evaluate("(()=>{const e=document.getElementById('pvxLive');if(e)e.textContent=''})()"); await pg.wait_for_timeout(30); await pg.evaluate("__said.length=0"); await pg.evaluate(js) if isinstance(js, str) else await js(); await pg.wait_for_timeout(ms); return await pg.evaluate("__said.filter(Boolean)")


@section(id='t733', title='n733 · Forms: VoiceOver, Machine learning, Generative AI (a box is read after the words beside it; headings, a main area and a search; every change is said once; the place is kept without a mouse; suggestions learn from what was confirmed and say why)',
         apps=['forms'], topics=['voiceover', 'accessibility', 'machine learning', 'headings', 'announcements'], engines=('chromium', 'webkit'))
async def s_t733(br):
    allerrs = []
    ctx, pg, errs = await page729(br); lib = await pg.locator('body').aria_snapshot()
    ok('n733: the library has a search area, and its shortcut isn\'t read out as words', '- search' in lib and 'Ctrl+K' not in lib.replace('⌘K', 'Ctrl+K') and await pg.evaluate("/^(Meta|Control)\\+K$/.test(document.querySelector('#fsearch').getAttribute('aria-keyshortcuts'))"), lib[-600:])
    await add700(pg); await until(pg, N + ">5", 8000); await until(pg, "!!document.querySelector('.page [data-pgtext] p')", 8000); await pg.wait_for_timeout(500); await pg.evaluate(EAR)
    # 1 · headings and order
    H = "[...document.querySelectorAll('h1,h2,h3,h4,h5,[role=heading]')].filter(e=>e.offsetParent!==null||e.classList.contains('pvx-vh')).map(e=>[+(e.getAttribute('aria-level')||e.tagName[1]),e.textContent])"
    h = await pg.evaluate(H); lv = [x[0] for x in h]
    ok('n733: an open form starts with its name as the first heading, and no level is skipped (it had none above level 3)', h[0] == [1, 'Pvx t700 test consent'] and lv.count(1) == 1 and all(b - a <= 1 for a, b in zip(lv, lv[1:])) and [2, 'Review suggestions'] in h and await pg.evaluate("document.querySelectorAll('[role=main],main').length") == 1, h)
    snap = await pg.get_by_role('group', name='Page 1 of 1').aria_snapshot(); i = [snap.find(x) for x in ('paragraph: Owner name', 'button "Owner · full name', 'paragraph: Phone', 'button "Owner · phone', 'paragraph: Pet name', 'button "Pet · name')]
    ok('n733: each box is read right after the words printed beside it (all the words came first, then all the boxes)', -1 not in i and i == sorted(i), (i, snap[:700]))
    pos = await pg.evaluate("[...document.querySelectorAll('.page .box')].every(b=>{const r=b.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.bottom>innerHeight||r.width<1||b.contains(e)||e===b})"); ok('n733: and nothing on the page moved or went under it', pos, pos)
    await pg.evaluate("(()=>{const i=document.querySelector('#tname');i.focus();i.value='Boarding consent';i.dispatchEvent(new Event('input',{bubbles:true}))})()"); hn = await pg.evaluate("document.querySelector('#mapH').textContent"); ok('n733: the heading follows a rename', hn == 'Boarding consent', hn)
    # 2 · what is said, and where the place goes. A press without a key or a pointer, as VoiceOver makes it
    P = lambda q: f"(()=>{{const b=document.querySelector('{q}');b.focus();b.click()}})()"
    await pg.evaluate("__forms.select(__forms.state.tpl.boxes[0].id)"); await pg.wait_for_timeout(300); s1 = await _said(pg, P('[data-act=confirm]')); w1 = await pg.evaluate(W)
    ok('n733: Confirm says what comes next and how much is left, and keeps the place (nothing was said, and the place went to the top)', len(s1) == 1 and s1[0].startswith('Confirmed. 6 left. Next: ') and w1 == 'confirm', (s1, w1))
    s2 = await _said(pg, P('[data-zoom="1"]')); w2 = await pg.evaluate(W); ok('n733: a zoom says the new size and keeps the place', len(s2) == 1 and s2[0].startswith('Zoom ') and w2 == '1', (s2, w2))
    await pg.evaluate("__forms.state.showSrc=true;__forms.render()"); Q = lambda v: f"(()=>{{const e=document.querySelector('#bq');e.focus();e.value='{v}';e.dispatchEvent(new Event('input',{{bubbles:true}}))}})()"; s3 = [await _said(pg, Q('pet')), await _said(pg, Q('zzz'))]
    ok('n733: the field search says how many fields match, or that none does', len(s3[0]) == 1 and s3[0][0].endswith(' fields') and s3[1] == ['Nothing matches “zzz”'], s3)
    await pg.evaluate("__forms.state.q='';__forms.state.showSrc=false;__forms.render()"); D = P('[data-act=del]'); n0 = await pg.evaluate(N); s4 = await _said(pg, D); w4 = await pg.evaluate(W); s5 = await _said(pg, "document.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true}))"); await pg.evaluate("__forms.select(__forms.state.tpl.boxes[1].id)"); s6 = await _said(pg, D); await pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true}))"); await pg.wait_for_timeout(300)
    ok('n733: a removal and an undo are each said once, a second removal again, and the place goes to the next box', s4 == ['Box removed'] and s6 == ['Box removed'] and s5 == ['Box put back'] and w4 != 'body' and await pg.evaluate(N) == n0, (s4, w4, s5, s6))
    er = await pg.evaluate("(()=>{__forms.state.note={t:'x',err:true,until:Infinity,said:true};__forms.render();const e=document.querySelector('#pstatus .mtoast'),r=e&&e.getAttribute('role');__forms.state.note=null;__forms.render();return [!!e,r]})()"); ok('n733: an error isn\'t read out again at every redraw', er == [True, None], er)
    # 3 · Preview
    s7 = await _said(pg, "document.querySelector('[data-mode=rosie]').click()", 300); await until(pg, "__said.some(t=>/^Preview ready/.test(t))", 9000); t = await pg.evaluate("[...document.querySelectorAll('.page [data-pgtext] p')].map(p=>p.textContent)")
    ok('n733: Preview says when it is ready, and the filled answers are read in their place (only the blank form was read)', 'Rosie' in t and t.index('Pet name') < t.index('Rosie') < t.index('Owner signature'), t); await pg.evaluate("document.querySelector('[data-mode=edit]').click()"); await pg.wait_for_timeout(400)
    # 4 · Publish
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300); pb = await pg.locator('.scrim').aria_snapshot(); ds = await pg.evaluate("[...document.querySelectorAll('.checks .btn')].map(b=>(document.getElementById(b.getAttribute('aria-describedby'))||{}).textContent||'')")
    ok('n733: the publish list is a list that says To do and Done, and its buttons say what for (a coloured ring said it)', 'heading "Publish to Flow" [level=2]' in pb and 'To do: ' in pb and 'Done: The owner signs on page 1' in pb and ds and all(ds), (pb[:300], ds)); await pg.keyboard.press('Escape')
    # 5 · suggestions learn
    vd = await pg.evaluate("(b=>b&&[b.src,b.type,!!b.guess])(__forms.state.tpl.boxes.find(b=>b.field==='visit_date'))"); ok('n733: a PDF field called visit_date is suggested as the Visit date (it was Visit number)', vd and vd[:2] == ['visit.date', 'date'], vd)
    fid = await pg.evaluate("(()=>{const b=__forms.state.tpl.boxes.find(b=>b.src==='visit.id'||b.field&&/visit|date/i.test(b.field)&&b.type!=='check');__forms.select(b.id);return b.field})()"); await pg.wait_for_timeout(200)
    await pg.evaluate("__forms.state.showSrc=true;__forms.render();[...document.querySelectorAll('#srcs [data-src]')].find(b=>b.dataset.src==='pet.breed').click()"); await pg.wait_for_timeout(1300); await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(700)
    await add700(pg); await until(pg, N + ">5", 8000); await pg.wait_for_timeout(600); g = await pg.evaluate("f=>{const b=__forms.state.tpl.boxes.find(b=>b.field===f);__forms.select(b.id);return [b.src,b.guess,b.like,document.querySelector('.sugg').innerText]}", fid)
    ok('n733: a correction is remembered: the next form with the same field suggests it, says which form it comes from, and still waits for a person', g[0] == 'pet.breed' and g[1] is True and g[2] == 'Boarding consent' and 'As on “Boarding consent”' in g[3], g)
    await pg.evaluate("document.querySelector('[data-act=confirm]').click()"); await pg.wait_for_timeout(1200); sv = await pg.evaluate("f=>{const b=__forms.state.tpl.boxes.find(b=>b.field===f);return [b.guess,'like' in b]}", fid); ok('n733: once confirmed, the form keeps no note of where it came from', sv == [False, False], sv)
    # 6 · a scan: what it can't read it says; the same words get the same answer
    await pg.evaluate("""(()=>{const T=__forms.state.tpl;T.boxes=[];T.scan=null;const w=(t,x,y)=>({t,x0:x,x1:x+t.length*5,y0:y,y1:y+9,ocr:true});
      window.PvxFind={stop(){},scan:()=>Promise.resolve({ocr:true,pages:[{i:0,w:612,h:792,ocr:true,rotated:false,squares:[],rects:[],lines:[{x0:150,x1:350,y:600},{x0:150,x1:350,y:560}],words:[w('Zorb',100,602),w('Zorb',100,562)]},{i:1,w:612,h:792,rotated:true,lines:[],squares:[],rects:[],words:[]}]})};__forms.render();document.querySelector('[data-act=find]').click()})()"""); await until(pg, "__forms.state.tpl.boxes.length===2", 5000); await pg.wait_for_timeout(400)
    no = await pg.evaluate("document.querySelector('#pstatus').textContent"); await pg.evaluate("__forms.select(__forms.state.tpl.boxes[0].id)"); fr = await pg.evaluate("document.querySelector('.insp .pdfname').textContent")
    ok('n733: a page that couldn\'t be read is named, with what to do; a box says it was read from the scan', 'Couldn’t read page 2' in no and 'turned sideways' in no and fr == 'Found next to “Zorb”, read from the scan', (no, fr))
    await pg.evaluate("__forms.state.note=null;__forms.render();[...document.querySelectorAll('#srcs [data-src]')].find(b=>b.dataset.src==='pet.breed').click()"); await pg.wait_for_timeout(300); z = await pg.evaluate("[__forms.state.tpl.boxes.map(b=>[b.src,!!b.guess]),document.querySelector('#pstatus').textContent]"); await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300); z.append(await pg.evaluate("__forms.state.tpl.boxes.map(b=>b.src)"))
    ok('n733: a choice is suggested for the other boxes beside the same words, to be confirmed, and one Undo takes both back', z[0] == [['pet.breed', False], ['pet.breed', True]] and 'Suggested for 1 other box' in z[1] and z[2] == [None, None], z)
    allerrs += errs; await ctx.close(); ok('n733: no page errors', not allerrs, allerrs[:3])
