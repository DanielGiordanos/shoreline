"""Pravix Command Center — Pulse: overdue treatments (cc17, Dec 11 2026).
Daniel, of the list of what else Pravix could put on Pulse: "Add 1 - 3" (2 and 3 were built in cc16; he confirmed the first):
"Overdue treatments (Treatment Sheets). Treatments due and not marked done, by ward, with the oldest first."
cc17         cc13's hospital at 3:00 pm, Tuesday Dec 8 2026, with orders on four open sheets: slots charted in the digest and in
             the marks, one moved later, one held because the patient is in surgery, one pushed to the end of a finished surgery,
             ones before admission, as-needed and discontinued orders; the count by ward and the patients, oldest first; nothing
             overdue; not shown rewound or on the wall; nothing written.
cc17-layout  both appearances at desk and phone size.
No rule changed: the orders, the digest and the marks are on the sheets Pulse already reads."""
import os
from core import ok, section
from command_cc1 import cc, wait, opened, SCAN, TAPS
from command_cc4 import CLOCK
from command_cc13 import SEED13, READY13

SEED17 = """(function(){ if(window.top!==window) return;
 function I(h,m,d){ return new Date(2026,11,d||8,h,m||0).toISOString(); }
 var F=window.__fs;
 Object.assign(F['sheets/s1'],{digest:{dk:'20261208',done:{'a2_540':1},vit:{}},marks:{'20261208_a5_720':{status:'completed',at:I(12,5)}},orders:{
   a1:{id:'a1',name:'Cefazolin',freq:'q8h',start:6,start_at:I(6,0,7)},
   a2:{id:'a2',name:'Temperature',freq:'q4h',start:9,start_at:I(9,0)},
   a3:{id:'a3',name:'Walk',freq:'PRN',start:9,start_at:I(9,0)},
   a4:{id:'a4',name:'Stopped drug',freq:'q1h',start:9,start_at:I(9,0),dc:true},
   a5:{id:'a5',name:'Radiographs',freq:'Once',start:12,start_at:I(12,0)},
   a6:{id:'a6',name:'Gabapentin',freq:'q12h',start:10,start_at:I(10,0),moves:{'20261208_600':990}},
   a7:{id:'a7',name:'Draft order',freq:'q1h',start:9,start_at:I(9,0),draft:true},
   a8:{id:'a8',name:'Fluids',freq:'Continuous',start:9,start_at:I(9,0),cont:true}}});
 Object.assign(F['sheets/s2'],{orders:{c1:{id:'c1',name:'Pain score',freq:'q1h',start:13,start_at:I(13,0)}}});
 Object.assign(F['sheets/s3'],{digest:{dk:'20261208',done:{'b1_540':1},vit:{}},orders:{b1:{id:'b1',name:'Fluids check',freq:'q2h',start:9,start_at:I(9,0)}}});
 Object.assign(F['sheets/s5'],{orders:{d1:{id:'d1',name:'Pre-op bloodwork',freq:'Once',start:10,start_at:I(10,0)}}});
 F['sheets/s6'].orders={z1:{id:'z1',name:'Closed sheet',freq:'q1h',start:9,start_at:I(9,0)}};
 F['sheets/s7'].orders={z2:{id:'z2',name:'Another hospital',freq:'q1h',start:9,start_at:I(9,0)}};
})();"""
READY17 = "!!document.getElementById('ccFloorDue') && !!document.getElementById('ccFloorOR')"
ROWS = "[...document.querySelectorAll('#ccFloorDueList li')].map(li=>[li.className.includes('is-over')?'over':'',li.querySelector('.cc-fl-duen').textContent,li.querySelector('.cc-fl-who b').textContent,li.querySelector('.cc-fl-who small').textContent,li.querySelector('.cc-fl-when b').textContent,li.querySelector('.cc-fl-when small').textContent].join('|'))"


