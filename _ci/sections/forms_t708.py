"""n708 · Forms against the HIG: Managing notifications, Modality, Multitasking (round 9 of Forms' own pass).
Forms on the fake Firebase, with the synthetic test PDF from forms_t700 (fictional names only)."""
import base64
from core import *
from forms_t700 import forms700, add700, _fx

HIDE = "(h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'))})"
COUNT = "window.__sets=0;(()=>{const D=Object.getPrototypeOf(firebase.firestore().doc('x/y'));const o=D.set;D.set=function(){if(String(this.path).split('/').length===2)window.__sets++;return o.apply(this,arguments)}})()"
PASTE = """b=>{const bin=atob(b),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const f=new File([u],'pasted-synthetic.pdf',{type:'application/pdf'});
 const dt=new DataTransfer();dt.items.add(f);document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))}"""
DROPTXT = """n=>{const dt=new DataTransfer();dt.items.add(new File(['x'],n,{type:'text/plain'}));document.body.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}))}"""
# another window (or another computer) saves the same form
ELSEWHERE = """([id,name])=>{const d=window.__fs['form_templates/'+id];d.name=name;d.updated_at=new Date(Date.now()+60000).toISOString();d.updated_by='sample.admin@pravix.app'}"""
CLONE = """([id,nid,name])=>{const f=window.__fs;const d=JSON.parse(JSON.stringify(f['form_templates/'+id]));d.name=name;d.updated_at=new Date(Date.now()+60000).toISOString();f['form_templates/'+nid]=d;
 Object.keys(f).filter(k=>k.startsWith('form_templates/'+id+'/')).forEach(k=>{f[k.replace(id,nid)]=JSON.parse(JSON.stringify(f[k]))})}"""
TID = "location.hash.match(/tpl=([\\w-]+)/)[1]"


@section(id='t708', title='n708 · Forms: Managing notifications, Modality, Multitasking (the page behind a sheet is out of reach, no sheet left over a new screen, one alert at a time, saved on switching away, caught up on coming back)',
         apps=['forms'], topics=['modality', 'multitasking'], engines=('chromium', 'webkit'))
