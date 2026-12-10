"""Pravix Command Center — Money (cc11, Dec 9 2026).
Daniel: "Charges left off the invoice. […] Show the dollars not entered each week, by service and by doctor, and the codes
most often forgotten." "Discounts and waivers. […] Show the total, who waives most, and for which codes, so you can see whether
discounting is policy or habit." "Month-end forecast. Project this month's charges and relief spending to the last day from the
pace so far, against the budget and last month."
cc11        every figure on /command/#money against records put in the stand-in database on a fixed day (Tuesday Dec 8 2026,
            3 PM): the forecast (pace of the full days, last month whole and by the same day, the carried target, relief worked
            and still scheduled against the schedule's budget), the lines left off the invoice (weeks, services, doctors,
            codes), discounts and waivers (doctor waived and care levels billed lower apart from corrections, who pressed it,
            each doctor's share of sheets against the hospital's), another window of weeks, the CSV; setting the target writes
            his own record and nothing else; that no patient is named.
cc11-early  before three full days the forecast waits and says when it starts; the target refused (rules not published)
            still works on the screen; both appearances at desk and phone size."""
import os, json
from core import ok, section
from command_cc1 import cc, wait, go, opened, SCAN, TAPS
from command_cc4 import CLOCK

SHIFTS11 = [
    {'id': 1, 'date': '2026-12-02', 'label': 'Day', 'type': 'day', 'hours': 12, 'name': 'Provost', 'relief': True, 'open': False, 'holiday': ''},
    {'id': 2, 'date': '2026-12-03', 'label': 'Overnight', 'type': 'night', 'hours': 10, 'name': 'Roche', 'relief': True, 'open': False, 'holiday': ''},
    {'id': 3, 'date': '2026-12-05', 'label': 'Swing', 'type': 'swing', 'hours': 8, 'name': 'Provost', 'relief': True, 'open': False, 'holiday': ''},
    {'id': 4, 'date': '2026-12-06', 'label': 'Day', 'type': 'day', 'hours': 12, 'name': 'Harpin', 'relief': False, 'open': False, 'holiday': ''},
    {'id': 5, 'date': '2026-12-07', 'label': 'Day', 'type': 'day', 'hours': 12, 'name': '', 'relief': True, 'open': True, 'holiday': ''},
    {'id': 6, 'date': '2026-12-20', 'label': 'Day', 'type': 'day', 'hours': 12, 'name': 'Roche', 'relief': True, 'open': False, 'holiday': ''}]
SHIFTS11_NOV = [{'id': 1, 'date': '2026-11-10', 'label': 'Day', 'type': 'day', 'hours': 12, 'name': 'Roche', 'relief': True, 'open': False, 'holiday': ''}]
FIN11 = {'budget': 90000, 'rates': [{'day': 200, 'swing': 200, 'overnight': 250, 'holiday': 300, 'effective': '2026-01-01'}],
         'overrides': [{'doctor': 'Provost', 'from': '2026-12-01', 'to': '', 'applies': ['swing'], 'rate': 260}],
         'bonuses': [{'type': 'flat', 'amount': 100, 'status': 'approved', 'date': '2026-12-02', 'doctor': 'Provost', 'label': 'Day'},
                     {'type': 'flat', 'amount': 999, 'status': 'pending', 'date': '2026-12-03', 'doctor': 'Roche', 'label': 'Overnight'}]}
