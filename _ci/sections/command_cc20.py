"""Pravix Command Center — Money: in the building now (cc20, Dec 11 2026).
Daniel, shown ten ideas for the financials: "Add the first three": over the estimate, money at risk in the building,
authorizations running out.
cc20         cc13's hospital at 3:00 pm, Tuesday Dec 8 2026, with estimates on four open sheets (past the high end, past the low
             end, close to it, well under), one admission on Rounds with no sheet (its estimate from Rounds, the low end taken
             as 80% of the high), authorized hours (one over, one running out, one fine) and owner updates; a change on a sheet
             shows by itself; the Rounds census not readable; nothing written.
cc20-layout  both appearances at desk and phone size.
No rule changed and nothing new is read: the open sheets and the Rounds census are what Pulse already listens to."""
import os
from core import ok, section
from command_cc1 import cc, wait, opened, SCAN, TAPS
from command_cc4 import CLOCK
from command_cc13 import SEED13

SEED20 = """(function(){ if(window.top!==window) return;
 function I(h,m,d){ return new Date(2026,11,d||8,h,m||0).toISOString(); }
 function RD(o){ return Object.assign({admitType:'clinical',acuity:'stable',location:null,review:{},care:[],outcome:null,comms:{lastAt:null,intervalH:12}},o); }
 var F=window.__fs;
 Object.assign(F['sheets/s1'],{visit_id:'c1',estimate:{low:2000,high:3000,current:3200,deposit:1500,updated_at:I(13,0)}});
 Object.assign(F['sheets/s2'],{estimate:{low:1000,high:1500,current:1100,deposit:1200,updated_at:I(14,0)}});
 Object.assign(F['sheets/s3'],{visit_id:'c3',estimate:{low:1000,high:1400,current:850,deposit:null,updated_at:I(9,0)}});
 Object.assign(F['sheets/s4'],{estimate:{low:800,high:1200,current:300,deposit:500,updated_at:I(10,0)}});
 F['visits/c1']={id:'c1',tenant_id:'shoreline',patient_name:'Pippa Novak',status:'Admitted',is_active:false,last_at:I(9,0,7),rounds:RD({admittedAt:I(9,0,7),location:'ICU',auth:{hours:[{h:24,at:I(9,0,7)},{h:12,at:I(8,0)}],estimate:3000,estimateLow:2000,bill:3200,deposited:1500},comms:{lastAt:I(2,0),intervalH:12}})};
 F['visits/c3']={id:'c3',tenant_id:'shoreline',patient_name:'Duke Ramos',status:'Admitted',is_active:false,last_at:I(12,0,6),rounds:RD({admittedAt:I(12,0,6),location:'Wards',auth:{hours:[{h:48,at:I(12,0,6)}]},comms:{lastAt:I(14,0),intervalH:12}})};
 F['visits/c9']={id:'c9',tenant_id:'shoreline',patient_name:'Zed Marsh',status:'Hospitalized',is_active:false,last_at:I(9,0),rounds:RD({admittedAt:I(9,0),location:'Isolation',auth:{hours:[{h:72,at:I(9,0)}],estimate:2000,estimateLow:null,bill:1700,deposited:1000}})};
 F['visits/c8']={id:'c8',tenant_id:'shoreline',patient_name:'Gone Dog',status:'Admitted',is_active:false,last_at:I(9,0,5),rounds:RD({admittedAt:I(9,0,5),outcome:{type:'Discharged',at:I(10,0)},auth:{hours:[{h:1}],estimate:9000,bill:9000}})};
})();"""
READY20 = "!!document.getElementById('ccMoOverList') && !!document.getElementById('ccMoAuthList')"
ROWS = "(id)=>[...document.querySelectorAll('#'+id+' li')].map(li=>[li.className.includes('is-over')?'over':'',...[...li.children].map(c=>[...c.children].map(x=>x.textContent).join('|'))].join('|'))"