@section(id='cc17', title='Command Center · Pulse: overdue treatments, counted as the Treatment Sheets board counts them, by ward and oldest first',
         apps=['command'], topics=['behaviour', 'data', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc17(br):
    c, p, e = await cc(br, extra=CLOCK + SEED13 + SEED17, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY17, 8000)
    ok('Overdue treatments: how many, on how many patients, and how many are over two hours late',
       await p.evaluate("document.getElementById('ccFloorDueSum').textContent") == '5 treatments on 3 patients, 4 over 2 hours late', await p.evaluate("document.getElementById('ccFloorDueSum').textContent"))
    wards = await p.evaluate("[...document.querySelectorAll('#ccFloorDueWards > div')].map(d=>d.dataset.ward+'|'+d.querySelector('dd b').textContent+'|'+d.querySelector('dd small').textContent)")
    ok('…by ward, the most first, with how late the oldest is', wards == ['ICU|2|oldest 2 h late', 'Wards|2|oldest 4 h late', 'Outpatients|1|oldest 5 h late'], wards)
    rows = await p.evaluate(ROWS)
    ok('…and the patients, oldest first: the count, the ward, the doctor, which treatments, how long ago the oldest was due',
       rows == ['over|1|Gus Patel|Outpatients · Pre-op bloodwork|5 h 0 min|oldest was due 10:00 AM',
                'over|2|Duke Ramos|Wards · Dr. Reed · Fluids check ×2|4 h 0 min|oldest was due 11:00 AM',
                'over|2|Pippa Novak|ICU · Dr. Shah · Temperature, Cefazolin|2 h 0 min|oldest was due 1:00 PM'], rows)
    core = await p.evaluate("""(()=>{const x=ccFloorCore.overdue(Object.keys(__fs).filter(k=>k.indexOf('sheets/')===0).map(k=>Object.assign({_id:k.slice(7)},__fs[k])).filter(s=>s.tenant_id==='shoreline'),Date.now());
      const of=id=>(x.rows.find(r=>r.id===id)||{items:[]}).items.map(i=>i.name+'@'+new Date(i.at).getHours()+':'+('0'+new Date(i.at).getMinutes()).slice(-2));return {checked:x.checked,s1:of('s1'),s2:of('s2'),s3:of('s3')}})()""")
    ok('What is not counted: charted in the digest or the marks, before admission, as needed, discontinued, a draft, continuous, moved to later, the slot due now, a closed sheet',
       core['checked'] == 4 and core['s1'] == ['Temperature@13:00', 'Cefazolin@14:00'] and core['s3'] == ['Fluids check@11:00', 'Fluids check@13:00'], core)
    ok('A patient in surgery has nothing overdue: the sheet holds those treatments', core['s2'] == [], core)
    held = await p.evaluate("""(()=>{const s=JSON.parse(JSON.stringify(__fs['sheets/s1']));s._id='s1';s.digest={dk:'20261208',done:{},vit:{}};const x=ccFloorCore.overdue([s],Date.now());
      return x.rows[0].items.map(i=>i.name+'@'+new Date(i.at).getHours()+':'+('0'+new Date(i.at).getMinutes()).slice(-2))})()""")
    ok('A slot that fell inside a finished surgery is due when the patient left the room', held == ['Temperature@10:10', 'Temperature@13:00', 'Cefazolin@14:00'], held)
    ok('The minutes keep counting', await p.evaluate("(()=>{const b=document.querySelector('#ccFloorDueList li .cc-fl-when b');return b.getAttribute('data-since')===String(new Date(2026,11,8,10,0).getTime())})()"))
    await p.click('#ccPulseDayRw'); await wait(p, "!!document.getElementById('ccFloorRwNote')", 3000)
    ok('Rewound, the card is off the page and the note says so', await p.evaluate("!document.getElementById('ccFloorDue') && /overdue treatments/.test(document.getElementById('ccFloorRwNote').textContent)"))
    await p.keyboard.press('Escape'); await wait(p, "!!document.getElementById('ccFloorDue')", 3000)
    await p.evaluate("(()=>{['s1','s3','s5'].forEach(k=>{delete __fs['sheets/'+k].orders});window.__fsPush&&window.__fsPush()})()")
    none = await p.evaluate("(()=>{const ss=Object.keys(__fs).filter(k=>k.indexOf('sheets/')===0).map(k=>Object.assign({_id:k.slice(7)},__fs[k])).filter(s=>s.tenant_id==='shoreline');const x=ccFloorCore.overdue(ss,Date.now());return [x.total,x.checked,x.rows.length]})()")
    ok('With nothing overdue the figures are zero', none == [0, 1, 0], none)
    ok('Nothing was written', await p.evaluate("window.__fsLog.length") == 0, await p.evaluate("window.__fsLog"))
    ok('No script failed', e == [], e)
    await c.close()
    c, p, e = await cc(br, extra=CLOCK + SEED13, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY17, 8000)
    ok('A hospital with no orders on its sheets says so', await p.evaluate("(document.getElementById('ccFloorDueNone')||{}).textContent") == 'No open treatment sheets.' and not await p.evaluate("!!document.getElementById('ccFloorDueList')"),
       await p.evaluate("(document.getElementById('ccFloorDueNone')||{}).textContent"))
    await c.close()
    c, p, e = await cc(br, extra=CLOCK + SEED13 + SEED17, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY17, 8000)
    await p.click('#ccWallBtn'); await wait(p, "document.documentElement.classList.contains('cc-wall')", 4000); await p.wait_for_timeout(400)
    ok('The wall keeps to its tiles: the card is not on it', await p.evaluate("document.documentElement.classList.contains('cc-wall') && !document.getElementById('ccFloorDue')"))
    await c.close()


@section(id='cc17-layout', title='Command Center · Pulse, cc17: overdue treatments in both appearances at desk and phone size',
         apps=['command'], topics=['layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc17_layout(br):
    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED13 + SEED17, path='#pulse')
        await opened(p); await wait(p, READY13, 12000); await wait(p, READY17, 8000)
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccFloorDue, #ccFloorDue *')"))
        fit = await p.evaluate("(()=>{const r=document.getElementById('ccFloorDue').getBoundingClientRect();return {inside:r.left>=0&&r.right<=innerWidth+1,sw:document.documentElement.scrollWidth<=innerWidth+1,clip:[...document.querySelectorAll('#ccFloorDue .cc-fl-when b, #ccFloorDue dt')].filter(x=>x.scrollWidth>x.clientWidth+1).length}})()")
        await p.wait_for_timeout(1500)      # the eight weeks of history arrive a moment later and repaint the page once
        await p.locator('#ccFloorDue').screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc17-due-{name}.png'))
        ok(f'{name}: the card fits, nothing is cut off, the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True, 'clip': 0} and s['low'] == [] and s['small'] == [], [fit, s['low'][:4], s['small'][:4]])
        ok(f'{name}: no script failed', e == [], e)
        await c.close()
