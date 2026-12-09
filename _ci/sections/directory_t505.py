"""n505 · Directory against the HIG: Collaboration and sharing, Drag and drop, Entering data."""
from core import *
from helpers import *

U505 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
DEV505 = """window.__dv=(el,type,dt,rel)=>{if(!dt.__w){dt.__w=1;try{Object.defineProperty(dt,'dropEffect',{value:'unset',writable:true})}catch(e){}} if(type==='dragover')dt.dropEffect='unset';const e=new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt,relatedTarget:rel||null});el.dispatchEvent(e);return e};
window.__file=()=>{const dt=new DataTransfer();dt.items.add(new File(['x'],'x.png',{type:'image/png'}));return dt};
window.__png=(w,h)=>new Promise(r=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#2a7';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.fillRect(w/4,h/4,w/2,h/2);c.toBlob(b=>{const dt=new DataTransfer();dt.items.add(new File([b],'me.png',{type:'image/png'}));r(dt)},'image/png')});
window.__toast=()=>{const t=document.getElementById('toast');return {text:(t.querySelector('.toast-msg')||t).textContent.trim(),role:t.getAttribute('role'),undo:[...t.querySelectorAll('button')].some(b=>b.textContent.trim()==='Undo')}};0"""


async def dir505(br, vp=(1440, 900), dark=True, touch=False):
    ctx, pg, errs = await new_page(br, user=U505, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(700)
    await pg.evaluate(DEV505)
    return ctx, pg, errs


@section(id='t505', title='n505 · Directory: Copy says what happened, a dropped file never replaces the page, a photo can be dropped and undone, a form keeps and checks what is typed',
         apps=['directory'], topics=['sharing', 'drag-drop', 'entering-data'], engines=('chromium', 'webkit'))
async def s_t505(br):
    ctx, pg, errs = await dir505(br)
    has = await pg.evaluate("typeof pvxN505Copy==='function'")
    # ── Collaboration and sharing ──
    c = await pg.evaluate("""(async()=>{let go;navigator.clipboard.writeText=()=>new Promise(r=>{go=r});const t=document.getElementById('toast');t.textContent='';
      copyExt('312');await new Promise(r=>setTimeout(r,150));const early=__toast().text;go&&go();await new Promise(r=>setTimeout(r,200));return {early,after:__toast().text}})()""")
    ok('Copy on an extension says “copied” once it is copied, not before', c['early'] == '' and c['after'] == 'Extension 312 copied', c)
    c = await pg.evaluate("""(async()=>{navigator.clipboard.writeText=()=>Promise.reject(new Error('no'));copyExt('312');await new Promise(r=>setTimeout(r,250));const a=__toast();
      (document.querySelector('#toast .toast-x')||{click(){}}).click();copyPhone('(203) 555-0100');await new Promise(r=>setTimeout(r,250));const b=__toast();(document.querySelector('#toast .toast-x')||{click(){}}).click();return {a,b}})()""")
    ok('when a copy fails Directory says so and shows the number (it said “copied”, or nothing)', c['a']['role'] == 'alert' and 'couldn’t be copied' in c['a']['text'] and '312' in c['a']['text'] and c['b']['role'] == 'alert' and '(203) 555-0100' in c['b']['text'], c)
    eid = await pg.evaluate("EMPLOYEES.find(e=>e.ext).id")
    await pg.evaluate(f"DIR_CONFIG.shareBaseUrl='https://shoreline.pravix.app/directory/';openDrawer({eid})"); await pg.wait_for_timeout(700)
    await pg.evaluate(f"openShare({eid})"); await pg.wait_for_timeout(400)
    await pg.evaluate("shareCopy()"); await pg.wait_for_timeout(300)
    sh = await pg.evaluate("({msg:document.getElementById('shareMsg').innerText.trim(),sel:(()=>{const i=document.getElementById('shareUrl');return document.activeElement===i&&i.selectionEnd-i.selectionStart===i.value.length})()})")
    ok('Share: when the link can’t be copied it is selected, with the one key for this computer (it said “⌘C / Ctrl+C”)', sh['sel'] and 'couldn’t be copied' in sh['msg'] and not ('⌘C' in sh['msg'] and 'Ctrl+C' in sh['msg']), sh)
    await pg.evaluate("dxClose('shareScrim')")
    await pg.evaluate(f"sessionStorage.removeItem('dir_reporter');openReport({eid})"); await until(pg, "!!document.getElementById('rp-reporter')", 3000)
    rp = await pg.evaluate("document.getElementById('rp-reporter').value")
    ok('Report a problem already has the signed-in person’s name', rp == 'Daniel Giordano', rp)
    await pg.evaluate("dxClose('reportScrim');closeDrawer()"); await pg.wait_for_timeout(400)

    # ── Drag and drop ──
    g = await pg.evaluate("""(()=>{const a=__dv(document.querySelector('.page-content'),'dragover',__file()),b=__dv(document.querySelector('.page-content'),'drop',__file());
      const s=document.getElementById('searchInput'),d=__dv(s,'dragover',__file());const c=document.querySelector('#empGrid .emp-card'),e=__dv(c,'dragover',__file());
      return {over:a.defaultPrevented,fx:a.dataTransfer.dropEffect,drop:b.defaultPrevented,field:d.defaultPrevented,card:e.defaultPrevented,cardFx:e.dataTransfer.dropEffect,lit:document.querySelectorAll('.n505-drop').length}})()""")
    ok('a file dropped on the page does nothing: Directory stays (it was replaced by the file)', g['over'] and g['drop'] and g['fx'] == 'none', g)
    ok('a text field still takes a drop, and outside editing a card isn’t a photo target', not g['field'] and g['cardFx'] == 'none' and g['lit'] == 0, g)
    d = await pg.evaluate("""(()=>{const c=document.querySelector('#empGrid .emp-card');const emp=byId(c.dataset.id);const dt=new DataTransfer();const e=new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt});c.dispatchEvent(e);
      const t=dt.getData('text/plain');c.dispatchEvent(new DragEvent('dragend',{bubbles:true}));return {drag:c.draggable,text:t,name:emp.name,email:emp.email||'',left:document.querySelectorAll('.n505-drag').length}})()""")
    ok('a person can be dragged out as text: name, role, numbers and email', d['drag'] and d['text'].startswith(d['name']) and (d['email'] in d['text']) and '\n' in d['text'] and d['left'] == 0, d)

    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(700)
    ids = await pg.evaluate("[...document.querySelectorAll('#empGrid .emp-card')].slice(0,2).map(c=>+c.dataset.id)")
    sel = lambda i: f'#empGrid .emp-card[data-id="{i}"]'
    e = await pg.evaluate(f"""(()=>{{const a=document.querySelector('{sel(ids[0])}'),b=document.querySelector('{sel(ids[1])}');const o=a.querySelector('.emp-photo-overlay');
      const x=__dv(a,'dragover',__file());const one=document.querySelectorAll('.n505-drop').length,onA=a.classList.contains('n505-drop');
      __dv(b,'dragover',__file());const two=document.querySelectorAll('.n505-drop').length,onB=b.classList.contains('n505-drop');
      __dv(b,'dragleave',__file(),document.body);const gone=document.querySelectorAll('.n505-drop').length;
      return {{prevented:x.defaultPrevented,fx:x.dataTransfer.dropEffect,one,onA,two,onB,gone,drag:a.draggable,role:o.getAttribute('role')||(o.tagName==='BUTTON'?'button':null),tab:o.tabIndex,name:o.getAttribute('aria-label'),del:a.querySelector('.card-delete-btn').getAttribute('aria-label')}}}})()""")
    ok('editing: a photo dragged over a person lights that person only, one at a time, and the light goes when the drag leaves', e['prevented'] and e['fx'] == 'copy' and e['one'] == 1 and e['onA'] and e['two'] == 1 and e['onB'] and e['gone'] == 0, e)
    ok('editing: the photo control is a named button the keyboard reaches, and Remove names its person', e['role'] == 'button' and e['tab'] == 0 and ((e['name'] or '').startswith('Choose a photo of ') or (e['name'] or '').startswith('Add a photo of ') or (e['name'] or '').startswith('Change ')) and (e['del'] or '').startswith('Remove '), e)
    p = await pg.evaluate(f"""(async()=>{{const dt=await __png(1600,1200);const c=document.querySelector('{sel(ids[0])}');const before=photos[{ids[0]}];__dv(c,'drop',dt);
      for(let i=0;i<40&&photos[{ids[0]}]===before;i++)await new Promise(r=>setTimeout(r,100));await new Promise(r=>setTimeout(r,200));const ph=photos[{ids[0]}]||'';
      const im=new Image();await new Promise(r=>{{im.onload=im.onerror=r;im.src=ph}});const t=__toast();
      return {{had:!!before,type:ph.slice(0,15),kb:Math.round(ph.length/1024),w:im.naturalWidth,h:im.naturalHeight,t,shown:!!document.querySelector('{sel(ids[0])} .emp-avatar img'),kept:(localStorage.getItem('dir_photos')||'').includes(ph.slice(0,60))}}}})()""")
    ok('editing: a dropped photo becomes that person’s photo, made small enough to keep (n534: the square its circle shows, 256–512 px a side)', p['type'] == 'data:image/jpeg' and p['w'] == p['h'] and 256 <= p['w'] <= 512 and p['kb'] < 200 and p['shown'] and p['kept'], p)
    ok('a new photo says “Photo updated” with Undo', p['t']['text'] == 'Photo updated' and p['t']['undo'], p['t'])
    u = await pg.evaluate(f"""(async()=>{{[...document.querySelectorAll('#toast button')].find(b=>b.textContent.trim()==='Undo').click();await new Promise(r=>setTimeout(r,300));return {{left:!!photos[{ids[0]}],img:!!document.querySelector('{sel(ids[0])} .emp-avatar img'),t:__toast().text}}}})()""")
    ok('Undo takes the photo off again', not u['left'] and not u['img'], u)
    t = await pg.evaluate(f"""(async()=>{{const dt=new DataTransfer();dt.items.add(new File(['hello'],'notes.txt',{{type:'text/plain'}}));__dv(document.querySelector('{sel(ids[1])}'),'drop',dt);await new Promise(r=>setTimeout(r,400));
      const a=__toast();(document.querySelector('#toast .toast-x')||{{click(){{}}}}).click();return {{a,saved:!!photos[{ids[1]}]}}}})()""")
    ok('a file that isn’t an image is refused in words (a text file was saved as the photo)', t['a']['role'] == 'alert' and 'isn’t an image' in t['a']['text'] and not t['saved'], t)

    # ── Entering data: the edit fields on a card ──
    n = await pg.evaluate(f"[...document.querySelectorAll('{sel(ids[0])} .edit-field')].map(i=>[i.getAttribute('aria-label')||'',i.type])")
    ok('editing: each field on a card has a name, and phone and email ask for their keyboards', len(n) == 4 and all(x[0] for x in n) and [x[1] for x in n][2:] == ['tel', 'email'], n)
    before = await pg.evaluate(f"(e=>[e.name,e.title,e.phone,e.email])(byId({ids[0]}))")
    await pg.fill(sel(ids[0]) + ' .edit-field.emp-title', 'Liaison "Nights" <i id=t505i>x</i> & more'); await pg.press(sel(ids[0]) + ' .edit-field.emp-title', 'Tab')
    await pg.fill(sel(ids[0]) + ' [data-field=email]', 'nope'); await pg.press(sel(ids[0]) + ' [data-field=email]', 'Tab'); await pg.wait_for_timeout(200)
    bad = await pg.evaluate(f"({{inv:document.querySelector('{sel(ids[0])} [data-field=email]').getAttribute('aria-invalid'),t:__toast(),saved:byId({ids[0]}).email}})")
    ok('editing: an email that isn’t one is marked and not saved, with what to enter', bad['inv'] == 'true' and bad['t']['role'] == 'alert' and 'Enter an email address' in bad['t']['text'] and bad['saved'] == before[3], bad)
    await pg.evaluate("(document.querySelector('#toast .toast-x')||{click(){}}).click()")
    await pg.fill(sel(ids[0]) + ' [data-field=phone]', '2035550142'); await pg.press(sel(ids[0]) + ' [data-field=phone]', 'Tab')
    await pg.fill(sel(ids[0]) + ' .edit-field.emp-name', ''); await pg.press(sel(ids[0]) + ' .edit-field.emp-name', 'Tab'); await pg.wait_for_timeout(200)
    nm = await pg.evaluate(f"({{v:document.querySelector('{sel(ids[0])} .edit-field.emp-name').value,t:__toast().text}})")
    ok('editing: a name can’t be emptied; the name comes back and Directory says why', nm['v'] == before[0] and 'can’t be empty' in nm['t'], nm)
    await pg.evaluate("(document.querySelector('#toast .toast-x')||{click(){}}).click();render()"); await pg.wait_for_timeout(300)
    again = await pg.evaluate(f"document.querySelector('{sel(ids[0])} .edit-field.emp-title').value")
    ok('editing: a title with a quotation mark and a “<” comes back whole (it was cut at the mark, and saved cut)', again == 'Liaison "Nights" <i id=t505i>x</i> & more', again)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(600)
    after = await pg.evaluate(f"(e=>[e.name,e.title,e.phone,e.email])(byId({ids[0]}))")
    ok('Done editing saves the title as typed, the phone number formatted, and keeps the name and the old email', after == [before[0], 'Liaison "Nights" <i id=t505i>x</i> & more', '(203) 555-0142', before[3]], after)
    await pg.evaluate(f"(()=>{{const e=byId({ids[0]});e.name='Al <b id=t505b>exa</b>';e.dept='<em id=t505d>d</em>';e.bio='<u id=t505u>bio</u>';e.specialty='<s id=t505s>s</s>';e.email='a<x id=t505e>@vca.com';render();openDrawer({ids[0]})}})()"); await pg.wait_for_timeout(700)
    mk = await pg.evaluate(f"({{run:['t505i','t505b','t505d','t505u','t505s','t505e'].filter(i=>document.getElementById(i)),card:document.querySelector('{sel(ids[0])} .emp-open').textContent,hero:document.querySelector('#drawer .drawer-name').textContent,bio:(document.querySelector('#drawer .drawer-bio')||{{}}).textContent}})")
    ok('typed text is shown as typed on a card and in a profile, never drawn as markup', mk['run'] == [] and mk['card'] == 'Al <b id=t505b>exa</b>' and mk['hero'] == mk['card'] and mk['bio'] == '<u id=t505u>bio</u>', mk)
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)

    # ── Entering data: Add team member ──
    await pg.evaluate("enterDirEdit();openAddModal()"); await pg.wait_for_timeout(500)
    f = await pg.evaluate("""(()=>{const fs=[...document.querySelectorAll('.add-modal input,.add-modal select,.add-modal textarea')];const b=document.getElementById('n505Add');
      return {n:fs.length,named:fs.filter(e=>e.labels&&e.labels.length&&e.labels[0].textContent.trim()).length,phone:document.getElementById('f-phone').type,ext:document.getElementById('f-ext').inputMode,wait:b&&b.getAttribute('aria-disabled'),staff:document.querySelectorAll('#n505Staff option').length}})()""")
    ok('Add team member: every field’s label is tied to it, and phone and extension ask for their keyboards', f['n'] == 12 and f['named'] == 12 and f['phone'] == 'tel' and f['ext'] == 'numeric', f)
    ok('Add team member: Reports to offers the people in the directory, and still takes typing', f['staff'] >= 90, f['staff'])
    await pg.type('#f-firstName', 'Riley'); mid = await pg.evaluate("document.getElementById('n505Add').getAttribute('aria-disabled')")
    await pg.type('#f-lastName', "O'Hara T505"); await pg.wait_for_timeout(150)
    sg = await pg.evaluate("({v:document.getElementById('f-email').value,hint:(document.getElementById('f-email-hint')||{}).textContent||'',d:document.getElementById('f-email').getAttribute('aria-describedby')})")
    ok('Add contact waits for a name, then is ready', f['wait'] == 'true' and mid is None, [f['wait'], mid])
    ok('the usual email is suggested in the field, where it can be seen and changed (an address was made up after saving)', sg['v'] == 'Riley.OHaraT@vca.com' and 'Suggested from the name' in sg['hint'] and sg['d'] == 'f-email-hint', sg)
    await pg.fill('#f-email', 'riley at vca'); await pg.press('#f-email', 'Tab'); await pg.wait_for_timeout(150)
    await pg.fill('#f-phone', '12'); await pg.fill('#f-ext', '455'); await pg.press('#f-ext', 'Enter'); await pg.wait_for_timeout(300)
    v = await pg.evaluate("({open:document.getElementById('addModalOverlay').classList.contains('show'),email:[document.getElementById('f-email').getAttribute('aria-invalid'),(document.getElementById('f-email-err')||{}).textContent||''],phone:[document.getElementById('f-phone').getAttribute('aria-invalid'),(document.getElementById('f-phone-err')||{}).textContent||''],focus:document.activeElement.id,added:EMPLOYEES.some(e=>/T505/.test(e.name))})")
    ok('a wrong email is marked when the field is left, and Return doesn’t add until it and the phone number are right; the cursor goes to the first one', v['open'] and not v['added'] and v['email'][0] == 'true' and 'Enter an email address' in v['email'][1] and v['phone'][0] == 'true' and '10-digit' in v['phone'][1] and v['focus'] == 'f-phone', v)
    await pg.fill('#f-phone', '2035550142'); await pg.fill('#f-email', ''); await pg.fill('#f-reportsTo', 'Joe Beck'); await pg.press('#f-reportsTo', 'Enter'); await pg.wait_for_timeout(500)
    sv = await pg.evaluate("(()=>{const e=EMPLOYEES.find(e=>/T505/.test(e.name));return {open:document.getElementById('addModalOverlay').classList.contains('show'),e:e&&[e.name,e.ext,e.phone,e.email,e.reportsTo],t:__toast().text}})()")
    ok('Return adds the person: the extension is kept (it was thrown away), the phone number is formatted, and an empty email stays empty', (not sv['open']) and sv['e'] == ["Riley O'Hara T505", '455', '(203) 555-0142', '', 'Joe Beck'] and 'added to the directory' in sv['t'], sv)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(400)
    ok('no page errors', not errs, errs[:2]); await ctx.close()

    # ── iPhone: the form and a card ──
    ctx, pg, errs = await dir505(br, vp=(390, 844), touch=True)
    await pg.evaluate("enterDirEdit();openAddModal()"); await pg.wait_for_timeout(500)
    await pg.fill('#f-firstName', 'A'); await pg.fill('#f-email', 'x'); await pg.evaluate("document.getElementById('f-email').blur()"); await pg.wait_for_timeout(200)
    ph = await pg.evaluate("(()=>{const m=document.querySelector('.add-modal'),e=document.getElementById('f-email-err');const r=e&&e.getBoundingClientRect(),mr=m.getBoundingClientRect();return {err:!!e,inside:!!r&&r.left>=mr.left-1&&r.right<=mr.right+1,fs:e?parseFloat(getComputedStyle(e).fontSize):0,side:document.documentElement.scrollWidth-document.documentElement.clientWidth}})()")
    ok('iPhone: a field’s message sits under its field at 12 pt, inside the sheet', ph['err'] and ph['inside'] and ph['fs'] >= 12 and ph['side'] <= 0, ph)
    ok('no page errors (iPhone)', not errs, errs[:2]); await ctx.close()