SEED11 = """(function(){ if(window.top!==window) return;
 function T(mo,d,h){ return new Date(2026,mo-1,d,h||12,0).toISOString(); }
 function K(mo,d){ return '2026'+('0'+mo).slice(-2)+('0'+d).slice(-2); }
 function L(code,name,amt,why){ var x={key:'k'+code+(why?'w':''),code:code,name:name,amt:amt}; if(why) x.why=why; else x.q=1; return x; }
 function S(mo,d,h,dr,svc,total,open,waived,o){ return Object.assign({tenant_id:'shoreline',status:'closed',board:'IP',closed_at:T(mo,d,h),closed_on:K(mo,d),
   patient:{name:'Biscuit',last:'Whiskerton',doctor:dr,service:svc},charge_check:{at:T(mo,d,h),by:'KH',lines:6,total:total,entered:total-(open||[]).reduce(function(t,l){return t+l.amt;},0),open:open||[],waived:waived||[]}},o||{}); }
 Object.assign(window.__fs, {
  'sheets/m1':S(12,2,12,'Dr. Patel','IM',1000,[L('LAB201','CBC with differential',120),L('FLU04','IV fluids, per bag',80)],[L('EXAM1','Recheck exam',95,'Doctor waived'),L('X9','Duplicate line',40,'Charted in error')],
    {charge_review:true,level_lowered:true,level_lowered_amt:50,charges_waived:{kEXAM1w:{by:'SP',why:'Doctor waived'},kX9w:{by:'KH',why:'Charted in error'}}}),
  'sheets/m2':S(12,3,9,'Lee','ER',2000,[L('LAB201','CBC with differential',120)]),
  'sheets/m3':S(12,5,18,'Dr. Patel','Surgery',500,[],[L('EXAM1','Recheck exam',95,'Doctor waived')],{charges_waived:{kEXAM1w:{by:'sp'}}}),
  'sheets/m4':S(12,8,10,'Dr. Lee','ER',700),
  'sheets/m5':S(11,4,12,'Dr. Lee','Emergency',3000,[L('ICU10','ICU monitoring, per day',185)]),
  'sheets/m6':S(11,20,12,'','',6000,[],[L('BAND3','Bandage change',60,'Included in another charge')]),
  'sheets/m7':S(9,1,12,'Dr. Lee','ER',99999,[L('ICU10','ICU monitoring, per day',9999)]),
  'sheets/m8':S(12,2,12,'Dr. Lee','ER',50000,[L('ICU10','ICU monitoring, per day',5000)],[],{tenant_id:'another-hospital'}),
  'sheets/m9':{tenant_id:'shoreline',status:'closed',closed_at:T(12,4),closed_on:K(12,4),patient:{name:'Biscuit',doctor:'Dr. Lee'}},
  'sheets/m10':{tenant_id:'shoreline',status:'active',patient:{name:'Biscuit',doctor:'Dr. Lee'},charge_check:{total:777,open:[]}},
  'dsched_pub/2026-12':{year:2026,month:12,shifts:%(dec)s,version:1,at:T(12,1),by:'kelley.harpin@vca.com'},
  'dsched_pub/2026-11':{year:2026,month:11,shifts:%(nov)s,version:1,at:T(11,1),by:'kelley.harpin@vca.com'},
  'dsched_private/2026':{finance:%(fin)s,audit:'[]'},
  'pvx_config/shoreline/owner/money':{targets:{'2026-11':20000},updated_at:T(11,2),updated_by_uid:'u-owner'}
 });
 /* the lower care level on m1 was set by Dr. Lee */
 window.__fs['sheets/m1'].charge_check.lowered=[{dk:K(12,2),day:1,billed:{},auto:{},diff:50,by:['Dr. Lee']}];
})();""" % {'dec': json.dumps(json.dumps(SHIFTS11)), 'nov': json.dumps(json.dumps(SHIFTS11_NOV)), 'fin': json.dumps(json.dumps(FIN11))}
REFUSE11 = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
 db.collection=function(n){ var q=col.call(db,n); if(n!=='pvx_config') return q; var d=q.doc;
  q.doc=function(id){ var r=d.call(q,id), c=r.collection; r.collection=function(x){ var o=c.call(r,x), dd=o.doc; o.doc=function(y){ var z=dd.call(o,y); if(y==='money'){ z.get=function(){ return Promise.reject({code:'permission-denied'}); }; z.set=function(){ return Promise.reject({code:'permission-denied'}); }; } return z; }; return o; }; return r; };
  return q; }; })();"""
MO = """(()=>{const t=id=>{const e=document.getElementById(id);return e?e.textContent.replace(/\\s+/g,' ').trim():null};
  const rows=sel=>[...document.querySelectorAll(sel)].map(r=>[...r.children].map(x=>x.textContent.replace(/\\s+/g,' ').trim()).join('|'));
  const bars=sel=>[...document.querySelectorAll(sel+' .cc-bars li')].map(li=>[li.querySelector('.cc-bars-name b').textContent,(li.querySelector('.cc-bars-name small')||{}).textContent||'',li.querySelector('.cc-bars-val').textContent].join('|'));
  return {proj:t('ccMoProjected'),pace:t('ccMoPace'),say:t('ccMoSay'),vs:rows('#ccMoVs > div'),tg:t('ccMoTargetEdit'),
    rel:t('ccMoRelTotal'),relSub:t('ccMoRelSub'),relMeter:(document.querySelector('#ccMoBudget .cc-mo-track')||{getAttribute:()=>null}).getAttribute('aria-label'),relVs:rows('#ccMoRelVs > div'),
    ends:[...document.querySelectorAll('#ccMoChart .cc-ck-ends span')].map(x=>x.textContent),key:[...document.querySelectorAll('#ccMoChart figcaption span')].map(x=>x.textContent),
    chart:(document.querySelector('#ccMoChart .cc-ck-plot')||{getAttribute:()=>null}).getAttribute('aria-label'),
    leak:t('ccMoLeakTotal'),leakSub:t('ccMoLeakSub'),leakSvc:bars('#ccMoLeak .cc-mo-3 > div:first-child'),leakDocs:bars('#ccMoLeakDocs'),leakCodes:rows('#ccMoLeakCodes tbody tr'),
    give:t('ccMoGiveTotal'),giveSub:t('ccMoGiveSub'),giveDocs:bars('#ccMoGiveDocs'),who:bars('#ccMoGiveWho'),giveCodes:rows('#ccMoGiveCodes tbody tr'),why:rows('#ccMoWhy > div'),
    text:document.getElementById('ccMo').innerText}})()"""
READY11 = "!!document.getElementById('ccMoGiveTotal') || !!document.getElementById('ccMoFail')"


@section(id='cc11', title='Command Center · Money: this month’s forecast against last month, the target and the relief budget; charges left off the invoice; discounts and waivers apart from corrections; another window; the CSV; setting the target',
         apps=['command'], topics=['behaviour', 'data', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc11(br):
    c, p, e = await cc(br, extra=CLOCK + SEED11, path='#money')
    await opened(p); await wait(p, READY11, 12000)
    m = await p.evaluate(MO)
    ok('Money has a tab of its own, after Insights', await p.evaluate("[...document.querySelectorAll('#ccTabs a')].map(a=>a.textContent).slice(2,4).join(',')") == 'Insights,Money'
       and await p.evaluate("document.title") == 'Money · Command Center · Pravix')
    ok('Forecast: the pace of the 7 full days carried to Dec 31, with today’s closed sheet in the figure so far', m['proj'] == '$15,700' and m['pace'] == '$4,200 so far · $500 a day over 7 full days', m)
    ok('…against the target carried from November and against November', m['say'] == 'On pace for 79% of your target: $4,300 short. $6,700 more than November.', m['say'])
    ok('…November whole and by the same day, December by the 7th, and the target', m['vs'] == ['November, the whole month|$9,000', 'November by the 7th|$3,000', 'December by the 7th|$3,500', 'Your target for December|$20,000'], m['vs'])
    ok('…the target says where it came from', m['tg'] == 'Change the target for December' and 'Carried from November.' in m['text'])
    ok('The running total: so far, the forecast, November and the target, named in the legend and at their ends', m['key'] == ['December so far', 'Forecast', 'November', 'Target']
       and sorted(m['ends']) == sorted(['$15.7k Forecast', '$9k November', '$20k Target']) and m['chart'] == 'December so far: $4,200 by the 8th; at this pace $15,700 by the 31st. November: $9,000 for the whole month. Target: $20,000.', [m['ends'], m['chart']])
    ok('Relief: worked so far (an override and an approved bonus in it; a pending bonus, a staff doctor and an open shift not) and still scheduled, against the budget',
       m['rel'] == '$9,480' and m['relSub'] == '4 relief shifts · 11% of the budget' and m['relMeter'] == '$7,080 worked so far and $2,400 still scheduled, against a budget of $90,000.', [m['rel'], m['relSub'], m['relMeter']])
    ok('…against November', m['relVs'] == ['November, the whole month|$2,400', 'Against November|+$7,080'], m['relVs'])
    ok('Left off the invoice: the open lines of the 12 weeks (another hospital, an older sheet, an open sheet and one without a check left out)',
       m['leak'] == '$505' and m['leakSub'] == '4 lines on 3 sheets of 6 · 3.8% of charges · 1 sent to review', [m['leak'], m['leakSub']])
    ok('…by service, by doctor on the case (of their sheets), and the codes most often forgotten', m['leakSvc'] == ['Emergency & Critical Care|2 sheets|$305', 'Internal Medicine|1 sheet|$200']
       and m['leakDocs'] == ['Dr. Lee|on 2 of 3 sheets|$305', 'Dr. Patel|on 1 of 2 sheets|$200']
       and m['leakCodes'] == ['LAB201|CBC with differential|2|$240', 'ICU10|ICU monitoring, per day|1|$185', 'FLU04|IV fluids, per bag|1|$80'], [m['leakSvc'], m['leakDocs'], m['leakCodes']])
    ok('Discounts and waivers: a doctor’s waivers and a care level billed lower are given away; corrections are not',
       m['give'] == '$240' and m['giveSub'] == 'On 2 of 6 sheets (33%) · $190 waived · $50 in lower care levels', [m['give'], m['giveSub']])
    ok('…by doctor on the case, with their share of sheets, and the hospital’s', m['giveDocs'] == ['Dr. Patel|on 2 of 2 sheets (100%)|$240'] and 'The hospital as a whole: on 33% of sheets.' in m['text'], m['giveDocs'])
    ok('…who pressed it, as each sheet recorded them (the same initials in another case count once)', m['who'] == ['SP|2 lines waived|$190', 'Dr. Lee|1 lower level|$50'], m['who'])
    ok('…the codes most waived, and why each line wasn’t charged', m['giveCodes'] == ['EXAM1|Recheck exam|2|$190']
       and m['why'] == ['Doctor waived · given away · 2 lines|$190', 'Care level billed lower · given away · 1 sheet|$50', 'Included in another charge · a correction · 1 line|$60',
                        'Charted in error · a correction · 1 line|$40'], [m['giveCodes'], m['why']])
    ok('No patient is named on the page', 'Biscuit' not in m['text'] and 'Whiskerton' not in m['text'])
    wk = await p.evaluate("(()=>{const d=document.getElementById('ccMoLeakWeeks');d.open=true;return [...d.querySelectorAll('tbody tr')].slice(0,6).map(r=>[...r.children].map(x=>x.textContent).join('|'))})()")
    ok('Week by week, as a table: this week so far first', wk == ['December 7 (so far)|$0|0|0', 'November 30|$320|3|2', 'November 23|$0|0|0', 'November 16|$0|0|0', 'November 9|$0|0|0', 'November 2|$185|1|1'], wk)
    lbl = await p.evaluate("document.querySelector('#ccMoLeakChart .cc-mo-plot').getAttribute('aria-label')")
    ok('The weekly chart says itself in words', lbl == 'Charges not entered, week by week, 12 weeks. Most in a week: $320, the week of November 30. This week so far: $0. The same figures are in the table Week by week.', lbl)
    csv = await p.evaluate("ccMoney.csv()")
    ok('The CSV has the forecast, every week, and every doctor, code and person, and no patient', 'Forecast,"Charges by the last day, at this pace",15700' in csv and 'Left off the invoice by week,2026-11-30,320,"3 lines, 2 sheets"' in csv
       and 'Given away by who pressed it,SP,190,"2 lines waived, 0 lower levels"' in csv and 'Biscuit' not in csv, csv[:600])
    st = await p.evaluate("ccMoney.state()")
    ok('It read the closed sheets of the weeks and of last month, two months of schedule, the year’s rates and his target, and wrote nothing', st['reads'] >= 10 and await p.evaluate("window.__fsLog.length") == 0, [st['reads'], await p.evaluate("window.__fsLog")])

    # another window: 4 weeks, from Nov 16. November's sheet of the 4th leaves the leak; the forecast still knows November
    await p.select_option('#ccMoWin', '4w'); await wait(p, "ccMoney.state().win==='4w' && !!ccMoney.state().fig", 8000)
    m = await p.evaluate(MO)
    ok('Another window: 4 weeks leaves out what closed before Nov 16; the forecast doesn’t change', m['leak'] == '$320' and m['proj'] == '$15,700' and await p.evaluate("document.getElementById('ccMoSub').textContent") == 'VCA Shoreline · The last 4 weeks', [m['leak'], m['proj']])

    # his target for December
    await p.click('#ccMoTargetEdit'); await p.wait_for_timeout(200)
    ok('Setting the target: a field in dollars, focused, saying who sees it', await p.evaluate("document.activeElement.id") == 'ccMoTargetIn' and 'nobody else sees it' in await p.evaluate("document.getElementById('ccMoTargetHelp').textContent"))
    await p.fill('#ccMoTargetIn', 'lots'); await p.click('#ccMoTargetSave'); await p.wait_for_timeout(200)
    ok('Something that isn’t dollars is refused in words and nothing is written', await p.evaluate("document.getElementById('ccMoTargetHelp').textContent") == 'Type the month’s target in dollars, like 450000.' and await p.evaluate("window.__fsLog.length") == 0)
    await p.fill('#ccMoTargetIn', '$16,000'); await p.press('#ccMoTargetIn', 'Enter')
    await wait(p, "(document.getElementById('ccMoTargetMsg')||{}).textContent==='Target saved.'", 5000)
    log = await p.evaluate("JSON.stringify(window.__fsLog.map(x=>[x[0],x[1],Object.keys(x[2]).sort(),x[2].targets,x[2].updated_by_uid]))")
    ok('Saved to his own record only: December’s target beside November’s, stamped with him', json.loads(log) == [['set', 'pvx_config/shoreline/owner/money', ['targets', 'updated_at', 'updated_by_uid'], {'2026-11': 20000, '2026-12': 16000}, 'u1']], log)
    m = await p.evaluate(MO)
    ok('…and the forecast measures against it at once', m['say'] == 'On pace for 98% of your target: $300 short. $6,700 more than November.' and m['tg'] == 'Change the target', m['say'])
    ok('No script failed, and the content policy refused nothing', e == [] and await p.evaluate("window.__csp") == [], e)
    await c.close()


@section(id='cc11-early', title='Command Center · Money: before three full days the forecast waits; a refused target still works on the screen; both appearances at desk and phone size',
         apps=['command'], topics=['behaviour', 'layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc11_early(br):
    c, p, e = await cc(br, extra=CLOCK + SEED11, path='#money')
    await opened(p); await wait(p, READY11, 12000)
    f = await p.evaluate("""(()=>{const M=ccMoneyCore,S=[{status:'closed',closed_at:new Date(2026,11,1,9).toISOString(),charge_check:{total:800}},{status:'closed',closed_at:new Date(2026,11,2,9).toISOString(),charge_check:{total:400}}];
      const a=M.forecast(S,[],{},new Date(2026,11,3,9),{}), b=M.forecast(S,[],{},new Date(2026,11,4,9),{'2026-12':5000,'2026-10':1});
      return [a.ready,a.done,a.from,a.charges.projected,a.charges.sofar,b.ready,b.charges.pace,b.charges.projected,b.charges.target]})()""")
    ok('Two full days: no forecast yet, from the 4th on; three: the pace carries the rest and this month’s own target wins',
       f == [False, 2, 4, None, 1200, True, 400, 12000, {'amt': 5000, 'from': '2026-12', 'own': True}], f)
    await c.close()
    c, p, e = await cc(br, extra=CLOCK + SEED11 + REFUSE11, path='#money')
    await opened(p); await wait(p, READY11, 12000)
    ok('His target can’t be read until the rules are published: the page stands, says so, and has no target', await p.evaluate("ccMoney.state().tErr") == 'refused'
       and await p.evaluate("document.getElementById('ccMoTargetMsg').textContent") == 'Pravix refused to read your target. It works on this screen until you sign out.'
       and await p.evaluate("document.getElementById('ccMoTarget').textContent") == 'Not set')
    await p.click('#ccMoTargetEdit'); await p.fill('#ccMoTargetIn', '15000'); await p.click('#ccMoTargetSave')
    await wait(p, "/refused to save/.test((document.getElementById('ccMoTargetMsg')||{}).textContent)", 5000)
    ok('…setting one is refused in words, and it works on this screen', await p.evaluate("document.getElementById('ccMoTarget').textContent") == '$15,000'
       and (await p.evaluate("document.getElementById('ccMoSay').textContent")).startswith('On pace for 105% of your target.'))
    await c.close()
    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED11, path='#money')
        await opened(p); await wait(p, READY11, 12000)
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccMo, #ccMo *')"))
        fit = await p.evaluate("(()=>{const r=document.getElementById('ccMo').getBoundingClientRect(),cols=[...document.querySelectorAll('#ccMoLeakChart .cc-mo-col')].map(x=>x.getBoundingClientRect().width);return {inside:r.left>=0&&r.right<=innerWidth+1,sw:document.documentElement.scrollWidth<=innerWidth+1,cols:Math.min(...cols)>=8}})()")
        taps = await p.evaluate(TAPS) if touch else []
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc11-money-{name}.png'), full_page=True)
        ok(f'{name}: the page fits, a week’s column is wide enough to see, the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True, 'cols': True} and s['low'] == [] and s['small'] == [], [fit, s['low'][:4], s['small'][:4]])
        if touch: ok(f'{name}: everything pressed is big enough for a finger', [t for t in taps if t[0].startswith('ccMo')] == [], taps)
        ok(f'{name}: no script failed', e == [], e)
        await c.close()
