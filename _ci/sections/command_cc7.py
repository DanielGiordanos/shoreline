"""Pravix Command Center — Pulse: your alerts (cc7, Dec 9 2026).
Daniel: "Your own alerts. You set the rules, like "MAP under X for 5 min", "no vitals for 10 min" or "redose overdue".
Pulse stays quiet until one of your rules is met, then it surfaces at the top. Nothing is judged unless you've told it
what to judge."
His rules live in pvx_config/{hospital}/owner/alerts (his alone; see firestore.rules and security/command-center.test.cjs)
and are worked out in the page against Anesia's records, every few seconds.
cc7   quiet with no rules; the editor (dialog, focus, Escape, Tab kept inside, phone and desk); adding each kind of rule;
      the saved document; a number out of range refused; each kind met or not against the records of cc5, at a fixed
      time; training records only when asked; the strip at the top, the toast, the amber badge, the card; Seen until
      it clears; Go to case; rules changed on another device arriving; a refused save said plainly; sign-out and the
      lock closing the editor; nothing else written; both appearances at desk and phone size."""
import os
from core import ok, section
from command_cc1 import cc, wait, opened, SCAN, TAPS
from command_cc4 import CLOCK
from command_cc5 import SEED5, SAVE, READY5

DOC = 'pvx_config/shoreline/owner/alerts'
STRIP = "[...document.querySelectorAll('#ccPulseAttn .cc-alert.is-rule')].map(a=>a.querySelector('b').textContent+'|'+a.querySelector('small').textContent)"
RULES = "[...document.querySelectorAll('#ccAlertsList .cc-al-rule')].map(r=>r.dataset.rule)"
SET = "(rules)=>firebase.firestore().collection('pvx_config').doc('shoreline').collection('owner').doc('alerts').set({rules,training:false,updated_at:Date.now(),updated_by_uid:'u-owner'})"
EDITOR = "!!document.getElementById('ccAlertsWin')"


async def add(p, kind):
    await p.click(f'#ccAlertsAdd [data-add="{kind}"]')
    return await p.evaluate("(()=>{const r=ccPulse.rules();return r[r.length-1]})()")


async def fill(p, rule_id, field, value):
    sel = f'#ccAl-{rule_id}-{field}'
    await p.fill(sel, str(value)); await p.dispatch_event(sel, 'input')


@section(id='cc7', title='Command Center · Pulse: your alerts — quiet until one of his rules is met; the editor; each kind of rule against the records; the strip, the badge, Seen; another device; a refused save; desk and phone',
         apps=['command'], topics=['behaviour', 'layout', 'color', 'accessibility', 'dark-mode', 'data', 'security'], engines=('chromium', 'webkit'))
