"""SGVP — the n545 build's own checks (Dec 13 2026): HIG Collaboration and sharing, Drag and drop, Entering data. Assets left out.
Anyone could drag Mentors' cards (an accidental drag reordered the list, said "Order saved", and couldn't be undone); the profile's
updates moved only by dragging with a mouse; the update and time-off forms reported a missing title or date in a passing message,
accepted an end date before the start and a time like "abc", and took one intern's audience as a typed code."""
from core import *
from helpers import *

INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
PROF = 'sgvp/interns/kristi-wenger/'


async def page(br, path, user=ADMIN, vp=(1440, 900), touch=False):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, touch=touch)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s545', title='n545 · SGVP · Drag and drop, Entering data: Mentors reorders only while editing, with buttons and Undo; updates move without dragging; forms check as you go',
         apps=['sgvp'], topics=['dragdrop', 'entering-data'], engines=('chromium', 'webkit'))
async def s_s545(br):
    errs = []
    # 1. the update form
    ctx, pg, e = await page(br, PROF)
    r = await pg.evaluate("""(async()=>{const o={},w=()=>new Promise(r=>setTimeout(r,150)),$=id=>document.getElementById(id);fxOpen();await w();
      o.off=[$('fxPub').disabled,$('fxDraft').disabled];const t=$('fxT');t.value='Orientation';t.dispatchEvent(new Event('input'));o.on=[$('fxPub').disabled,$('fxDraft').disabled];
      const tm=$('fxTime');const times=[];for(const v of ['1415','2:15pm','9 am','12:30 AM']){tm.value=v;tm.dispatchEvent(new Event('blur'));times.push(tm.value)}o.times=times;
      tm.value='abc';tm.dispatchEvent(new Event('blur'));const er=$('fxTime-err');o.bad=[er&&er.textContent,er&&getComputedStyle(er).display,tm.getAttribute('aria-invalid'),(tm.getAttribute('aria-describedby')||'').includes('fxTime-err'),$('fxPub').disabled];
      t.value='';t.dispatchEvent(new Event('input'));o.title=[($('fxT-err')||{}).textContent,t.getAttribute('aria-invalid')];
      $('fxAud').value='intern';fxAudChanged();const s=$('pvxAudPick');o.pick=[!s.hidden,$('fxAudId').hidden,[...s.options].map(x=>x.textContent).slice(1),document.querySelector('label[for="pvxAudPick"]')?1:0];
      s.value='marissa-peck';s.dispatchEvent(new Event('change'));o.aud=$('fxAudId').value;
      $('fxAud').value='rotation';fxAudChanged();o.rot=[$('fxAudId').hidden,$('fxAudId').getAttribute('list'),[...document.querySelectorAll('#pvxSvcList option')].length];
      fxClose();return o})()""")
    ok('Entering data · Publish and Save as draft stay unavailable until the update has a title', r['off'] == [True, True] and r['on'] == [False, False], r)
    ok('Entering data · a time is read as written: 1415, 2:15pm, 9 am, 12:30 AM become 2:15 PM, 2:15 PM, 9:00 AM, 12:30 AM', r['times'] == ['2:15 PM', '2:15 PM', '9:00 AM', '12:30 AM'], r['times'])
    ok('Entering data · a time like “abc” is said beside the field (tied to it, marked invalid) and Publish waits; an emptied title says so beside it',
       r['bad'][0] == 'Use a time like 2:15 PM.' and r['bad'][1] != 'none' and r['bad'][2] == 'true' and r['bad'][3] and r['bad'][4]
       and r['title'] == ['Enter a title for the update.', 'true'], [r['bad'], r['title']])
    ok('Entering data · one intern is chosen from the class list (it was a typed code like “benjamin-kerns”); a rotation is suggested from the services',
       r['pick'][0] and r['pick'][1] and r['pick'][2] == ['Alexa Vander Ploeg', 'Benjamin Kerns', 'Jordan Hanson', 'Kristi Wenger', 'Marissa Peck', 'Rachel Eberle', 'Sarah Herron']
       and r['pick'][3] == 1 and r['aud'] == 'marissa-peck' and r['rot'] == [False, 'pvxSvcList', 7], r)
    # 2. the time-off form
    r = await pg.evaluate("""(async()=>{const o={},$=id=>document.getElementById(id);toOpen();await new Promise(r=>setTimeout(r,150));
      o.off=$('toSaveBtn').disabled;const s=$('toStart'),e=$('toEnd');s.value='2027-01-10';s.dispatchEvent(new Event('change'));o.on=$('toSaveBtn').disabled;o.min=e.min;
      e.value='2027-01-05';e.dispatchEvent(new Event('change'));o.err=[($('toEnd-err')||{}).textContent,e.getAttribute('aria-invalid'),$('toSaveBtn').disabled];
      const n=toLoad().length;toSave();o.saved=toLoad().length-n;e.value='2027-01-12';e.dispatchEvent(new Event('change'));o.fixed=[$('toSaveBtn').disabled,e.getAttribute('aria-invalid')];return o})()""")
    ok('Entering data · Add request waits for the requested date; the end date can’t be before it (min set, said beside the field, nothing saved)',
       r['off'] and not r['on'] and r['min'] == '2027-01-10' and r['err'] == ['The end date can’t be before the requested date.', 'true', True] and r['saved'] == 0 and r['fixed'] == [False, None], r)
    # 3. updates move without dragging
    r = await pg.evaluate("""(async()=>{const d=FEED_SEED[0].event_date;FEED_CACHE=[Object.assign({},FEED_SEED[0],{id:'a1',title:'First',event_date:d,sort_order:0}),Object.assign({},FEED_SEED[0],{id:'a2',title:'Second',event_date:d,sort_order:1})];
      renderFeed();if(!FA_EDITING)faToggleEdit();await new Promise(r=>setTimeout(r,200));
      const g=[...document.querySelectorAll('#annList .feed-group')].find(g=>g.querySelectorAll('.feed-row').length===2);const t=()=>[...g.querySelectorAll('.feed-title')].map(x=>x.textContent);
      const before=t();const dn=g.querySelector('.feed-row .pvx-mv-dn');const lab=dn.getAttribute('aria-label');const up0=g.querySelector('.feed-row .pvx-mv-up').disabled;
      dn.click();await new Promise(r=>setTimeout(r,200));return {before,after:t(),lab,up0,focus:document.activeElement&&document.activeElement.className}})()""")
    ok('Drag and drop · each update has Move up / Move down while editing (named for the update); the first can’t move up; Move down reorders',
       r['before'] == ['First', 'Second'] and r['after'] == ['Second', 'First'] and r['lab'] == 'Move “First” down' and r['up0'], r)
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, PROF, vp=(820, 1180), touch=True)
    r = await pg.evaluate("""(async()=>{FEED_CACHE=FEED_SEED.slice();renderFeed();if(!FA_EDITING)faToggleEdit();await new Promise(r=>setTimeout(r,200));const t=document.querySelector('#annList .fr-tools');return t?getComputedStyle(t).opacity:null})()""")
    ok('Drag and drop · on an iPad the update tools show without hovering', r == '1', r)
    errs += e; await ctx.close()
    # 4. Mentors
    ctx, pg, e = await page(br, 'sgvp/mentors/', user=INTERN)
    r = await pg.evaluate("""(()=>{const g=document.getElementById('pairsGrid');return [[...g.children].every(x=>x.getAttribute('draggable')==='false'),getComputedStyle(g.children[0].querySelector('.drag-handle')).display,document.querySelectorAll('.pvx-mvbar').length&&getComputedStyle(document.querySelector('.pvx-mvbar')).display]})()""")
    ok('Drag and drop · a visitor can’t reorder Mentors (no dragging, no handle, no move buttons)', r[0] and r[1] == 'none' and r[2] == 'none', r)
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/mentors/')
    r = await pg.evaluate("""(async()=>{const g=document.getElementById('pairsGrid'),ids=()=>[...g.children].map(x=>x.id),w=()=>new Promise(r=>setTimeout(r,200));
      window.__pvxIsAdmin=true;enterEdit();await w();const o={drag:g.children[0].getAttribute('draggable')};const b=ids();
      const l=g.children[0].querySelector('.pvx-mv-l'),r=g.children[0].querySelector('.pvx-mv-r');o.l=[l.disabled,r.getAttribute('aria-label')];
      r.click();await w();o.moved=ids()[1]===b[0];o.saved=JSON.parse(localStorage.getItem('mentor_order')||'[]')[1]===b[0].replace('pair-','');
      const u=document.getElementById('pvxUndoBar')||document.getElementById('pvxUndo');   /* n553: the page's one undo bar */o.bar=[u.classList.contains('on'),u.textContent.replace(/\\s+/g,' ').trim(),u.getAttribute('role')];
      u.querySelector('button').click();await w();o.back=ids().join()===b.join();
      const dt=new DataTransfer();g.children[0].dispatchEvent(new DragEvent('dragstart',{dataTransfer:dt,bubbles:true}));g.children[2].dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
      g.children[0].dispatchEvent(new DragEvent('dragend',{dataTransfer:dt,bubbles:true}));await w();o.drop=[ids().join()!==b.join(),u.classList.contains('on')];
      exitEdit();await w();o.after=g.children[0].getAttribute('draggable');return o})()""")
    ok('Drag and drop · the coordinator reorders Mentors only while editing: Move earlier / Move later (named), saved, and every move (buttons or drag) offers Undo',
       r['drag'] == 'true' and r['l'][0] and r['l'][1].startswith('Move ') and r['l'][1].endswith(' later') and r['moved'] and r['saved']
       and r['bar'][0] is True and r['bar'][1] in ('Order changed.Undo', 'Order changedUndo') and r['bar'][2] == 'status' and r['back'] and r['drop'] == [True, True] and r['after'] == 'false', r)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:4])
