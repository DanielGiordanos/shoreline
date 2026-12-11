"""Pravix Command Center — Pulse: stock running low (Kura) and interns on today (the graduate program) (cc19, Dec 11 2026).
Daniel, of the two Pulse ideas left: "Do the last two".
cc19         cc13's hospital at 3:00 pm, Tuesday Dec 8 2026. Stock: what Kura last saved (out of stock first, critical marked,
             when it was saved), saved long ago, not saved yet, refused; and Kura's own summary (kura/src/web/pulse-summary.js)
             from its low-stock list. Interns: the block today falls in, each intern's service from the grid an admin last saved
             (a move, an LIU student), approved time off (a pending request isn't), today's ER shifts from the intern schedule; the
             published plan when the saved grid can't be read; command/program.js still matching the SGVP page. Not rewound, not
             on the wall; nothing written.
cc19-layout  both appearances at desk and phone size.
No rule changed: the owner (Kura's own account) may read kura/{hospital}/meta; staff may read curriculum/*; sched_months is
public. Kura now writes kura/{hospital}/meta/pulse, which its rule already allows."""
import os, subprocess, sys
from core import ok, section
from command_cc1 import cc, wait, opened, SCAN, TAPS
from command_cc4 import CLOCK
from command_cc13 import SEED13, READY13

KURA19 = """(function(){ if(window.top!==window) return;
 function I(h,m,d){ return new Date(2026,11,d||8,h,m||0).toISOString(); }
 window.__fs['kura/shoreline/meta/pulse']={v:1,seq:42,at:I(14,40),count:2,out:1,critical:1,low:[
   {item:'Maropitant 10 mg/mL',location:'Pharmacy',unit:'mL',available:0,reorder_point:20,minimum:null,out:true,critical:false},
   {item:'Cefazolin 1 g',location:'Pharmacy',unit:'vials',available:3,reorder_point:10,minimum:5,out:false,critical:true}]};
})();"""
PROG19 = """(function(){ if(window.top!==window) return; var w=setInterval(function(){ if(!window.ccProgram) return; clearInterval(w);
 var G=JSON.parse(JSON.stringify(ccProgram.grid)); G.im['2026-11-23']='SH|LIU'; G.onco['2026-11-23']=''; G.gp['2026-11-23']='KW';
 var F=window.__fs; F['curriculum/grid']={gridByDate:G,updatedAt:'2026-12-01T12:00:00Z',updatedBy:'admin'};
 F['curriculum/timeoff']={entries:[{id:'t1',k:'AV',type:'vacation',start:'2026-12-07',end:'2026-12-11',hours:40,status:'approved'},{id:'t2',k:'BK',type:'ce',start:'2026-12-08',end:'2026-12-08',hours:8,status:'pending'}]};
 F['curriculum/holidays']={off:{'2026-12-25':['JH','RE']}};
 F['sched_months/2026_11']={days:{'8':{note:'',lines:['7AM–6PM  ·  MP','12PM–12AM  ·  JH & RE']},'9':{note:'',lines:['7AM–6PM  ·  SH']}}};
},1); })();"""
READY19 = "!!document.getElementById('ccFloorStockList') && !!document.getElementById('ccFloorInternsList')"
ROWS = "(id)=>[...document.querySelectorAll('#'+id+' li')].map(li=>[li.className.includes('is-over')?'over':'',...[...li.children].map(c=>[...c.children].map(x=>x.textContent).join('|'))].join('|'))"