async def s_cc7(br):
    c, p, e = await cc(br, extra=CLOCK + SEED5, path='#pulse')
    await opened(p); await wait(p, READY5, 8000)
    await wait(p, "!!document.getElementById('ccPulseRules') && document.getElementById('ccPulseRules').textContent==='Set your alerts'", 4000)
    ok('With no rules Pulse raises nothing: no strip, the tab counts cases only, and the button offers to set alerts',
       await p.evaluate("!document.querySelector('#ccPulseAttn .cc-alert.is-rule') && !document.querySelector('.cc-case.is-alert')") and await p.evaluate("document.getElementById('ccPulseRules').textContent") == 'Set your alerts'
       and await p.evaluate("(()=>{const b=document.getElementById('ccPulseCount');return b.textContent+'|'+b.className+'|'+b.getAttribute('aria-label')})()") == '2|cc-count|2 under anesthesia')

    await p.click('#ccPulseRules')
    opened_ = await wait(p, EDITOR, 3000)
    ed = await p.evaluate("""(()=>{const w=document.getElementById('ccAlertsWin');return {role:w.getAttribute('role'),modal:w.getAttribute('aria-modal'),h:document.getElementById('ccAlertsH').textContent,
      focus:document.activeElement.id,none:(document.querySelector('.cc-al-none')||{}).textContent,adds:[...document.querySelectorAll('#ccAlertsAdd button')].map(b=>b.textContent),
      inert:document.getElementById('ccMain').inert,training:document.getElementById('ccAlertsTraining').checked}})()""")
    ok('Your alerts opens as a window over the blurred page: none yet, the six anesthesia kinds and the four for the hospital to add, training records off, focus on Close',
       opened_ and ed == {'role': 'dialog', 'modal': 'true', 'h': 'Your alerts', 'focus': 'ccAlertsClose', 'none': 'No alerts yet. Pulse raises nothing until you add one.',
                          'adds': ['A vital past a number', 'No vitals written down', 'Antibiotic redose overdue', 'Anesthesia running long', 'Recovery running long', 'Incision before the checks',
                                   'A patient waiting too long', 'A full waiting room', 'An OR case not started on time', 'Too few doctors on'],
                          'inert': True, 'training': False}, ed)

    log0 = await p.evaluate("window.__fsLog.length")
    v = await add(p, 'vital')
    await wait(p, "(document.getElementById('ccAlertsState')||{}).textContent==='Saved'", 4000)
    doc = await p.evaluate(f"window.__fs['{DOC}']")
    ok('A vital rule starts as his example, MAP under 60 for 5 min, and is saved to his own document at once',
       {k: v[k] for k in ('kind', 'key', 'op', 'value', 'mins', 'on')} == {'kind': 'vital', 'key': 'map', 'op': 'below', 'value': 60, 'mins': 5, 'on': True}
       and doc and doc['rules'] == [v] and doc['training'] is False and doc['updated_by_uid'] and sorted(doc.keys()) == ['rules', 'training', 'updated_at', 'updated_by_uid'], doc)
    ok('Biscuit’s MAP is 74, so nothing is raised', not await p.evaluate("ccPulse.alerts().length"))

    await fill(p, v['id'], 'value', 75)
    met = await wait(p, "ccPulse.alerts().length===1", 3000)
    toasted = await wait(p, "[...document.querySelectorAll('.cc-toast')].some(t=>t.textContent==='Alert: Biscuit · MAP under 75 mmHg for 5 min.')", 3000)
    await p.keyboard.press('Escape'); await wait(p, "!" + EDITOR, 2000)
    await wait(p, "document.querySelectorAll('#ccPulseAttn .cc-alert.is-rule').length===1", 3000)
    strip = await p.evaluate(STRIP)
    ok('MAP under 75 for 5 min: every reading has been under 75 since 2:40 PM, so it is met and surfaces at the top, with what it saw',
       met and strip == ['Biscuit: MAP under 75 mmHg for 5 min|now 74 mmHg, since 2:40 PM'], strip)
    badge = await p.evaluate("(()=>{const b=document.getElementById('ccPulseCount');return b.textContent+'|'+b.classList.contains('is-alert')+'|'+b.getAttribute('aria-label')})()")
    ok('The tab badge turns amber and says so; Biscuit’s card is marked; the button says one alert is met; a toast said it once',
       badge == '2|true|2 under anesthesia, 1 alert' and await p.evaluate("document.getElementById('ccCase-a1').classList.contains('is-alert') && !document.getElementById('ccCase-a2').classList.contains('is-alert')")
       and await p.evaluate("document.getElementById('ccPulseRules').textContent") == '1 alert met'
       and toasted, [badge, toasted])
    ok('Escape closed the editor and focus went back to its button', await p.evaluate("document.activeElement.id") == 'ccPulseRules' and not await p.evaluate("document.getElementById('ccMain').inert"))

    await p.click('#ccPulseAttn .cc-alert.is-rule button.is-quiet')
    ok('Go to case takes him to Biscuit', await wait(p, "document.activeElement && document.activeElement.id==='ccCase-a1H'", 3000))
    await p.click('#ccPulseAttn .cc-alert.is-rule [data-seen]')
    ok('Seen hides it while it stays met', await wait(p, "!document.querySelector('#ccPulseAttn .cc-alert.is-rule')", 2000) and await p.evaluate("ccPulse.alerts().length") == 0
       and await p.evaluate("document.getElementById('ccPulseRules').textContent") == '1 alert on, all quiet')
    await p.evaluate(SAVE, ['a1', "r.vitals.push(V('v5',14,59,{map:80}));"])
    await wait(p, "document.querySelector('#ccCase-a1 [data-k=map] b').textContent==='80'", 3000)
    await p.evaluate(SAVE, ['a1', "r.vitals.push(V('v6',14,59,{map:72})); r.vitals.find(v=>v.id==='v5').void=true;"])
    back = await wait(p, "ccPulse.alerts().length===1", 7000)
    ok('Once it clears, it can be raised again', back, await p.evaluate("ccPulse.alerts()"))

    # each kind, against cc5's records at 3:00 PM
    await p.click('#ccPulseRules'); await wait(p, EDITOR)
    await p.click(f'[data-rule="{v["id"]}"] .cc-al-del'); await wait(p, "ccPulse.rules().length===0", 2000)
    ok('Remove takes a rule away, and focus stays in the window', await p.evaluate("!!document.activeElement.closest('#ccAlertsWin')"))
    nv = await add(p, 'novitals'); rd = await add(p, 'redose'); lg = await add(p, 'long'); rc = await add(p, 'recovery'); ck = await add(p, 'checks')
    await fill(p, lg['id'], 'mins', 60); await fill(p, rc['id'], 'mins', 15)
    await wait(p, "ccPulse.alerts().length===3", 4000)
    got = sorted(await p.evaluate("ccPulse.alerts()"))
    ok('No vitals 10 min: Biscuit’s last were 3 min ago, not met. Redose overdue: cefazolin isn’t due yet, not met. Anesthesia over 1 h: Biscuit, met. Recovery over 15 min: Mochi, met. Incision before the checks: Biscuit, met',
       got == sorted([lg['id'] + ':a1', rc['id'] + ':a3', ck['id'] + ':a1']), got)
    await p.click('#ccAlertsTraining')
    trained = await wait(p, "ccPulse.alerts().includes('" + nv['id'] + ":a2')", 3000)
    ok('Training records only when he asks: then the practice cat’s vitals, 15 minutes old, meet No vitals for 10 min', trained and len(await p.evaluate("ccPulse.alerts()")) == 4)
    await p.click('#ccAlertsTraining')
    await fill(p, lg['id'], 'mins', 5)
    bad = await p.evaluate(f"(()=>{{const i=document.getElementById('ccAl-{lg['id']}-mins');return [i.getAttribute('aria-invalid'), document.getElementById('ccAl-{lg['id']}-minsE').textContent, ccPulse.rules().find(r=>r.id==='{lg['id']}').mins]}})()")
    ok('A number out of range is refused and said, and the rule keeps its last good value', bad == ['true', 'Minutes: 10 to 1440.', 60], bad)
    await p.click(f'[data-rule="{ck["id"]}"] input[type=checkbox]')
    off = await wait(p, "!ccPulse.alerts().some(k=>k.startsWith('" + ck['id'] + "'))", 3000)
    ok('A rule switched off raises nothing, and is kept', off and await p.evaluate(f"ccPulse.rules().find(r=>r.id==='{ck['id']}').on") is False)
    await wait(p, "(document.getElementById('ccAlertsState')||{}).textContent==='Saved'", 4000)
    await p.keyboard.press('Escape'); await wait(p, "!" + EDITOR, 2000)
    strip = await p.evaluate(STRIP)
    ok('The strip lists what is met, oldest first, each with what it saw',
       strip == ['Biscuit: Anesthesia over 1 h|under anesthesia since 1:48 PM', 'Mochi: Recovery over 15 min|in recovery since 2:40 PM'], strip)

    # another device
    await p.evaluate(SET, [{'id': 'x1', 'kind': 'vital', 'key': 'hr', 'op': 'above', 'value': 90, 'mins': 0, 'on': True}, {'id': 'bad', 'kind': 'nonsense'}])
    other = await wait(p, "ccPulse.alerts().join()==='x1:a1'", 4000)
    ok('Rules changed on another device arrive; one the page doesn’t understand is left out', other and await p.evaluate("ccPulse.rules().map(r=>r.id).join()") == 'x1',
       [await p.evaluate("ccPulse.alerts()"), await p.evaluate("ccPulse.rules()"), await p.evaluate(f"window.__fs['{DOC}']")])
    writes = await p.evaluate(f"window.__fsLog.slice({log0}).filter(w=>w[1]!=='{DOC}').map(w=>w[0]+' '+w[1])")
    ok('Nothing else was written: only his alerts document (and the test’s own saves of records, as another computer)', all(w.startswith('set anesia_records/a1') or w == 'set ' + DOC for w in writes), writes)
    await p.evaluate("firebase.auth().signOut()")
    await wait(p, "!document.querySelector('#ccPulseAttn .cc-alert.is-rule')", 4000)
    ok('Signing out clears them', await p.evaluate("ccPulse.alerts().length") == 0 and not await p.evaluate(EDITOR))
    ok('No script error', e == [], e)
    await c.close()

    # a refused save, and the lock
    c, p, e = await cc(br, extra='window.CC_IDLE_MIN=0.1;' + CLOCK + SEED5 + """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
      db.collection=function(n){ var q=col.call(db,n); if(n!=='pvx_config') return q; var d=q.doc;
        q.doc=function(h){ var x=d.call(q,h), sub=x.collection; x.collection=function(m){ var y=sub.call(x,m), dd=y.doc; y.doc=function(i){ var z=dd.call(y,i);
          z.set=function(){ return Promise.reject({code:'permission-denied'}); }; z.onSnapshot=function(a,b){ setTimeout(function(){ b({code:'permission-denied'}); },0); return function(){}; }; return z; }; return y; }; return x; }; return q; }; })();""", path='#pulse')
    await opened(p); await wait(p, READY5, 8000)
    await p.click('#ccPulseRules'); await wait(p, EDITOR)
    said = await p.evaluate("document.getElementById('ccAlertsState').textContent")
    nv = await add(p, 'long'); await fill(p, nv['id'], 'mins', 60)
    refused = await wait(p, "document.getElementById('ccAlertsState').textContent==='Pravix refused to save these. They work on this screen until you sign out.'", 4000)
    ok('If Pravix refuses (rules not published yet), the window says so plainly, and the rule still works on this screen',
       said == 'Pravix refused to read your saved alerts. New ones work on this screen until you sign out.' and refused and await wait(p, "ccPulse.alerts().length===1", 7000),
       [said, await p.evaluate("document.getElementById('ccAlertsState').textContent"), await p.evaluate("ccPulse.alerts()")])
    locked = await wait(p, "document.documentElement.classList.contains('cc-locked')", 12000)
    ok('The idle lock closes the window', locked and not await p.evaluate(EDITOR) and not await p.evaluate("document.documentElement.classList.contains('cc-mirror-on')"))
    ok('No script error (refused)', e == [], e)
    await c.close()

    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED5, path='#pulse')
        await opened(p); await wait(p, READY5, 8000)
        await p.evaluate(SET, [{'id': 'x1', 'kind': 'long', 'mins': 60, 'on': True}, {'id': 'x2', 'kind': 'recovery', 'mins': 15, 'on': True}])
        await wait(p, "ccPulse.alerts().length===2 && !!document.querySelector('#ccPulseAttn .cc-alert.is-rule')", 4000); await p.wait_for_timeout(300)
        s1 = await p.evaluate(SCAN); t1 = await p.evaluate(TAPS)
        fit = await p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc7-strip-{name}.png'))
        await p.click('#ccPulseRules'); await wait(p, EDITOR)
        await wait(p, "document.getElementById('ccAlertsWin').getAnimations().length===0", 3000); await p.wait_for_timeout(100)      # measured after the window has risen
        s2 = await p.evaluate(SCAN); t2 = await p.evaluate(TAPS)
        win = await p.evaluate("(()=>{const w=document.getElementById('ccAlertsWin').getBoundingClientRect(),b=document.querySelector('.cc-al-body-scroll');return [w.left>=-1&&w.right<=innerWidth+1, b.scrollWidth<=b.clientWidth+1]})()")
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc7-editor-{name}.png'))
        ok(f'{name}: the strip and the editor have contrast, text of 11 pt or more, finger-sized controls, and nothing runs off the side',
           s1['low'] == [] and s1['small'] == [] and t1 == [] and s2['low'] == [] and s2['small'] == [] and t2 == [] and fit and win == [True, True],
           {'low': (s1['low'] + s2['low'])[:4], 'small': (s1['small'] + s2['small'])[:4], 'taps': (t1 + t2)[:4], 'fit': fit, 'win': win})
        ok(f'{name}: no script error', e == [], e)
        await c.close()
