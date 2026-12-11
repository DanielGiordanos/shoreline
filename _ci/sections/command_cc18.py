"""Pravix Command Center — Pulse: the ultrasound queue, Rounds this shift, client check-in (cc18, Dec 11 2026).
Daniel, of the five Pulse ideas from apps Pulse didn't read yet: "Do the first three".
cc18         cc13's hospital at 3:00 pm, Tuesday Dec 8 2026 (the evening shift), with Ultrasound's requests on Flow's visits
             (waiting in the queue's own order, one accepted, one scanning on an admitted patient, one needing information, one
             done today with a critical finding not yet seen), the Rounds census (one critical patient rounded on this morning but
             not this shift, one new admission never rounded on, one done, one boarding) and client check-ins (one flagged, one
             waiting, one taken onto the board, one dismissed, one from another hospital); the rounds day's 5 AM edge; refused
             reads say so on their own card; not shown rewound or on the wall; nothing written.
cc18-layout  both appearances at desk and phone size.
No rule changed: Ultrasound and Rounds are on the visits Pulse already reads, and staff (the owner too) may already read
client_intakes. Two more questions are asked: visits where rounds.outcome == null, and client_intakes for this hospital."""
import os
from core import ok, section
from command_cc1 import cc, wait, opened, SCAN, TAPS
from command_cc4 import CLOCK
from command_cc13 import SEED13, READY13