@section(id='cc19', title='Command Center · Pulse: stock running low from Kura, and interns on today from the graduate program',
         apps=['command'], topics=['behaviour', 'data', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc19(br):
    r = subprocess.run([sys.executable, '_ci/program_from_sgvp.py', '.', '--check'], capture_output=True, text=True)
    ok('command/program.js still matches the program on the SGVP page', r.returncode == 0, r.stdout + r.stderr)

    c, p, e = await cc(br, extra=CLOCK + SEED13 + KURA19 + PROG19, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY19, 8000)
    # stock
    ok('Stock: how many items are low and how many are out', await p.evaluate("document.getElementById('ccFloorStockSum').textContent") == '2 items low, 1 out')
    rows = await p.evaluate(ROWS, 'ccFloorStockList')
    ok('…out of stock first, where it is kept, its reorder point, a critical item marked, what is on hand',
       rows == ['over|Maropitant 10 mg/mL|Pharmacy · reorder at 20|Out|none on hand', '|Cefazolin 1 g|Pharmacy · reorder at 10 · critical|3 vials|on hand'], rows)
    ok('…and when Kura saved it', 'As Kura saw it at 2:40 PM. It updates whenever Kura is open.' in await p.evaluate("document.getElementById('ccFloorStock').textContent"))
    summ = await p.evaluate("""import('/kura/src/web/pulse-summary.js').then(m=>{const s=m.pulseSummary([{item:'Cefazolin 1 g',location:'Pharmacy',unit:'vials',available:3,reorder_point:10,minimum:5,target:30,out:false,critical:true,suggestion:'Order 30',key:'x'},
      {item:'Maropitant 10 mg/mL',location:'Pharmacy',unit:'mL',available:'0',reorder_point:20,out:true},{item:''}]);return s})""")
    ok('Kura’s own summary: out of stock first, only stock fields (no suggestion, no ids), numbers as numbers',
       summ == {'v': 1, 'count': 2, 'out': 1, 'critical': 1, 'low': [
           {'item': 'Maropitant 10 mg/mL', 'location': 'Pharmacy', 'unit': 'mL', 'available': 0, 'reorder_point': 20, 'minimum': None, 'out': True, 'critical': False},
           {'item': 'Cefazolin 1 g', 'location': 'Pharmacy', 'unit': 'vials', 'available': 3, 'reorder_point': 10, 'minimum': 5, 'out': False, 'critical': True}]}, summ)
    # interns
    ok('Interns: the block today falls in, how many are on and off', await p.evaluate("document.getElementById('ccFloorInternsSum').textContent") == 'Block Nov 23 – Jan 3: 6 interns on, 1 off')
    rows = await p.evaluate(ROWS, 'ccFloorInternsList')
    ok('…each intern’s rotation from the grid an admin last saved (Kristi moved to General Practice), today’s ER shifts, and the one on approved vacation last; a pending request changes nothing',
       rows == ['|Marissa Peck|Emergency Medicine I|7 AM – 6 PM|ER shift today', '|Jordan Hanson|Emergency Medicine II|12 PM – 12 AM|ER shift today', '|Rachel Eberle|Emergency Medicine II|12 PM – 12 AM|ER shift today',
                '|Sarah Herron|Internal Medicine|On|July group', '|Benjamin Kerns|Surgery|On|July group', '|Kristi Wenger|General Practice|On|July group', '|Alexa Vander Ploeg|Neurology|Off|Vacation'], rows)
    ok('…and an LIU student on a service is said, not listed as an intern', 'An LIU student is on Internal Medicine this block.' in await p.evaluate("document.getElementById('ccFloorInterns').textContent"))
    core = await p.evaluate("""(()=>{const F=ccFloorCore,P=ccProgram,at=(y,m,d)=>new Date(y,m,d,10).getTime();
      const one=(t,off)=>F.interns(P,null,[],off||{},{},t).rows.filter(r=>r.k==='JH').map(r=>r.what+'|'+r.off)[0]||'not in the program';
      return {orient:one(at(2026,1,24)),shadow:F.interns(P,null,[],{},{},at(2026,5,23)).rows.filter(r=>r.k==='SH').map(r=>r.what)[0],xmas:one(at(2026,11,25),{'2026-12-25':['JH']}),after:one(at(2027,2,1))}})()""")
    ok('The program’s own calendar: orientation and shadow rotations by start group, a holiday picked off, and an intern past the end of their term is not listed',
       core == {'orient': 'Orientation|', 'shadow': 'Shadow rotations', 'xmas': 'Emergency Medicine II|Christmas', 'after': 'not in the program'}, core)
    await p.click('#ccPulseDayRw'); await wait(p, "!!document.getElementById('ccFloorRwNote')", 3000)
    ok('Rewound, both cards are off the page and the note says so', await p.evaluate("!document.getElementById('ccFloorStock') && !document.getElementById('ccFloorInterns') && /stock, interns/.test(document.getElementById('ccFloorRwNote').textContent)"))
    await p.keyboard.press('Escape'); await wait(p, "!!document.getElementById('ccFloorStock')", 3000)
    ok('Nothing was written', await p.evaluate("window.__fsLog.length") == 0, await p.evaluate("window.__fsLog"))
    ok('No script failed', e == [], e)
    await c.close()

    # Kura saved long ago; the grid can't be read (the published plan is used, and the card says so)
    old = KURA19.replace("at:I(14,40)", "at:I(9,15,6)")
    deny = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
 db.collection=function(n){ var q=col.call(db,n); if(n!=='curriculum') return q; var d0=q.doc; q.doc=function(id){ var d=d0.call(q,id); if(id==='grid') d.onSnapshot=function(okf,err){ setTimeout(function(){ err({code:'permission-denied'}); },0); return function(){}; }; return d; }; return q; }; })();"""
    c, p, e = await cc(br, extra=CLOCK + SEED13 + old + PROG19 + deny, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY19, 8000); await p.wait_for_timeout(300)
    t = await p.evaluate("({at:document.getElementById('ccFloorStockAt').textContent,fail:(document.getElementById('ccFloorInternsFail')||{}).textContent,kw:document.querySelector('#ccFloorInternsList [data-intern=KW] small').textContent,banner:!!document.getElementById('ccFloorFail')})")
    ok('Saved long ago, the stock says when; the grid refused, the interns card uses the published plan and says so; no banner',
       t == {'at': 'Kura last saved this on Sunday, Dec 6 at 9:15 AM. It updates whenever Kura is open.', 'fail': 'The program’s latest moves couldn’t be read, so this is the block plan as published on the SGVP page; time off may be missing.', 'kw': 'Oncology', 'banner': False}, t)
    await c.close()

    # Kura never saved one, then Kura refused
    c, p, e = await cc(br, extra=CLOCK + SEED13 + PROG19, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, "!!document.getElementById('ccFloorStockNo')", 8000)
    ok('Before Kura has saved anything, the card says it will the next time Kura is open', await p.evaluate("document.getElementById('ccFloorStockNo').textContent") == 'Kura hasn’t saved what is running low yet. It does the next time Kura is open.')
    await c.close()
    refuse = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
 db.collection=function(n){ var q=col.call(db,n); if(n!=='kura') return q; var d0=q.doc; q.doc=function(id){ var d=d0.call(q,id), c0=d.collection; d.collection=function(m){ var qq=c0.call(d,m), dd0=qq.doc; qq.doc=function(i){ var x=dd0.call(qq,i); x.onSnapshot=function(okf,err){ setTimeout(function(){ err({code:'permission-denied'}); },0); return function(){}; }; return x; }; return qq; }; return d; }; return q; }; })();"""
    c, p, e = await cc(br, extra=CLOCK + SEED13 + KURA19 + PROG19 + refuse, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, "!!document.getElementById('ccFloorStockNo')", 8000)
    ok('Refused, the card says Kura lets in only its own list', await p.evaluate("document.getElementById('ccFloorStockNo').textContent") == 'Pravix refused to show Kura’s stock: Kura lets in only the accounts on its own list.')
    await c.close()

    c, p, e = await cc(br, extra=CLOCK + SEED13 + KURA19 + PROG19, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY19, 8000)
    await p.click('#ccWallBtn'); await wait(p, "document.documentElement.classList.contains('cc-wall')", 4000); await p.wait_for_timeout(400)
    ok('The wall keeps to its tiles: neither card is on it', await p.evaluate("!document.getElementById('ccFloorStock') && !document.getElementById('ccFloorInterns')"))
    await c.close()