async def s_t708(br):
    allerrs = []
    # 1 · Modality: while a sheet is open the page behind is inert, a notice raised meanwhile stays reachable, and closing frees the page
    ctx, pg, errs = await forms700(br); await add700(pg); await pg.wait_for_timeout(600)
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300)
    m = await pg.evaluate("(()=>{const kids=[...document.body.children].filter(e=>!e.matches('.scrim,.toast,.dropzone,script,style'));return {app:!!document.querySelector('#app').closest('[inert]'),all:kids.every(e=>e.hasAttribute('inert'))}})()")
    await pg.evaluate("document.querySelector('.scrim').dispatchEvent(new Event('x'))")
    await pg.evaluate(DROPTXT, 'notes.txt'); await pg.wait_for_timeout(200)
    t = await pg.evaluate("(t=>t?!t.closest('[inert]'):null)(document.querySelector('.toast'))")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    free = await pg.evaluate("!document.querySelector('[inert]')")
    allerrs += errs; await ctx.close()
    ok('n708: while a sheet is open, the page behind it can\'t be reached (inert, for VoiceOver too), a notice raised meanwhile can, and closing the sheet frees the page (it was only covered)',
       m['app'] and m['all'] and t is True and free, (m, t, free))
    # 2 · adding a form by pasting with How Forms works open closes the sheet first
    ctx, pg, errs = await forms700(br); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=how]').click()"); await pg.wait_for_timeout(300)
    opened = await pg.evaluate("!!document.querySelector('.scrim')")
    await pg.evaluate(PASTE, base64.b64encode(open(_fx, 'rb').read()).decode())
    await until(pg, "!!document.querySelector('.paper .box')", 10000); await pg.wait_for_timeout(300)
    after = await pg.evaluate("({scrim:!!document.querySelector('.scrim'),inert:!!document.querySelector('[inert]')})")
    allerrs += errs; await ctx.close()
    ok('n708: pasting a PDF while How Forms works is open closes the sheet and opens the new form (the sheet stayed on top of it)',
       opened and not after['scrim'] and not after['inert'], (opened, after))
    # 3 · one alert at a time
    ctx, pg, errs = await forms700(br); await pg.wait_for_timeout(300)
    await pg.evaluate(DROPTXT, 'first.txt'); await pg.wait_for_timeout(100); await pg.evaluate(DROPTXT, 'second.docx'); await pg.wait_for_timeout(200)
    n = await pg.evaluate("document.querySelectorAll('.toast.err,[role=alert].toast').length")
    allerrs += errs; await ctx.close()
    ok('n708: a second error replaces the first, so there\'s never more than one alert on screen (they piled up)', n == 1, n)
    # 4 · Multitasking: switching away saves at once; 5 · coming back catches up with another window
    ctx, pg, errs = await forms700(br); await add700(pg); await pg.wait_for_timeout(1000)
    await pg.evaluate(COUNT)
    await pg.click('.paper .box >> nth=1'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(50)
    await pg.evaluate(HIDE + "(true)"); await pg.wait_for_timeout(200)
    hid = await pg.evaluate("window.__sets")
    await pg.evaluate(HIDE + "(false)"); await pg.wait_for_timeout(1000)
    tid = await pg.evaluate(TID)
    await pg.evaluate(HIDE + "(true)"); await pg.evaluate(ELSEWHERE, [tid, 'Renamed in another window']); await pg.evaluate(HIDE + "(false)"); await pg.wait_for_timeout(700)
    caught = await pg.evaluate("({name:document.querySelector('#tname').value,said:document.querySelector('#pstatus')?document.querySelector('#pstatus').textContent:''})")
    # with changes of its own not yet saved: a warning, and its own changes stand
    await pg.evaluate("(()=>{const D=Object.getPrototypeOf(firebase.firestore().doc('x/y'));D.__o708=D.__o708||D.set;D.set=function(){return Promise.reject({code:'unavailable'})}})()")
    await pg.click('.paper .box >> nth=2'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(50)
    await pg.evaluate(HIDE + "(true)"); await pg.evaluate(ELSEWHERE, [tid, 'Renamed again elsewhere']); await pg.evaluate("(()=>{const D=Object.getPrototypeOf(firebase.firestore().doc('x/y'));D.set=D.__o708})()")
    await pg.evaluate("window.__st=0"); await pg.evaluate(HIDE + "(false)"); await pg.wait_for_timeout(700)
    warned = await pg.evaluate("({name:document.querySelector('#tname').value,said:(document.querySelector('#pstatus')||{}).textContent+' '+[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' ')})")
    # the library catches up with a form added elsewhere
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(1200)
    await pg.evaluate(HIDE + "(true)"); await pg.evaluate(CLONE, [tid, 'ft_elsewhere708', 'Added in another window']); await pg.evaluate(HIDE + "(false)"); await pg.wait_for_timeout(900)
    lib = await pg.evaluate("document.querySelector('main').innerText.includes('Added in another window')")
    allerrs += [e for e in errs if 'catch up' not in e]; await ctx.close()
    ok('n708: switching to another app or tab saves unsaved changes at once (they waited for the timer, which a phone or iPad can pause)', hid >= 1, hid)
    ok('n708: coming back to a form changed in another window shows those changes and says so; with unsaved changes of its own, it warns that they\'ll replace them (it showed the old form and overwrote the other window\'s changes)',
       caught['name'] == 'Renamed in another window' and 'another window' in caught['said'] and warned['name'] == 'Renamed in another window' and 'changed in another window' in warned['said'], (caught, warned))
    ok('n708: coming back to the library shows forms added in another window', lib, lib)
    ok('n708: no errors on the page', not allerrs, allerrs[:3])
