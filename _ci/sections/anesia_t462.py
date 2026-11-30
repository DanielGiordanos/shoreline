"""Anesia — the n462 build's own checks (Nov 29 2026): HIG VoiceOver (Machine learning, Generative AI: nothing applies).
The chart had no heading and an unread label; Totals pointed at a pane that wasn't there; another computer's
start, end or signature changed only the pill."""
from core import *
from helpers import *

HL = "[...document.querySelectorAll('#anApp h1,#anApp h2,#anApp h3,#anApp [role=heading]')].filter(h=>h.getClientRects().length||h.classList.contains('an-vh')).map(h=>(h.getAttribute('aria-level')||h.tagName[1])+' '+h.textContent.trim().replace(/\\s+/g,' ').slice(0,30))"
OBS = """(()=>{window.__said=[];const go=()=>{const el=document.getElementById('anSr');if(!el)return setTimeout(go,20);
  new MutationObserver(()=>{if(el.textContent)window.__said.push(el.textContent)}).observe(el,{childList:true,characterData:true,subtree:true});};
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go();})()"""
SAID = "window.__said.filter(x=>/This record is now/.test(x))"


@section(id='a462', title='n462 · Anesia · VoiceOver: the chart has a heading and a description VoiceOver reads; Totals controls only a pane that’s there; another computer’s start, end or signature is said once',
         apps=['anesia'], topics=['voiceover', 'accessibility'], engines=('chromium', 'webkit'))
async def s_a462(br):
    errs = []
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await ctx.add_init_script(OBS)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    hs = await pg.evaluate(HL)
    lv = [int(h.split(' ')[0]) for h in hs]
    ok('VoiceOver · the record’s headings step down one level at a time: the patient (1), “Anesthesia chart” (2), its groups (3) and rows (4), then “Now” (2) (the chart had no heading, so its groups hung under the patient)',
       hs[:3] == ['1 ' + hs[0][2:], '2 Anesthesia chart', '3 Gases'] and all(b - a <= 1 for a, b in zip(lv, lv[1:])) and any(h == '2 Now' for h in hs), hs)
    ch = await pg.evaluate("(()=>{const c=document.querySelector('.an-chart');const s=c.closest('section');return [c.getAttribute('role'),c.getAttribute('aria-label'),s.getAttribute('aria-labelledby'),document.getElementById(s.getAttribute('aria-labelledby'))?.textContent]})()")
    ok('…the chart’s scroll area is a group VoiceOver names, saying what it covers and how to move (“Anesthesia chart, 1:45 PM to now, every 5 minutes. Scroll sideways…”) (a label on a plain box, which VoiceOver skips, that only said how to scroll)',
       ch[0] == 'group' and ch[1].startswith('Anesthesia chart, ') and ' to now, every 5 minutes.' in ch[1] and 'Scroll sideways' in ch[1] and ch[3] == 'Anesthesia chart', ch)
    c0 = await pg.evaluate("[document.querySelector('#anInsp').getAttribute('aria-controls'), !!document.getElementById('anInspector')]")
    await pg.click('#anInsp'); await pg.wait_for_timeout(600)
    c1 = await pg.evaluate("(()=>{const v=document.querySelector('#anInsp').getAttribute('aria-controls');return [v, !!(v&&document.getElementById(v))]})()")
    await pg.click('#anInsp'); await pg.wait_for_timeout(400)
    ok('…Totals and history says it controls the Totals pane only while the pane is there (it named a pane that didn’t exist)', c0 == [None, False] and c1 == ['anInspector', True], [c0, c1])
    # this computer ends anesthesia: nothing extra said
    await pg.click('#anEnd'); await pg.click('[data-ok]'); await pg.wait_for_selector('.an-rec'); await pg.wait_for_timeout(1200)
    own = await pg.evaluate(SAID)
    # another computer signs it
    await pg.evaluate("""(()=>{const k='anesia_records/an_train1',d=JSON.parse(JSON.stringify(window.__fs[k]));if(d.recovery&&!d.recovery.end)d.recovery.end=window.__anNow();d.status='signed';d.signed={at:window.__anNow(),by:'Supervisor B'};return firebase.firestore().doc(k).set(d)})()""")
    await pg.wait_for_timeout(900)
    rem = await pg.evaluate(SAID); pill = await pg.evaluate("document.querySelector('.an-rhead .an-pill')?.innerText")
    ok('…when another computer signs the open record, VoiceOver hears it once (“This record is now signed, by Supervisor B.”); ending anesthesia here isn’t repeated (only the pill changed)',
       own == [] and rem == ['This record is now signed, by Supervisor B.'] and 'Signed' in (pill or ''), [own, rem, pill])
    errs += list(e); await ctx.close()
    ok('no page errors', not errs, errs)
