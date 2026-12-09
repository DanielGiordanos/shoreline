"""Pravix Command Center — today's charges so far and tonight against its schedule (cc9, Dec 9 2026).
Daniel: "Live revenue. Charges add up on open treatment sheets as the codes are entered: 'today so far', not only after a sheet
closes." and "Forecast. Insights already has a heatmap of arrivals by hour. Compare that with tonight's schedule: 'Tonight usually
runs 30% busier than staffed.'"
cc9       the row at the top of Insights: today's charges added up from charge_live (live: a sheet's figure arriving moves the
          total), the part entered on the invoice, unpriced lines, a closed sheet, another day left out, rules not published;
          tonight against eight weeks of arrivals and the published schedule: the headline, doctors, the hour columns, the
          busiest hours, the table; no doctor; not published; on the wall; both appearances at desk and phone size.
cc9-ts    Treatment Sheets: an open sheet keeps today's figures, priced as its Charges tab prices them, in charge_live/{sheet}; not
          again while nothing changes; a charge entered moves "entered"; closing the sheet marks it closed."""
import os, sys, json, asyncio
from core import ok, section
from command_cc1 import cc, wait, go, opened, SCAN, TAPS
from command_cc4 import CLOCK

# today is Tuesday Dec 8 2026 (CLOCK, 3 PM); tonight is 5 PM to 7 AM Wednesday
LIVE9 = """(function(){ if(window.top!==window) return;
 function T(h,m,d){ return new Date(2026,11,d||8,h,m||0).toISOString(); }
 function L(id,dk,st,today,ent,lines,un,at){ return {tenant_id:'shoreline',sheet_id:id,dk:dk,status:st,today:today,entered:ent,lines:lines,unpriced:un,at:at,by_uid:'u-tech1'}; }
 Object.assign(window.__fs, {
  'charge_live/sa': L('sa','20261208','open',412.5,120,9,1,T(14,10)),
  'charge_live/sb': L('sb','20261208','open',300,300,4,0,T(14,50)),
  'charge_live/sc': L('sc','20261208','closed',87.25,0,2,0,T(12,5)),
  'charge_live/sd': L('sd','20261207','open',999,0,3,0,T(23,0,7))
 });
 /* eight weeks of nights: one pet at 8:30 PM every night; on Tuesdays a second at 8:30 PM and one at 2:30 AM */
 var n=0; for(var k=1;k<=60;k++){ var d=new Date(2026,11,8-k), tue=d.getDay()===2;
   [[20,30]].concat(tue?[[20,35],[26,30]]:[]).forEach(function(hm){ var a=new Date(d.getFullYear(),d.getMonth(),d.getDate(),hm[0],hm[1]).toISOString();
     window.__fs['visits/n'+(++n)]={id:'n'+n,tenant_id:'shoreline',patient_name:'Night '+n,arrival_time:a,arrival_type:'walkin',status:'Discharged',last_at:a,timeline:[]}; }); }
 /* the schedule: Rivera days, Reed swing, Shah overnight, every day; tonight's swing is open */
 function SH(id,date,label,type,start,end,hours,name,open){ return {id:id,date:date,label:label,type:type,start:start,end:end,hours:hours,name:name,open:!!open,relief:false,holiday:''}; }
 [['2026-10',31],['2026-11',30],['2026-12',31]].forEach(function(m){ if(window.__noPub && window.__noPub.indexOf(m[0])>-1) return; var list=[], i=0;
   for(var dd=1; dd<=m[1]; dd++){ var iso=m[0]+'-'+('0'+dd).slice(-2), tonight=iso==='2026-12-08';
     list.push(SH(++i,iso,'DAY','day','7:00 AM','7:00 PM',12,'Rivera'));
     if(!(tonight&&window.__noNight)) list.push(SH(++i,iso,'7-7','night','7:00 PM','7:00 AM',12,'Shah'));
     list.push(SH(++i,iso,'12-12','swing','12:00 PM','12:00 AM',12,tonight?'':'Reed',tonight));
     if(tonight&&window.__noNight){ list.pop(); list.pop(); } }
   window.__fs['dsched_pub/'+m[0]]={year:+m[0].slice(0,4),month:+m[0].slice(5),shifts:JSON.stringify(list),version:1,at:T(9,0,1),by:'kelley.harpin@vca.com'}; });
})();"""
# the database refuses the owner's listener on live charges (the rules aren't published)
REFUSE9 = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
 db.collection=function(n){ var q=col.call(db,n); if(n!=='charge_live') return q;
  (function wrap(x){ var w=x.where; x.where=function(a,op,c){ var y=w.call(x,a,op,c); wrap(y); return y; }; x.onSnapshot=function(okf,err){ setTimeout(function(){ err({code:'permission-denied'}); },0); return function(){}; }; })(q); return q; }; })();"""
NOW = """(()=>{const t=id=>{const e=document.getElementById(id);return e?e.textContent:null};
  return {total:t('ccTodayTotal'),sub:t('ccTodaySub'),split:t('ccTodaySplit'),unpriced:t('ccTodayUnpriced'),note:t('ccTodayNote'),fail:t('ccTodayFail'),
    live:(document.querySelector('#ccToday .cc-live')||{}).textContent,meter:(document.querySelector('#ccToday .cc-now-meter')||{getAttribute:()=>null}).getAttribute('aria-label'),
    line:t('ccTonightLine'),tsub:t('ccTonightSub'),crunch:t('ccTonightCrunch'),tnote:t('ccTonightNote'),
    docs:[...document.querySelectorAll('#ccTonight .cc-tn-docs span')].map(x=>x.textContent).join(''),
    hot:[...document.querySelectorAll('#ccTonight .cc-tn-col.is-crunch')].map(x=>new Date(+x.dataset.at).getHours()),
    axis:[...document.querySelectorAll('#ccTonight .cc-tn-axis span')].map(x=>x.textContent).filter(Boolean)}})()"""
READY9 = "!!document.getElementById('ccTonightLine') && !!document.getElementById('ccTodayTotal')"


@section(id='cc9', title='Command Center · Now: today’s charges so far, live from Treatment Sheets, and tonight against eight weeks of arrivals and the published doctor schedule; both appearances at desk and phone',
         apps=['command'], topics=['behaviour', 'data', 'layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc9(br):
    c, p, e = await cc(br, extra=CLOCK + LIVE9, path='#insights')
    await opened(p); await wait(p, READY9, 10000)
    n = await p.evaluate(NOW)
    ok('Today so far adds up today’s sheets, a closed one included and yesterday’s left out', n['total'] == '$800' and n['sub'] == 'Charged today on 3 treatment sheets, 1 closed since, priced by their codes.', n)
    ok('…with the part entered on the invoice, in words and in the bar', n['split'] == '$420 entered on the invoice$380 not yet' and n['meter'] == '$420 of $800 entered on the invoice' and n['live'] == 'Live', n)
    ok('A line with no price is named, and how fresh the least recent open sheet is', n['unpriced'] == '1 line has no price in Treatment Sheets, so it adds nothing here.'
       and n['note'] == 'A sheet’s figure moves whenever it is open on a screen in Treatment Sheets; the least recent open sheet is as of 2:10 PM.', n)
    log0 = await p.evaluate("window.__fsLog.length")
    await p.evaluate("firebase.firestore().collection('charge_live').doc('se').set({tenant_id:'shoreline',sheet_id:'se',dk:'20261208',status:'open',today:100,entered:0,lines:1,unpriced:0,at:new Date().toISOString(),by_uid:'u-tech1'})")
    ok('A sheet’s figure arriving from Treatment Sheets moves the total at once', await wait(p, "document.getElementById('ccTodayTotal').textContent==='$900'", 3000), await p.evaluate(NOW))
    ok('The page itself writes nothing', await p.evaluate("window.__fsLog.length") == log0 + 1)

    ok('Tonight: the headline in Daniel’s words', n['line'] == 'Tonight usually runs 250% busier than staffed.', n['line'])
    ok('…the pets a Tuesday night usually brings, the doctors on the schedule, and pets per doctor-hour against a usual night',
       n['tsub'] == 'About 3 pets usually arrive on a Tuesday night. 2 doctors are scheduled (Dr. Rivera, Dr. Shah), 14 doctor-hours. That is 0.21 pets per doctor-hour; a usual night is 0.06.', n['tsub'])
    ok('…an hour a column, the doctors on duty under each (the open swing shift counts no one), every other hour named',
       n['docs'] == '11111111111111' and n['axis'] == ['5PM', '7PM', '9PM', '11PM', '1AM', '3AM', '5AM'], [n['docs'], n['axis']])
    ok('…the hours busier than a usual night for each doctor, amber and in words', n['hot'] == [20, 2] and n['crunch'] == 'Busiest for each doctor: 8 PM to 9 PM, 2 AM to 3 AM.', [n['hot'], n['crunch']])
    ok('…and where it comes from', n['tnote'] == 'From the last 8 Tuesdays’ arrivals in Flow and the published doctor schedule. Doctors only: technicians aren’t on a schedule in Pravix.', n['tnote'])
    tbl = await p.evaluate("(()=>{const d=document.getElementById('ccTonightTable');d.open=true;return [...d.querySelectorAll('tbody tr')].filter((r,i)=>i===3||i===9).map(r=>[...r.children].map(x=>x.textContent).join('|'))})()")
    ok('The same figures are a table, with each hour’s doctors by name', tbl == ['8 PM|2|Dr. Shah', '2 AM|1|Dr. Shah'], tbl)
    lbl = await p.evaluate("document.querySelector('#ccTonight .cc-tn-plot').getAttribute('aria-label')")
    ok('The chart says itself in words', lbl.startswith('Tonight, hour by hour. 5 PM: 0 pets, 1 doctor; ') and '8 PM: 2 pets, 1 doctor, busier than usual for each doctor' in lbl, lbl[:160])
    st = await p.evaluate("ccNow.state().fc.read")
    ok("It read the visits of eight weeks once and three months of schedule", st == 72 + 3, st)
    ok('No script failed, and the content policy refused nothing', e == [] and await p.evaluate("window.__csp") == [], e)
    await p.click('#ccWallBtn'); await p.click('[data-wall="2"]'); await p.wait_for_timeout(500)
    w = await p.evaluate("(()=>{const n=document.getElementById('ccNow'),t=document.getElementById('ccInsTiles');return [!!n&&!!n.getClientRects().length,!!t&&!!t.getClientRects().length,!document.querySelector('#ccNow details').getClientRects().length]})()")
    ok('On the wall, Insights shows this row and the tiles, without the table toggle', w == [True, True, True], w)
    await c.close()

    for extra, want in (("window.__noNight=1;", ('No doctor is on the schedule tonight.', 'Tonight', '00000000000000')),
                        ("window.__noPub=['2026-12'];", ('Tonight’s schedule isn’t published yet.', 'Tonight', None))):
        c, p, e = await cc(br, extra=CLOCK + extra + LIVE9, path='#insights')
        await opened(p); await wait(p, "!!document.getElementById('ccTonightLine')", 10000)
        n = await p.evaluate(NOW)
        ok('Tonight says so plainly when ' + ('no doctor is scheduled' if 'Night' in extra else 'the month isn’t published'), n['line'] == want[0] and (want[2] is None or n['docs'] == want[2]), [n['line'], n['docs']])
        await c.close()

    c, p, e = await cc(br, extra=CLOCK + LIVE9 + REFUSE9, path='#insights')
    await opened(p); await wait(p, "!!document.getElementById('ccTodayFail')", 8000)
    ok('Before the rules are published, Today so far says why it is empty, and Tonight still works',
       await p.evaluate("document.getElementById('ccTodayFail').textContent") == 'Not available until the database rules are published. Treatment Sheets then keeps each open sheet’s charges for this page.'
       and await p.evaluate("document.querySelector('#ccToday .cc-live').textContent") == 'Not live' and await wait(p, "!!document.getElementById('ccTonightLine')", 8000))
    await p.evaluate("firebase.auth().signOut()")
    ok('Signing out stops the listener', await wait(p, "!document.getElementById('ccSignIn').hidden") and await p.evaluate("ccNow.state().dk") == '')
    await c.close()

    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + LIVE9, path='#insights')
        await opened(p); await wait(p, READY9, 10000)
        await p.evaluate("document.getElementById('ccNow').scrollIntoView()"); await p.wait_for_timeout(300)
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccNow, #ccNow *')"))
        fit = await p.evaluate("(()=>{const r=document.getElementById('ccNow').getBoundingClientRect(),cols=[...document.querySelectorAll('#ccTonight .cc-tn-col')].map(x=>x.getBoundingClientRect().width);return {inside:r.left>=0&&r.right<=innerWidth+1,sw:document.documentElement.scrollWidth<=innerWidth+1,cols:Math.min(...cols)>=8}})()")
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc9-now-{name}.png'))
        ok(f'{name}: the row fits, an hour’s column is wide enough to see, the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True, 'cols': True} and s['low'] == [] and s['small'] == [], [fit, s])
        ok(f'{name}: no script failed', e == [], e)
        await c.close()


# ── Treatment Sheets keeps each open sheet's figures ──
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CODES = ("window.TS_LIVE_MS=1500; (function(){ var s=window.__fs; s['charge_codes/meta']={parts:['p1'],version:1}; s['charge_codes/p1']={rows:[['49.270','HOSP/Hour Level 1'],['49.320','HOSP Setup K9/Feline']]};"
         " s['charge_codes/prices']={codes:{'49.270':30,'49.320':85},items:{},fees:{}}; s['charge_codes/map']={codes:{}}; })();")
LV = "JSON.stringify(window.__fsLog.filter(x=>/^charge_live\\//.test(x[1])).map(x=>[x[0],x[1],Object.assign({},x[2],{at:typeof x[2].at})]))"


@section(id='cc9-ts', title='Treatment Sheets · an open sheet keeps today’s charges, priced as its Charges tab prices them, for the Command Center; not again while nothing changes; entered moves; closing marks it closed',
         apps=['treatment', 'command'], topics=['behaviour', 'data'], engines=('chromium', 'webkit'))
async def s_cc9_ts(br):
    import tsh
    port = tsh.serve(os.environ.get('PVX_SITE') or os.getcwd())
    ctx, p, errs = await tsh.ts(br, port, init=CODES)
    await p.wait_for_timeout(6500)
    w = json.loads(await p.evaluate(LV))
    want = {'tenant_id': 'shoreline', 'sheet_id': 'sh_train1', 'dk': '20261023', 'status': 'open', 'today': 360, 'entered': 0, 'lines': 1, 'unpriced': 0, 'at': 'string', 'by_uid': 'u1'}
    ok('Opening a sheet keeps today’s charges: 12 hours of hospitalization at its price, nothing entered yet, stamped with who', w == [['set', 'charge_live/sh_train1', want]], w)
    for i in range(3):
        await p.evaluate("selectCTab('sheet')"); await p.wait_for_timeout(400)
    await p.wait_for_timeout(2500)
    ok('Drawing the sheet again with the same figures writes nothing more', len(json.loads(await p.evaluate(LV))) == 1)
    await p.evaluate("selectCTab('charges')"); await p.wait_for_timeout(900)
    await p.evaluate("tsChAll()"); await p.wait_for_timeout(5000)
    w = json.loads(await p.evaluate(LV))
    ok('Marking today’s charge entered on the invoice moves “entered” to match', len(w) == 2 and w[1][2]['entered'] == 360 and w[1][2]['today'] == 360, w[-1:])
    await p.evaluate("tsCloseSheet('Discharged',null,'',null)"); await p.wait_for_timeout(1500)
    w = json.loads(await p.evaluate(LV))
    ok('Closing the sheet marks its figures closed, kept for today', w[-1][0] == 'update' and w[-1][1] == 'charge_live/sh_train1' and w[-1][2]['status'] == 'closed', w[-1:])
    ok('No script failed', errs == [], errs)
    await ctx.close()