@section(id='cc19-layout', title='Command Center · Pulse, cc19: stock and interns in both appearances at desk and phone size',
         apps=['command'], topics=['layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc19_layout(br):
    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED13 + KURA19 + PROG19, path='#pulse')
        await opened(p); await wait(p, READY13, 12000); await wait(p, READY19, 8000)
        await p.wait_for_timeout(1500)      # the eight weeks of history arrive a moment later and repaint the page once
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccFloorRow6, #ccFloorRow6 *')"))
        fit = await p.evaluate("(()=>{const r=[...document.querySelectorAll('#ccFloorRow6 > *')].map(e=>e.getBoundingClientRect());return {inside:r.every(b=>b.left>=0&&b.right<=innerWidth+1),sw:document.documentElement.scrollWidth<=innerWidth+1,clip:[...document.querySelectorAll('#ccFloorRow6 .cc-fl-when b, #ccFloorRow6 .cc-fl-who b')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent)}})()")
        await p.locator('#ccFloorRow6').screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc19-row6-{name}.png'))
        ok(f'{name}: the cards fit, nothing is cut off, the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True, 'clip': []} and s['low'] == [] and s['small'] == [], [fit, s['low'][:4], s['small'][:4]])
        ok(f'{name}: no script failed', e == [], e)
        await c.close()