SEED18 = """(function(){ if(window.top!==window) return;
 function I(h,m,d){ return new Date(2026,11,d||8,h,m||0).toISOString(); }
 function US(o){ return Object.assign({study:'Abdominal Ultrasound',status:'requested',requestStatus:'ready',queuePosition:null,requestedAt:null,createdAt:null,acceptedAt:null,acceptedBy:null,startedAt:null,performingDoctor:null,completedAt:null,criticalFinding:false,critSeenAt:null},o); }
 function RD(o){ return Object.assign({admitType:'clinical',acuity:'stable',newAdmit:false,location:null,review:{},care:[],outcome:null},o); }
 var F=window.__fs;
 F['visits/v4'].ultrasound=US({queuePosition:1,requestedAt:I(14,40)});
 F['visits/v5'].ultrasound=US({requestStatus:'accepted',queuePosition:2,requestedAt:I(13,30),acceptedAt:I(13,50),acceptedBy:'Larry Berkwitt'});
 F['visits/u1']={id:'u1',tenant_id:'shoreline',patient_name:'Nala Ortiz',species:'Feline',priority:3,status:'Ultrasound',is_active:true,room_id:'Room 4',arrival_time:I(14,10),last_at:I(14,20),timeline:[],ultrasound:US({requestStatus:'incomplete',status:'incomplete',createdAt:I(14,20)})};
 Object.assign(F['visits/v6'],{ultrasound:US({requestStatus:'completed',requestedAt:I(9,0),startedAt:I(9,40),completedAt:I(10,30),performingDoctor:'Dianne Kittrell',criticalFinding:true})});
 Object.assign(F['visits/v7'],{ultrasound:US({requestStatus:'in_progress',requestedAt:I(14,0),startedAt:I(14,45),performingDoctor:'Dianne Kittrell'}),
   rounds:RD({acuity:'critical',location:'ICU',care:[{name:'Kate Reed',at:I(9,0)}],review:{'2026-12-08:morning':{by:'Dr. Reed',at:I(8,30)},'2026-12-07:overnight':{by:'Dr. Okafor',at:I(23,0,7)}}})});
 F['visits/r1']={id:'r1',tenant_id:'shoreline',patient_name:'Luna Park',status:'Admitted',is_active:false,last_at:I(14,0,6),rounds:RD({location:'Wards',review:{'2026-12-08:evening':{by:'Dr. Shah',at:I(14,0)}}})};
 F['visits/r2']={id:'r2',tenant_id:'shoreline',patient_name:'Max Diaz',status:'Hospitalized',is_active:false,doctor_id:'rivera',last_at:I(12,0),rounds:RD({acuity:'attention',newAdmit:true,location:'Wards'})};
 F['visits/r3']={id:'r3',tenant_id:'shoreline',patient_name:'Shelter Cat',status:'Admitted',is_active:false,last_at:I(9,0,5),rounds:RD({admitType:'boarding'})};
 F['visits/r4']={id:'r4',tenant_id:'shoreline',patient_name:'Gone Dog',status:'Admitted',is_active:false,last_at:I(9,0,5),rounds:RD({outcome:{type:'Discharged',at:I(10,0)}})};
 F['visits/r5']={id:'r5',tenant_id:'another-hospital',patient_name:'Elsewhere',status:'Admitted',is_active:false,last_at:I(9,0),rounds:RD({})};
 function IN(id,o,extra){ return Object.assign({tenant_id:'shoreline',id:id,submittedAt:o.submittedAt,record:Object.assign({id:id,status:'awaiting_csr_review',patient:{name:'',speciesDisplay:'Canine'},client:{first:'',last:'',phone:'',email:''},reason:'private words',additionalProblems:[],priority:null,doctor:null,location:'Lobby'},o)},extra||{}); }
 F['client_intakes/INT-aaaaaaaa']=IN('INT-aaaaaaaa',{submittedAt:I(14,30),patient:{name:'Juno',speciesDisplay:'Canine'},client:{first:'Ana',last:'Lopez'}});
 F['client_intakes/INT-bbbbbbbb']=IN('INT-bbbbbbbb',{submittedAt:I(14,50),patient:{name:'Kiwi',speciesDisplay:'Feline'},client:{first:'Sam',last:'Ng'},urgentReview:{flagged:true}});
 F['client_intakes/INT-cccccccc']=IN('INT-cccccccc',{submittedAt:I(9,0),status:'completed',patient:{name:'Otis'}});
 F['client_intakes/INT-dddddddd']=IN('INT-dddddddd',{submittedAt:I(20,0,7),status:'dismissed',patient:{name:'Pip'}});
 F['client_intakes/INT-eeeeeeee']=IN('INT-eeeeeeee',{submittedAt:I(14,0),patient:{name:'Elsewhere'}},{tenant_id:'another-hospital'});
})();"""
READY18 = "!!document.getElementById('ccFloorUsList') && !!document.getElementById('ccFloorRoundsList') && !!document.getElementById('ccFloorCheckinList')"
ROWS = "(id)=>[...document.querySelectorAll('#'+id+' li')].map(li=>[li.className.includes('is-over')?'over':'',...[...li.children].map(c=>c.children.length?[...c.children].map(x=>x.textContent).join('|'):c.textContent)].join('|'))"
STATS = "[...document.querySelectorAll('#ccFloorUsStats > div')].map(d=>d.dataset.us+'|'+d.querySelector('dd b').textContent+'|'+d.querySelector('dd small').textContent)"


