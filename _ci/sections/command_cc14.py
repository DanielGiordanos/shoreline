"""Pravix Command Center — Pulse: the attention list, alerts for the hospital, who's on now, and now against usual (cc14, Dec 10 2026).
Daniel: "Add the first four": "Attention list. One short list at the top that pulls together everything already on the page
that's off", "Alerts for the whole hospital. […] 'a P1 waiting over 10 minutes', 'more than 8 in the waiting room' or 'an OR
case 30 minutes late'", "Who's on now. Doctors on shift from the published schedule, the next shift change, and any open shift
tonight", "Now against usual. Each tile compared with a normal day at this hour and weekday, from the last 8 weeks".
cc14         cc13's hospital and cc5's anesthesia on a fixed day (3:00 pm, Tuesday Dec 8 2026), a published schedule and eight
             Tuesdays of visits: who is on, the next change, the open shift; what is usual on three tiles; the attention list
             with what the page already marks; the four hospital alerts added in the editor, each met or not, standing in for
             the mark on the same thing; Show, Seen, Show more; a patient moved to Exam and a schedule published again while
             the page is open; the saved rules; nothing else written.
cc14-layout  a month not published; the wall; both appearances at desk and phone size.
No rule changed: his alerts document already holds a list of rules of any kind."""
import os
from core import ok, section
from command_cc1 import cc, wait, opened, SCAN, TAPS
from command_cc4 import CLOCK
from command_cc5 import SEED5
from command_cc13 import SEED13, READY13

DOC = 'pvx_config/shoreline/owner/alerts'
SEED14 = """(function(){ if(window.top!==window) return;
 function I(y,m,d,h,mi){ return new Date(y,m,d,h,mi||0).toISOString(); }
 function SH(id,date,type,start,end,name,o){ return Object.assign({id:id,date:date,label:type==='day'?'DAY':type==='swing'?'12-12':'7-7',type:type,start:start,end:end,hours:12,name:name,open:!name,relief:false,holiday:''},o||{}); }
 window.__sched=function(skip){ var list=[], i=0;
   for(var d=1; d<=31; d++){ var iso='2026-12-'+('0'+d).slice(-2);
     list.push(SH(++i,iso,'day','7:00 AM','7:00 PM','Rivera')); list.push(SH(++i,iso,'night','7:00 PM','7:00 AM','Shah'));
     if(d===8){ if(skip!=='Reed') list.push(SH(++i,iso,'day','7:00 AM','4:00 PM','Reed')); list.push(SH(++i,iso,'swing','12:00 PM','',  'Okafor',{hours:10,relief:true})); list.push(SH(++i,iso,'swing','2:00 PM','12:00 AM','')); } }
   return {year:2026,month:12,shifts:JSON.stringify(list),version:skip?2:1,at:I(2026,11,1,9),by:'kelley.harpin@vca.com'}; };
 if(!window.__noPub14) window.__fs['dsched_pub/2026-12']=window.__sched();
 /* eight Tuesdays before this one: at 3:00 PM two were in the building (one of them still waiting); a third had gone home. On the last two, one more waited without being seen */
 var n=0; function H(o){ var id='h'+(++n); window.__fs['visits/'+id]=Object.assign({id:id,tenant_id:'shoreline',patient_name:'Past '+n,species:'Canine',priority:3,status:'Discharged',is_active:false,timeline:[]},o); }
 for(var k=1;k<=8;k++){ var y=2026, m=11, d=8-7*k;
   H({arrival_time:I(y,m,d,13,0),exam_started_at:I(y,m,d,13,30),exam_wait_min:30,discharged_at:I(y,m,d,16,0),last_at:I(y,m,d,16,0)});
   H({arrival_time:I(y,m,d,14,30),exam_started_at:I(y,m,d,15,30),exam_wait_min:60,discharged_at:I(y,m,d,17,0),last_at:I(y,m,d,17,0)});
   H({arrival_time:I(y,m,d,9,0),exam_started_at:I(y,m,d,9,20),exam_wait_min:20,discharged_at:I(y,m,d,11,0),last_at:I(y,m,d,11,0)});
   if(k<=2) H({arrival_time:I(y,m,d,14,0),exam_wait_min:null,discharged_at:I(y,m,d,15,30),last_at:I(y,m,d,15,30)}); }
})();"""
READY14 = "!!document.getElementById('ccFloorWhoList') && !!document.getElementById('ccFloorInU')"
ATTN = """[...document.querySelectorAll('#ccPulseAttn .cc-alert')].map(a=>[a.classList.contains('is-rule')?'rule':'mark',a.querySelector('b').textContent,a.querySelector('small').textContent,a.querySelector('.cc-attn-from').textContent,[...a.querySelectorAll('button')].map(b=>b.textContent).join('/')].join('|'))"""
WHO = """(()=>({list:[...document.querySelectorAll('#ccFloorWhoList li')].map(li=>[li.querySelector('.cc-fl-who b').textContent,li.querySelector('.cc-fl-who small').textContent,li.querySelector('.cc-fl-when b').textContent,li.querySelector('.cc-fl-when small').textContent].join('|')),
  load:(document.getElementById('ccFloorWhoLoad')||{}).textContent,next:[...document.querySelectorAll('#ccFloorWhoNext > div')].map(d=>d.children[0].textContent+'|'+d.children[1].textContent),
  open:[...document.querySelectorAll('#ccFloorWho .cc-fl-open')].map(p=>p.textContent)}))()"""
