"""lk1 (Dec 11 2026) · Flow ⇄ Rounds ⇄ Treatment under the live rules.
Two links were refused by firestore.rules while every check here passed, because the fake Firebase answered what the rules refuse:
Flow could not make a visit's sheet (rules; covered in security/firestore.rules.test.cjs), and the watch for sheets closed today or
yesterday did not name the hospital, so a discharge on the sheet never ended the stay in Rounds. The fake now refuses such a list."""
from core import *
import helpers as _h, json as _js

FU = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
async def _page(path, seed):
    c = await _h.br.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Los_Angeles', locale='en-US', color_scheme='dark')
    await c.add_init_script(INIT.replace('@@USER@@', FU).replace('@@SEED@@', _js.dumps(seed))); await c.add_init_script(FAKE); await c.add_init_script(WRAP)
    p = await c.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x)))
    async def route(r):
        u = r.request.url
        if u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        elif u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        else: await r.fulfill(status=204, body='')
    await p.route('**/*', route)
    await p.goto(f'http://127.0.0.1:{PORT}{path}'); await p.wait_for_timeout(3200)
    return c, p, e

CLOSE = """(async(id)=>{const d=new Date(), k=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
  await firebase.firestore().collection('sheets').doc(id).update({status:'closed',closed_at:d.toISOString(),closed_on:k,closed_by:'Resident A',closed_reason:'went home',
    outcome:{k:'home',label:'Went home',at:d.toISOString(),by:'Resident A'}}); return k})"""
OUT = "(id=>{const p=PATIENTS.find(x=>String(x.id)===id); return p&&p.rounds&&p.rounds.outcome?p.rounds.outcome.type:null})"

@section(id='lk1', title='lk1 · the sheet ⇄ Rounds discharge link asks for sheets by hospital, and the fake refuses a list the live rules refuse',
         apps=['flow', 'rounds', 'treatment'], topics=['behaviour'])
async def s_lk1(br):
    # the three copies of the watch name the hospital
    want = ".collection('sheets').where('tenant_id','==',(typeof TENANT_ID==='string'&&TENANT_ID)||'shoreline').where('closed_on','in',"
    src = {'Flow': flow_code(), 'Rounds': open(os.path.join(BUILD, 'rounds', 'app.js'), encoding='utf-8').read(), 'Ultrasound': open(os.path.join(BUILD, 'ultrasound', 'app.js'), encoding='utf-8').read()}
    for name, t in src.items():
        ok(name + ': the watch for closed sheets names the hospital (the rules refuse a list of sheets that doesn’t)', want in t and ".collection('sheets').where('closed_on'" not in t)
    rules = open(os.path.join(BUILD, 'firestore.rules'), encoding='utf-8').read()
    blk = rules[rules.index('match /sheets/{sheetId}'):][:2400]
    ok('Rules: a sheet that doesn’t exist yet can be read by staff (Flow reads it before making it)', 'allow get: if staff() && (resource == null || resource.data.tenant_id ==' in blk, blk[:300])
    ok('Rules: a new sheet and its first day can be saved together (the day rule looks at the sheet after the write)', 'existsAfter(' in blk and 'getAfter(' in blk)

    # Flow: admit, then the sheet closes as it does in Treatment → the stay ends in Rounds
    c, p, e = await _page('/', {})
    fk = await p.evaluate("""(async()=>{const db=firebase.firestore(), r={};
      try{ await db.collection('sheets').where('closed_on','in',['x']).get(); r.loose='answered' }catch(x){ r.loose=x.code }
      try{ await db.collection('sheets').where('tenant_id','==','shoreline').where('closed_on','in',['x']).get(); r.named='answered' }catch(x){ r.named=x.code }
      try{ await db.collection('visits').get(); r.visits='answered' }catch(x){ r.visits=x.code } return r})()""")
    ok('The fake Firebase refuses a list of sheets or visits that doesn’t name the hospital, as the live rules do', fk == {'loose': 'permission-denied', 'named': 'answered', 'visits': 'permission-denied'}, fk)
    await p.evaluate("window.__fsDenied=[]")
    pid = await p.evaluate("""(async()=>{const x=patient({name:'Lark',last:'Linked',owner:'Synthetic',status:'Exam',room:'Room 1',arrival:new Date(Date.now()-90*60000),prio:2,doctor:'unassigned',species:'Canine',timeline:[]});
      PATIENTS.push(x); renderAll(); await new Promise(r=>setTimeout(r,500)); completePatient(PATIENTS.find(q=>q.id===x.id),'Admitted'); renderAll(); return String(x.id)})()""")
    await until(p, "window.__fs['sheets/v_%s']&&(window.__fs['visits/%s']||{}).rounds" % (pid, pid), 8000)
    sh = await p.evaluate("id=>{const d=window.__fs['sheets/v_'+id]; return d?[d.status,d.board,d.tenant_id]:null}", pid)
    ok('Flow: admitting makes the visit’s inpatient sheet', sh == ['active', 'IP', 'shoreline'], sh)
    visit = await p.evaluate("id=>JSON.parse(JSON.stringify(window.__fs['visits/'+id]))", pid); sheet = await p.evaluate("id=>JSON.parse(JSON.stringify(window.__fs['sheets/v_'+id]))", pid)
    await p.evaluate(CLOSE, 'v_' + pid)
    got = await until(p, OUT + "('%s')==='Discharged'" % pid, 25000)
    saved = await until(p, "(((window.__fs['visits/%s']||{}).rounds||{}).outcome||{}).type==='Discharged'" % pid, 6000)
    ok('Flow: a sheet closed in Treatment ends the stay in Rounds (outcome Discharged, saved on the visit)', got and saved, [await p.evaluate(OUT, pid), saved])
    ok('Flow: … and the family tracker gets its ending', await until(p, "Object.keys(window.__fs).some(k=>k.indexOf('pub/')===0&&window.__fs[k].visit_end==='home')", 6000))
    ok('Flow: no list was refused on the way', await p.evaluate("(window.__fsDenied||[]).length") == 0, await p.evaluate("window.__fsDenied"))
    ok('no page errors (Flow)', not _h.newerr(e), e[:3]); await c.close()

    # Rounds' own page, from the same records
    if visit and sheet:
        c, p, e = await _page('/rounds/', {'visits/' + pid: visit, 'sheets/v_' + pid: sheet})
        ok('Rounds: the admitted patient is in the census', await until(p, "typeof rdCensus==='function'&&rdCensus().some(x=>String(x.id)==='%s')" % pid, 8000))
        await p.evaluate("window.__fsDenied=[]"); await p.evaluate(CLOSE, 'v_' + pid)
        got = await until(p, OUT + "('%s')==='Discharged'" % pid, 25000)
        ok('Rounds: a sheet closed in Treatment ends the stay there too, and the patient leaves the census', got and not await p.evaluate("id=>rdCensus().some(x=>String(x.id)===id)", pid), await p.evaluate(OUT, pid))
        ok('Rounds: no list was refused on the way', await p.evaluate("(window.__fsDenied||[]).length") == 0, await p.evaluate("window.__fsDenied"))
        ok('no page errors (Rounds)', not _h.newerr(e), e[:3]); await c.close()
