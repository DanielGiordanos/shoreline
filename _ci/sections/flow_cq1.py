"""Pravix Flow — the check-in queue stays live (cq1, Dec 31 2026; second-hospital review of Dec 31, problem 7).
The queue used to read its list back from the browser's storage and ignore a save there that failed, so once that storage
was full the queue kept the old list and new check-ins never appeared. The list now lives in memory and comes from the
database; the browser's copy is small and optional; a feed that stops starts again, and Flow says so while it is down.
The code is _source/flow/intake.intake-store.js (the same store is in rounds/app.js and ultrasound/app.js) and one line
in _source/flow/command.attention.js."""
from core import ok, section, until
from helpers import flow_page, newerr

# the stand-in database gains a switch for the check-in feed: stop it with an error, refuse new ones, answer a save slowly
CTL = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
  var T=window.T_cq={down:false,code:'resource-exhausted',slow:0,subs:[],opened:0};
  function wrap(q){ return { where:function(){ return wrap(q.where.apply(q,arguments)); }, get:function(){ return q.get(); },
    doc:function(id){ var d=q.doc(id); return { set:function(a,b){ var r=d.set(a,b); return T.slow? new Promise(function(res){ setTimeout(function(){ res(); },T.slow); }) : r; } }; },
    onSnapshot:function(cb,er){ T.opened++; if(T.down){ setTimeout(function(){ er({code:T.code}); },0); return function(){}; }
      var s={er:er,off:q.onSnapshot(cb,er)}; T.subs.push(s); return function(){ s.off(); var i=T.subs.indexOf(s); if(i>-1) T.subs.splice(i,1); }; } }; }
  db.collection=function(n){ var q=col.call(db,n); return n==='client_intakes'?wrap(q):q; };
  T.fail=function(code){ T.code=code||'resource-exhausted'; T.down=true; T.subs.splice(0).forEach(function(s){ s.off(); s.er({code:T.code}); }); };
  T.add=function(id,name,extra){ var at=new Date().toISOString(); return col.call(db,'client_intakes').doc(id).set({tenant_id:'shoreline',id:id,submittedAt:at,
    record:Object.assign({id:id,submittedAt:at,status:'awaiting_csr_review',priority:null,doctor:null,location:'Lobby',
      patient:{name:name,species:'dog',speciesDisplay:'Dog',breed:'Mixed Breed',breedId:'',age:'3 years',birthday:'',birthdayEstimated:false,approximateAge:null,sex:'male',sexDisplay:'Male',weight:''},
      client:{first:'Synthetic',last:'Owner',phone:'2035550123',email:''},reason:'Limping',additionalProblems:[]},extra||{})}); };
  T.done=function(id){ return col.call(db,'client_intakes').doc(id).set({record:{status:'completed'}},{merge:true}); };
  T.drop=function(id){ return col.call(db,'client_intakes').doc(id).delete(); };
})();"""
KEY = "'pravix_client_intakes'"
shown = lambda name: "FlowIntakeStore.getPendingIntakes().some(function(r){ return r.patient&&r.patient.name==='%s'; }) && (document.getElementById('cqList')||{textContent:''}).textContent.indexOf('%s')>-1" % (name, name)
copy = "(function(){ try{ var s=localStorage.getItem(" + KEY + "); return s==null?null:JSON.parse(s).map(function(r){ return r.patient&&r.patient.name; }); }catch(e){ return 'unreadable'; } })()"
notes = "[].map.call(document.querySelectorAll('#notes .note'),function(n){ return [(n.querySelector('.n-title')||{}).textContent||'',n.classList.contains('sticky')]; })"
attn = "(document.getElementById('attnList')||{textContent:''}).textContent"


@section(id='cq1', title='cq1 · The check-in queue stays live: a full browser storage no longer freezes it, the browser keeps only waiting check-ins, a feed that stops starts again and Flow says so, accepting one never hides another',
         apps=['flow'], topics=['behaviour', 'offline', 'notifications'], engines=('chromium', 'webkit'))
async def s_cq1(br):
    c, p, e = await flow_page((1440, 900), extra=CTL)

    # 1 · a check-in arrives
    await p.evaluate("T_cq.add('INT-cq1-0000-0001','Biscuit')")
    ok('A check-in sent from the tablet shows in the queue', await until(p, shown('Biscuit')), await p.evaluate(copy))

    # 2 · the browser's storage is full
    await p.evaluate("(function(){ var s=Storage.prototype.setItem; window.T_set=s; Storage.prototype.setItem=function(k){ if(k===" + KEY + "){ var x=new Error('The quota has been exceeded.'); x.name='QuotaExceededError'; throw x; } return s.apply(this,arguments); }; })()")
    await p.evaluate("T_cq.add('INT-cq1-0000-0002','Mango')")
    ok('Storage full · the next check-in still shows (before: the queue kept the old list, with no error)', await until(p, shown('Mango')), await p.evaluate("FlowIntakeStore.getPendingIntakes().map(function(r){ return r.patient.name; })"))
    ok('…and the copy that could not be saved is removed, not left out of date', await p.evaluate(copy) is None, await p.evaluate(copy))
    await p.evaluate("void (Storage.prototype.setItem=window.T_set)")

    # 3 · what the browser keeps
    await p.evaluate("T_cq.done('INT-cq1-0000-0001')")
    await until(p, "!FlowIntakeStore.getPendingIntakes().some(function(r){ return r.patient.name==='Biscuit'; })")
    k = await p.evaluate(copy)
    ok('The browser keeps only check-ins still waiting: an accepted one is not kept', k == ['Mango'], k)
    await p.evaluate("T_cq.add('INT-cq1-0000-0003','Bulk',{note:new Array(600001).join('x')})")
    ok('A list too large for the browser is not kept there at all, and the queue still shows it', await until(p, shown('Bulk')) and await p.evaluate(copy) is None, await p.evaluate("(localStorage.getItem(" + KEY + ")||'').length"))
    await p.evaluate("T_cq.drop('INT-cq1-0000-0003')"); await until(p, "!FlowIntakeStore.getPendingIntakes().some(function(r){ return r.patient.name==='Bulk'; })")
    ok('…and the small copy comes back once the list fits', await p.evaluate(copy) == ['Mango'], await p.evaluate(copy))

    # 4 · the feed stops
    opened = await p.evaluate("T_cq.opened")
    await p.evaluate("T_cq.fail('resource-exhausted'); T_cq.add('INT-cq1-0000-0004','Pepper')")
    stalled = await until(p, "FlowIntakeStore.state().stalled", 9000)
    ok('The feed stops · Flow tries again by itself, and after a second refusal it knows the list is not updating', stalled and await p.evaluate("T_cq.opened") >= opened + 1, await p.evaluate("[T_cq.opened,JSON.stringify(FlowIntakeStore.state())]"))
    n = await p.evaluate(notes)
    ok('…it says so once, in a notice that stays until read', [x for x in n if x[0] == 'Couldn’t update the check-in list'] == [['Couldn’t update the check-in list', True]], n)
    await p.evaluate("renderAttention()")
    ok('…and the Attention Center lists it', 'Check-in list isn’t updating' in await p.evaluate(attn), (await p.evaluate(attn))[:200])
    ok('…while the queue keeps what it had', await p.evaluate("FlowIntakeStore.getPendingIntakes().map(function(r){ return r.patient.name; })") == ['Mango'])

    # 5 · the feed comes back
    await p.evaluate("T_cq.down=false; window.dispatchEvent(new Event('online'))")
    ok('The feed is back · the check-in sent while it was down shows', await until(p, shown('Pepper')), await p.evaluate("JSON.stringify(FlowIntakeStore.state())"))
    st = await p.evaluate("FlowIntakeStore.state()")
    ok('…the list is live again', st['live'] is True and st['stalled'] is False and st['fails'] == 0, st)
    n = await p.evaluate(notes)
    ok('…Flow says it is updating again', any(x[0] == 'Check-in list is updating again' for x in n), n)
    await p.evaluate("renderAttention()")
    ok('…and the Attention Center line is gone', 'Check-in list isn’t updating' not in await p.evaluate(attn))

    # 6 · accepting one check-in while another arrives
    await p.evaluate("T_cq.slow=700; FlowIntakeStore.completeIntake('INT-cq1-0000-0002'); T_cq.add('INT-cq1-0000-0005','Olive')")
    await p.wait_for_timeout(1300); await p.evaluate("T_cq.slow=0")
    names = await p.evaluate("FlowIntakeStore.getPendingIntakes().map(function(r){ return r.patient.name; }).sort()")
    ok('A check-in that arrives while another is being accepted stays in the queue (before: the older list was put back over it)', names == ['Olive', 'Pepper'], names)

    # 7 · signed out and in again without the page loading again
    await p.evaluate("(async function(){ await firebase.auth().signOut(); T_cq.fail('permission-denied'); T_cq.down=false; })()")
    await p.wait_for_timeout(300)
    out = await p.evaluate("[FlowIntakeStore._all().length, localStorage.getItem(" + KEY + "), FlowIntakeStore.state().live, FlowIntakeStore.state().stalled]")
    ok('Signed out · the list leaves memory and the browser, and nothing is reported as a fault', out == [0, None, False, False], out)
    await p.evaluate("(async function(){ await firebase.auth().signInWithEmailAndPassword('daniel.giordano@pravix.app','right-password'); FlowIntakeStore._attach(DB); await T_cq.add('INT-cq1-0000-0006','Juniper'); })()")
    back = await until(p, "FlowIntakeStore.getPendingIntakes().some(function(r){ return r.patient.name==='Juniper'; })", 5000)
    ok('Signed in again on the same page · the feed starts again and a new check-in shows (before: it stayed stopped until the page was loaded again)', back, await p.evaluate("JSON.stringify(FlowIntakeStore.state())"))

    ok('No page error', not newerr(e), newerr(e)[:3])
    await c.close()