@section(id='cc20', title='Command Center · Money: over the estimate, money at risk in the building, authorizations running out',
         apps=['command'], topics=['behaviour', 'data', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc20(br):
    c, p, e = await cc(br, extra=CLOCK + SEED13 + SEED20, path='#money')
    await opened(p); await wait(p, READY20, 12000)
    ok('In the building now comes first on Money', await p.evaluate("(()=>{const k=[...document.querySelectorAll('#ccMo > *')].map(x=>x.id);return k.indexOf('ccMoNowH')>-1 && (k.indexOf('ccMoHow')<0 || k.indexOf('ccMoNowH')<k.indexOf('ccMoHow'))})()"))
    ok('Over the estimate: how many are past the high end, past the low end, and close', await p.evaluate("document.getElementById('ccMoOverSum').textContent") == '1 past the high end, 2 past the low end, 1 close to it',
       await p.evaluate("document.getElementById('ccMoOverSum').textContent"))
    rows = await p.evaluate(ROWS, 'ccMoOverList')
    ok('…worst first: the charges, how far past or under, the estimate, and the owner update where Rounds has one; an admission with no sheet takes its estimate from Rounds, the low end as 80% of the high',
       rows == ['over|Pippa Novak|ICU · Dr. Shah · estimate $2,000 – $3,000 · owner update overdue, last 13 h ago|$3,200|$200 past the high end',
                'over|Ollie Grant|ICU · Dr. Rivera · estimate $1,000 – $1,500|$1,100|$100 past the low end',
                'over|Zed Marsh|Isolation · estimate $1,600 – $2,000|$1,700|$100 past the low end',
                '|Duke Ramos|Wards · Dr. Reed · estimate $1,000 – $1,400 · owner updated 1 h ago|$850|$150 under the low end'], rows)
    ok('…and an inpatient with no estimate is counted (an outpatient isn’t)', await p.evaluate("document.getElementById('ccMoNoEst').textContent") == '1 inpatient has no estimate on their sheet.')
    risk = await p.evaluate("({total:document.getElementById('ccMoRiskTotal').textContent,sub:document.getElementById('ccMoRiskSub').textContent,vs:[...document.querySelectorAll('#ccMoRiskVs > div')].map(d=>d.children[0].textContent+'|'+d.children[1].textContent)})")
    ok('Money at risk: charges no deposit covers, with the charges and deposits it comes from',
       risk == {'total': '$3,250', 'sub': 'across 3 patients still in the building', 'vs': ['Charges so far, 5 patients|$7,150', 'Deposits taken|$4,200']}, risk)
    rows = await p.evaluate(ROWS, 'ccMoRiskList')
    ok('…largest first, when the charges were entered, and no deposit recorded marked',
       rows == ['|Pippa Novak|ICU · Dr. Shah · charges $3,200 · deposit $1,500|$1,700|charges entered 2 h ago', 'over|Duke Ramos|Wards · Dr. Reed · charges $850 · no deposit recorded|$850|charges entered 6 h ago',
                '|Zed Marsh|Isolation · charges $1,700 · deposit $1,000|$700|not covered'], rows)
    ok('Authorizations: how many are over and how many run out within 12 hours', await p.evaluate("document.getElementById('ccMoAuthSum').textContent") == '1 already over, 1 within 12 hours')
    rows = await p.evaluate(ROWS, 'ccMoAuthList')
    ok('…the one over first, then the one running out, with the hours authorized and when they end; a discharged patient and one with days left aren’t listed',
       rows == ['over|Duke Ramos|Wards · Dr. Reed · 48 h authorized · owner updated 1 h ago|Over by 3 h|ran out 12:00 PM',
                '|Pippa Novak|ICU · Dr. Shah · 36 h authorized · owner update overdue, last 13 h ago|6 h left|runs out 9:00 PM'], rows)
    await p.evaluate("firebase.firestore().collection('sheets').doc('s2').set({estimate:{current:1600}},{merge:true})")      # someone updates the charges on a sheet
    ok('A change on a sheet shows by itself', await wait(p, "document.getElementById('ccMoOverSum').textContent==='2 past the high end, 1 past the low end, 1 close to it' && document.getElementById('ccMoRiskTotal').textContent==='$3,650'", 4000),
       await p.evaluate("document.getElementById('ccMoOverSum').textContent"))
    ok('Nothing was written by the Command Center', await p.evaluate("window.__fsLog.filter(x=>x[1]!=='sheets/s2').length") == 0, await p.evaluate("window.__fsLog"))
    ok('No script failed', e == [], e)
    await c.close()

    deny = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
 db.collection=function(n){ var q=col.call(db,n); if(n!=='visits') return q;
  (function wrap(x){ var w=x.where; x.where=function(a,op,c){ var y=w.call(x,a,op,c); wrap(y); if(a==='rounds.outcome') y.onSnapshot=function(okf,err){ setTimeout(function(){ err({code:'failed-precondition'}); },0); return function(){}; }; return y; }; })(q); return q; }; })();"""
    c, p, e = await cc(br, extra=CLOCK + SEED13 + SEED20 + deny, path='#money')
    await opened(p); await wait(p, "!!document.getElementById('ccMoOverList') && !!document.getElementById('ccMoNowCensus')", 12000)
    t = await p.evaluate("({note:document.getElementById('ccMoNowCensus').textContent,over:document.getElementById('ccMoOverSum').textContent,auth:!!document.getElementById('ccMoAuthList'),risk:document.getElementById('ccMoRiskTotal').textContent})")
    ok('Without the Rounds census the estimates on the sheets still show, and the card says owner updates and authorized hours are missing',
       t == {'note': 'Firestore needs an index before it can show the Rounds census, so owner updates and authorized hours are missing here.', 'over': '1 past the high end, 1 past the low end, 1 close to it', 'auth': False, 'risk': '$2,550'}, t)
    await c.close()

    c, p, e = await cc(br, extra=CLOCK + SEED13, path='#money')
    await opened(p); await wait(p, "!!document.getElementById('ccMoOver')", 12000)
    t = await p.evaluate("[document.getElementById('ccMoOverSum').textContent,document.getElementById('ccMoRiskTotal').textContent,document.getElementById('ccMoRiskSub').textContent,(document.getElementById('ccMoAuthNone')||{}).textContent]")
    ok('With no estimates anywhere the cards say so', t == ['No estimates on the open sheets', '$0', 'No estimates on the open sheets', 'No authorized hours are recorded in Rounds for the patients in hospital.'], t)
    await c.close()


@section(id='cc20-layout', title='Command Center · Money, cc20: in the building now, both appearances at desk and phone size',
         apps=['command'], topics=['layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc20_layout(br):
    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED13 + SEED20, path='#money')
        await opened(p); await wait(p, READY20, 12000); await p.wait_for_timeout(1200)
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccMoNowH, #ccMoNowRow, #ccMoNowRow *, #ccMoAuth, #ccMoAuth *, #ccMoNowNote')"))
        fit = await p.evaluate("(()=>{const r=[...document.querySelectorAll('#ccMoNowRow > *, #ccMoAuth')].map(e=>e.getBoundingClientRect());return {inside:r.every(b=>b.left>=0&&b.right<=innerWidth+1),sw:document.documentElement.scrollWidth<=innerWidth+1,clip:[...document.querySelectorAll('#ccMoNowRow .cc-fl-when b, #ccMoAuth .cc-fl-when b, #ccMoRiskTotal')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent)}})()")
        for i in ('ccMoNowRow', 'ccMoAuth'):
            await p.locator('#' + i).screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc20-{i}-{name}.png'))
        ok(f'{name}: the cards fit, nothing is cut off, the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True, 'clip': []} and s['low'] == [] and s['small'] == [], [fit, s['low'][:4], s['small'][:4]])
        ok(f'{name}: no script failed', e == [], e)
        await c.close()