@section(id='cc18', title='Command Center · Pulse: the ultrasound queue, Rounds this shift and client check-in',
         apps=['command'], topics=['behaviour', 'data', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc18(br):
    c, p, e = await cc(br, extra=CLOCK + SEED13 + SEED18, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY18, 8000)
    # ultrasound
    st = await p.evaluate(STATS)
    ok('Ultrasound: waiting, scanning (on an admitted patient), done today with its median wait, and a request still being filled in',
       st == ['Waiting|2|longest 1 h 30 min', 'Scanning|1|Dr. Kittrell', 'Done today|1|median wait 40 min', 'Needs information|1|request not finished'], st)
    rows = await p.evaluate(ROWS, 'ccFloorUsList')
    ok('…the queue in its own order, the one accepted named, a wait past 45 minutes marked',
       rows == ['|P2|Mochi Tanaka|Next|20 min|requested 2:40 PM', 'over|P3|Pepper Walsh|Number 2 in the queue · accepted by Dr. Berkwitt|1 h 30 min|requested 1:30 PM · over 45 min'], rows)
    ok('…and a critical finding no one has marked seen is said first', await p.evaluate("document.getElementById('ccFloorUsCrit').textContent")
       == '1 critical finding hasn’t been marked seen by the requesting doctor: Olive Chen.')
    # rounds
    ok('Rounds: the shift, when it began, and how many on the census are rounded on', await p.evaluate("document.getElementById('ccFloorRoundsSum').textContent") == 'Evening shift, since 1:00 PM: 1 of 3 rounded on'
       and await p.evaluate("document.querySelector('#ccFloorRounds .cc-fl-rdbar').getAttribute('aria-label')") == '1 of 3 rounded on this shift')
    rows = await p.evaluate(ROWS, 'ccFloorRoundsList')
    ok('…who isn’t yet, critical first: where, their doctor, a new admission said, and when they were last rounded on and by whom',
       rows == ['over|Critical|Bear Kowalski|ICU · Dr. Reed|6 h 30 min|since last rounded, by Dr. Reed', '|Attention|Max Diaz|Wards · Dr. Rivera · New admission|Not yet|never rounded on'], rows)
    ok('…a patient boarding isn’t counted, and the card says so', '1 patient boarding or on hold isn’t counted.' in await p.evaluate("document.getElementById('ccFloorRounds').textContent"))
    keys = await p.evaluate("[new Date(2026,11,9,3,0),new Date(2026,11,9,4,59),new Date(2026,11,9,5,0),new Date(2026,11,9,12,59),new Date(2026,11,9,13,0),new Date(2026,11,9,21,0)].map(d=>ccFloorCore.roundsKey(d.getTime()))")
    ok('The rounds day starts at 5 AM, as Rounds keeps it: 3 AM is still yesterday’s overnight', keys == ['2026-12-08:overnight', '2026-12-08:overnight', '2026-12-09:morning', '2026-12-09:morning', '2026-12-09:evening', '2026-12-09:overnight'], keys)
    # check-in
    ok('Client check-in: how many wait for the front desk and how many are flagged', await p.evaluate("document.getElementById('ccFloorCheckinSum').textContent") == '2 wait for the front desk, 1 flagged')
    rows = await p.evaluate(ROWS, 'ccFloorCheckinList')
    ok('…flagged first, then the oldest; the pet and the family’s last name, never what they wrote',
       rows == ['over|Kiwi Ng|Feline · Flagged for urgent review|10 min|sent 2:50 PM', '|Juno Lopez|Canine|30 min|sent 2:30 PM', ] and 'private words' not in await p.evaluate("document.getElementById('ccFloorCheckin').textContent"), rows)
    ok('Nothing was written', await p.evaluate("window.__fsLog.length") == 0, await p.evaluate("window.__fsLog"))
    await p.evaluate("Promise.all(['INT-aaaaaaaa','INT-bbbbbbbb'].map(k=>firebase.firestore().collection('client_intakes').doc(k).set({record:{status:'completed'}},{merge:true})))")      # the front desk, in Flow
    ok('Taken onto the board, they leave the card, which then counts today’s', await wait(p, "(document.getElementById('ccFloorCheckinSum')||{}).textContent==='3 check-ins today, none waiting' && !!document.getElementById('ccFloorCheckinNone')", 4000),
       await p.evaluate("(document.getElementById('ccFloorCheckinSum')||{}).textContent"))
    # rewind
    await p.click('#ccPulseDayRw'); await wait(p, "!!document.getElementById('ccFloorRwNote')", 3000)
    ok('Rewound, the three cards are off the page and the note says so', await p.evaluate("!document.getElementById('ccFloorUs') && !document.getElementById('ccFloorRounds') && !document.getElementById('ccFloorCheckin') && /the ultrasound queue, Rounds, client check-in/.test(document.getElementById('ccFloorRwNote').textContent)"))
    await p.keyboard.press('Escape'); await wait(p, "!!document.getElementById('ccFloorUs')", 3000)
    ok('No script failed', e == [], e)
    await c.close()

    # a refused read says so on its own card, and the rest of Pulse carries on
    deny = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
 function no(code){ return function(okf,err){ setTimeout(function(){ err({code:code}); },0); return function(){}; }; }
 db.collection=function(n){ var q=col.call(db,n); if(n!=='client_intakes'&&n!=='visits') return q;
  (function wrap(x){ var w=x.where; x.where=function(a,op,c){ var y=w.call(x,a,op,c); wrap(y);
    if(n==='client_intakes') y.onSnapshot=no('permission-denied'); else if(a==='rounds.outcome') y.onSnapshot=no('failed-precondition'); return y; }; })(q); return q; }; })();"""
    c, p, e = await cc(br, extra=CLOCK + SEED13 + SEED18 + deny, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, "!!document.getElementById('ccFloorUs')", 8000); await p.wait_for_timeout(400)
    t = await p.evaluate("({ci:document.querySelector('#ccFloorCheckin .cc-empty').textContent,rd:document.querySelector('#ccFloorRounds .cc-empty').textContent,banner:!!document.getElementById('ccFloorFail'),wait:!!document.querySelector('#ccFloorWaiting .cc-fl-wait')})")
    ok('Refused or needing an index, each card says so on its own; the rest of Pulse carries on with no banner',
       t == {'ci': 'Pravix refused to show the client check-ins.', 'rd': 'Firestore needs an index before it can show the Rounds census.', 'banner': False, 'wait': True}, t)
    await c.close()

    c, p, e = await cc(br, extra=CLOCK + SEED13 + SEED18, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY18, 8000)
    await p.click('#ccWallBtn'); await wait(p, "document.documentElement.classList.contains('cc-wall')", 4000); await p.wait_for_timeout(400)
    ok('The wall keeps to its tiles: none of the three is on it', await p.evaluate("!document.getElementById('ccFloorUs') && !document.getElementById('ccFloorRounds') && !document.getElementById('ccFloorCheckin')"))
    await c.close()


@section(id='cc18-layout', title='Command Center · Pulse, cc18: the ultrasound queue, Rounds and client check-in in both appearances at desk and phone size',
         apps=['command'], topics=['layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc18_layout(br):
    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED13 + SEED18, path='#pulse')
        await opened(p); await wait(p, READY13, 12000); await wait(p, READY18, 8000)
        await p.wait_for_timeout(1500)      # the eight weeks of history arrive a moment later and repaint the page once
        sel = '#ccFloorRow5, #ccFloorRow5 *, #ccFloorRounds, #ccFloorRounds *'
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", f"document.querySelectorAll('{sel}')"))
        fit = await p.evaluate("(()=>{const r=[...document.querySelectorAll('#ccFloorRow5 > *, #ccFloorRounds')].map(e=>e.getBoundingClientRect());return {inside:r.every(b=>b.left>=0&&b.right<=innerWidth+1),sw:document.documentElement.scrollWidth<=innerWidth+1,clip:[...document.querySelectorAll('#ccFloorRow5 .cc-fl-when b, #ccFloorRounds .cc-fl-when b, #ccFloorUsStats dt, #ccFloorUsStats b')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent)}})()")
        for i in ('ccFloorRow5', 'ccFloorRounds'):
            await p.locator('#' + i).screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc18-{i}-{name}.png'))
        ok(f'{name}: the cards fit, nothing is cut off, the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True, 'clip': []} and s['low'] == [] and s['small'] == [], [fit, s['low'][:4], s['small'][:4]])
        ok(f'{name}: no script failed', e == [], e)
        await c.close()