USUAL = "['ccFloorInU','ccFloorWaitU','ccFloorDocU','ccFloorWardsU'].map(i=>(document.getElementById(i)||{}).textContent||null)"


async def add(p, kind):
    await p.click(f'#ccAlertsAdd [data-add="{kind}"]')
    return await p.evaluate("(()=>{const r=ccPulse.rules();return r[r.length-1]})()")


async def fill(p, rule_id, field, value):
    sel = f'#ccAl-{rule_id}-{field}'
    await p.fill(sel, str(value)); await p.dispatch_event(sel, 'input')


@section(id='cc14', title='Command Center · Pulse: who’s on now, what is usual, the attention list, and his alerts for the hospital (a wait, a full waiting room, a late OR case, too few doctors)',
         apps=['command'], topics=['behaviour', 'data', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc14(br):
    c, p, e = await cc(br, extra=CLOCK + SEED5 + SEED13 + SEED14, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY14, 8000)
    w = await p.evaluate(WHO)
    ok('Who’s on now: the doctors on the published schedule at this moment, soonest to leave first, a relief doctor marked; a shift with hours and no end counted',
       w['list'] == ['Dr. Reed|Day shift · since 7:00 AM|Until 4:00 PM|today', 'Dr. Rivera|Day shift · since 7:00 AM|Until 7:00 PM|today', 'Dr. OkaforRelief|Swing shift · since 12:00 PM|Until 10:00 PM|today']
       and w['load'] == '5 patients in the building and 5 inpatients for 3 doctors.', w)
    ok('…the next change (who leaves, how many are on after), and the open shift running now', w['next'] == ['Next change|4:00 PM', 'Leaves|Dr. Reed', 'On after that|2 doctors']
       and w['open'] == ['Open shift, no doctor on it: 2:00 PM today to 12:00 AM (running now).'], [w['next'], w['open']])
    u = await p.evaluate(USUAL)
    ok('Three tiles say what is usual at this time on a Tuesday, from the last eight: in the building, still waiting, the median wait of those seen by now; inpatients aren’t compared',
       u == ['Usually 2 at this time on a Tuesday', 'Usually 1 at this time on a Tuesday', 'Usually 25 min by this time on a Tuesday', None]
       and 'the last 8 Tuesdays' in await p.evaluate("document.getElementById('ccFloorUsualNote').textContent"), u)
    a = await p.evaluate(ATTN)
    ok('The attention list gathers what the page already marks, the oldest first, each with where it comes from: an OR case past its booking, the open shift, a wait over Flow’s 2 hours',
       a == ['mark|Cleo Sato: Past its booked time in OR 2|Dental · booked 2:00 PM · Dr. Nolte · pre-op|Pravix OR|Show/Seen',
             'mark|An open shift is running with no doctor on it|2:00 PM to 12:00 AM · swing shift|Schedule|Show/Seen',
             'mark|Hazel Quinn: Over Flow’s 2 h target|Waiting since 12:30 PM · P4 · Lobby · no doctor yet|Flow|Show/Seen']
       and await p.evaluate("document.getElementById('ccPulseAttnH').textContent+'|'+document.getElementById('ccPulseAttnN').textContent+'|'+document.getElementById('ccPulseAttnN').getAttribute('aria-label')") == 'Needs attention|3|3 items', a)
    ok('None of that is one of his alerts: the tab’s badge isn’t amber and the button still offers to set them',
       await p.evaluate("document.getElementById('ccPulseCount').className+'|'+document.getElementById('ccPulseRules').textContent+'|'+ccPulse.alerts().length") == 'cc-count|Set your alerts|0')

    # an anesthesia case with nothing written down joins the list
    await p.evaluate("firebase.firestore().collection('anesia_records').doc('a9').set(Object.assign({},window.__fs['anesia_records/a1'],{id:'a9',vitals:[],drugs:[],doses:[],infusions:[],start:window.__T(14,0),patient:Object.assign({},window.__fs['anesia_records/a1'].patient,{name:'Pepper'})}))")
    await wait(p, "document.querySelectorAll('#ccPulseAttn .cc-alert').length===4", 4000)
    a = await p.evaluate(ATTN)
    ok('An anesthesia case with no vitals written down for ten minutes joins it, and goes to its card',
       'mark|Pepper: No vitals written down for 10 min|none since anesthesia began at 2:00 PM|Anesia|Go to case/Seen' in a, a)

    # Show goes to the thing itself; Seen puts it away until it clears
    await p.click('#ccPulseAttn [data-key="m:wait:v3"] button.is-quiet')
    ok('Show goes to the patient’s row in the waiting room and marks it', await wait(p, "(()=>{const r=document.querySelector('#ccFloorWaiting [data-visit=\"v3\"]');return r.classList.contains('is-found')&&document.activeElement===r})()", 3000))
    await p.click('#ccPulseAttn [data-key="m:open:' + str(await p.evaluate("new Date(2026,11,8,14,0).getTime()")) + '"] [data-seen]')
    await wait(p, "document.querySelectorAll('#ccPulseAttn .cc-alert').length===3", 3000)
    ok('Seen puts one away, and the next Seen button takes the focus', not any('open shift' in x for x in await p.evaluate(ATTN)) and await p.evaluate("document.activeElement.hasAttribute('data-seen')"))

    # his alerts for the hospital, in the editor
    await p.click('#ccPulseRules'); await wait(p, "!!document.getElementById('ccAlertsWin')", 3000)
    grp = await p.evaluate("[...document.querySelectorAll('#ccAlertsAdd .cc-al-grp')].map(g=>g.textContent+': '+[...g.nextElementSibling.querySelectorAll('button')].map(b=>b.textContent).join(', '))")
    ok('The editor offers the hospital’s four kinds under their own heading', grp[1] == 'The hospital: A patient waiting too long, A full waiting room, An OR case not started on time, Too few doctors on' and grp[0].startswith('Anesthesia: A vital past a number'), grp)
    rw = await add(p, 'wait'); rr = await add(p, 'room'); ro = await add(p, 'orlate'); rd = await add(p, 'docs')
    ok('Each starts as his own example: a P1 waiting over 10 min, more than 8 in the waiting room, an OR case 30 min late, no doctor on',
       [{k: r[k] for k in r if k not in ('id',)} for r in (rw, rr, ro, rd)] == [{'kind': 'wait', 'prio': 1, 'mins': 10, 'on': True}, {'kind': 'room', 'count': 8, 'on': True}, {'kind': 'orlate', 'mins': 30, 'on': True}, {'kind': 'docs', 'count': 1, 'on': True}], [rw, rr, ro, rd])
    said = await p.evaluate("[...document.querySelectorAll('#ccAlertsList .cc-al-rule input[type=checkbox]')].map(c=>c.getAttribute('aria-label'))")
    ok('…each said in a sentence', said == ['On: P1 waiting over 10 min', 'On: More than 8 in the waiting room', 'On: OR case not started 30 min after its booked time', 'On: No doctor on'], said)
    await wait(p, "ccPulse.alerts().length===2", 3000)
    ok('Rocco (P1, 10 minutes) and Cleo’s case (an hour past its booking) meet theirs; three waiting is not more than 8, and three doctors are on',
       sorted(await p.evaluate("ccPulse.alerts()")) == sorted([rw['id'] + ':v:v2', ro['id'] + ':c:c4']), await p.evaluate("ccPulse.alerts()"))
    await fill(p, rr['id'], 'count', 2); await fill(p, rd['id'], 'count', 4)
    await wait(p, "ccPulse.alerts().length===4", 3000)
    await fill(p, rr['id'], 'count', 0)
    bad = await p.evaluate(f"document.getElementById('ccAl-{rr['id']}-countE').textContent")
    ok('A number out of range is refused in words and changes nothing', bad == 'Patients: 1 to 60.' and (await p.evaluate("ccPulse.rules()"))[1]['count'] == 2, bad)
    await fill(p, rr['id'], 'count', 2)
    await p.select_option(f'[data-rule="{rw["id"]}"] select', '5')
    await wait(p, "ccPulse.alerts().length===6", 3000)
    await wait(p, "(document.getElementById('ccAlertsState')||{}).textContent==='Saved'", 4000)
    doc = await p.evaluate(f"window.__fs['{DOC}']")
    ok('They are saved in his own alerts document with the rest', doc and [r['kind'] for r in doc['rules']] == ['wait', 'room', 'orlate', 'docs'] and doc['rules'][0]['prio'] == 5 and doc['rules'][1]['count'] == 2 and doc['rules'][3]['count'] == 4
       and sorted(doc.keys()) == ['rules', 'training', 'updated_at', 'updated_by_uid'], doc)
    await p.keyboard.press('Escape'); await wait(p, "!document.getElementById('ccAlertsWin')", 2000)
    await wait(p, "!!document.getElementById('ccPulseAttnMore')", 3000)
    more = await p.evaluate("document.getElementById('ccPulseAttnMore').textContent+'|'+document.querySelectorAll('#ccPulseAttn .cc-alert').length+'|'+document.getElementById('ccPulseAttnN').textContent")
    await p.click('#ccPulseAttnMore'); await wait(p, "document.getElementById('ccPulseAttnMore').textContent==='Show fewer'", 2000)
    a = await p.evaluate(ATTN)
    ok('The list stays short: four shown and the rest a press away, the button keeping the focus', more == 'Show 3 more|4|7' and await p.evaluate("document.activeElement.id") == 'ccPulseAttnMore', more)
    ok('His alerts come first, each with what it saw; anyone waiting over 10 min now takes Biscuit and Hazel too',
       a[:6] == ['rule|Hazel Quinn: Anyone waiting over 10 min|P4, waiting since 12:30 PM · Lobby · no doctor yet|Your alert|Show/Seen',
                 'rule|Biscuit Hale: Anyone waiting over 10 min|P3, waiting since 2:00 PM · Lobby · no doctor yet|Your alert|Show/Seen',
                 'rule|Cleo Sato: OR case not started 30 min after its booked time|Dental · booked 2:00 PM in OR 2 · Dr. Nolte · pre-op|Your alert|Show/Seen',
                 'rule|Rocco Bianchi: Anyone waiting over 10 min|P1, waiting since 2:50 PM · Lobby · doctor assigned|Your alert|Show/Seen',
                 'rule|More than 2 in the waiting room|3 waiting now, the longest since 12:30 PM|Your alert|Show/Seen',
                 'rule|Fewer than 4 doctors on|3 doctors are on: Dr. Reed, Dr. Rivera, Dr. Okafor|Your alert|Show/Seen'], a[:6])
    ok('An alert of his stands in for the page’s own mark on the same thing: Hazel’s wait and Cleo’s case are listed once', a[6:] == ['mark|Pepper: No vitals written down for 10 min|none since anesthesia began at 2:00 PM|Anesia|Go to case/Seen'], a[6:])
    ok('The tab’s badge is amber and the button counts them', await p.evaluate("document.getElementById('ccPulseCount').classList.contains('is-alert')+'|'+document.getElementById('ccPulseRules').textContent") == 'true|6 alerts met')

    # while the page is open
    await p.evaluate("firebase.firestore().collection('visits').doc('v2').set(Object.assign({},window.__fs['visits/v2'],{status:'Exam',room_id:'Room 2',exam_started_at:new Date(2026,11,8,15,0).toISOString(),exam_wait_min:10}))")
    await wait(p, "ccPulse.alerts().length===4 && document.querySelectorAll('#ccPulseAttn .cc-alert.is-rule').length===4", 4000)
    ok('Rocco moved to Exam in Flow: his alert clears, and two waiting is no longer more than 2', not any('Rocco' in x or 'waiting room' in x for x in await p.evaluate(ATTN)), await p.evaluate(ATTN))
    await p.evaluate("firebase.firestore().collection('dsched_pub').doc('2026-12').set(window.__sched('Reed'))")
    await wait(p, "document.querySelectorAll('#ccFloorWhoList li').length===2 && /2 doctors are on/.test(document.getElementById('ccPulseAttn').textContent)", 4000)
    w = await p.evaluate(WHO)
    ok('The schedule published again without Dr. Reed shows at once, in the card and in the alert',
       w['list'][0].startswith('Dr. Rivera|') and w['next'] == ['Next change|7:00 PM', 'Starts|Dr. Shah', 'Leaves|Dr. Rivera', 'On after that|2 doctors']
       and 'rule|Fewer than 4 doctors on|2 doctors are on: Dr. Rivera, Dr. Okafor|Your alert|Show/Seen' in await p.evaluate(ATTN), [w, await p.evaluate(ATTN)])
    log = await p.evaluate("window.__fsLog.filter(x=>!/^(anesia_records\\/a9|visits\\/v2|dsched_pub\\/2026-12)$/.test(x[1])).map(x=>x[1])")
    ok('Nothing was written but his alerts document', set(log) == {DOC}, log)
    ok('No script failed', e == [], e)
    await c.close()


@section(id='cc14-layout', title='Command Center · Pulse: a month not published; the attention list on the wall; nothing marked; both appearances at desk and phone size',
         apps=['command'], topics=['behaviour', 'layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc14_layout(br):
    c, p, e = await cc(br, extra=CLOCK + "window.__noPub14=1;" + SEED13 + SEED14, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, "!!document.getElementById('ccFloorWhoNone')", 6000)
    ok('A month that isn’t published names no one, says so, and raises nothing about doctors',
       await p.evaluate("document.getElementById('ccFloorWhoNone').textContent") == 'This month’s doctor schedule isn’t published in Scheduling yet, so no one can be named here.'
       and not any('Schedule' in x for x in await p.evaluate(ATTN)), await p.evaluate(ATTN))
    for k in ('m:or:c4', 'm:wait:v3'):
        await p.click(f'#ccPulseAttn [data-key="{k}"] [data-seen]'); await p.wait_for_timeout(150)
    ok('With everything put away the list is one quiet line', await wait(p, "!document.getElementById('ccPulseAttn') && (document.getElementById('ccPulseAttnNone')||{}).textContent==='Nothing is marked for attention right now.'", 3000))
    ok('No script failed', e == [], e)
    await c.close()

    c, p, e = await cc(br, vp=(1920, 1080), extra=CLOCK + SEED13 + SEED14, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY14, 8000)
    await p.click('#ccWallBtn'); await p.wait_for_timeout(700)
    wl = await p.evaluate("""(()=>({wall:document.documentElement.classList.contains('cc-wall'),items:[...document.querySelectorAll('#ccPulseAttn .cc-alert b')].map(b=>b.textContent),
        press:[...document.querySelectorAll('#ccView button,#ccView a')].filter(x=>x.getClientRects().length).length,usual:(document.getElementById('ccFloorInU')||{}).textContent}))()""")
    ok('On the wall the list shows with initials and nothing to press, and the tiles keep what is usual',
       wl == {'wall': True, 'items': ['C. S.: Past its booked time in OR 2', 'An open shift is running with no doctor on it', 'H. Q.: Over Flow’s 2 h target'], 'press': 0, 'usual': 'Usually 2 at this time on a Tuesday'}, wl)
    await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], 'cc14-wall.png'))
    ok('No script failed on the wall', e == [], e)
    await c.close()

    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED5 + SEED13 + SEED14, path='#pulse')
        await opened(p); await wait(p, READY13, 12000); await wait(p, READY14, 8000)
        await p.evaluate("firebase.firestore().collection('pvx_config').doc('shoreline').collection('owner').doc('alerts').set({rules:[{id:'r1',kind:'wait',prio:1,mins:10,on:true},{id:'r2',kind:'docs',count:4,on:true}],training:false,updated_at:Date.now(),updated_by_uid:'u-owner'})")
        await wait(p, "ccPulse.alerts().length===2", 4000)
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccPulseAttn, #ccPulseAttn *, #ccFloorTiles, #ccFloorTiles *, #ccFloorWho, #ccFloorWho *')"))
        fit = await p.evaluate("(()=>{const r=document.getElementById('ccPulse').getBoundingClientRect();return {inside:r.left>=0&&r.right<=innerWidth+1,sw:document.documentElement.scrollWidth<=innerWidth+1}})()")
        taps = await p.evaluate(TAPS) if touch else []
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc14-{name}.png'), full_page=True)
        ok(f'{name}: the page fits, the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True} and s['low'] == [] and s['small'] == [], [fit, s['low'][:4], s['small'][:4]])
        if touch: ok(f'{name}: everything pressed in the list is big enough for a finger', [t for t in taps if 'Attn' in t[0] or 'Seen' in str(t) or 'Show' in str(t)] == [], taps)
        await p.click('#ccPulseRules'); await wait(p, "!!document.getElementById('ccAlertsWin')", 3000)
        await p.evaluate("Promise.all(document.getElementById('ccAlerts').getAnimations({subtree:true}).filter(a=>a.effect&&isFinite(a.effect.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>0)))")      # the window's opening motion scales it: measure it at rest
        s2 = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccAlertsWin, #ccAlertsWin *')"))
        taps2 = await p.evaluate(TAPS) if touch else []
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc14-editor-{name}.png'))
        ok(f'{name}: the editor with hospital alerts has contrast, 11 pt text' + (' and finger-sized controls' if touch else ''), s2['low'] == [] and s2['small'] == [] and taps2 == [], [s2['low'][:4], s2['small'][:4], taps2[:4]])
        ok(f'{name}: no script failed', e == [], e)
        await c.close()
