"""Client Check-In — the n469 build's own checks (Dec 1 2026): HIG Feedback, File management, Going full screen.
Tapping Submit showed the success screen (check mark, "Check-in submitted", "return the iPad to the front desk") before the
hospital had the check-in; sending said "Submitting to hospital…" in English with no end; a failed send's message was English
in every language and focus was lost; success wasn't announced."""
from core import *
from helpers import *

# hold the hospital's write until the check says how it ends
HOLD = """(()=>{const db=window.__ciDB;const col=db.collection.bind(db);db.collection=function(n){const c=col(n);if(n!=='client_intakes')return c;
const d=c.doc.bind(c);c.doc=function(id){const x=d(id);x.set=function(){return new Promise((res,rej)=>{window.__ciRes=res;window.__ciRej=rej;});};return x;};return c;};})()"""
STATE = """(()=>{const c=document.getElementById('complete'),q=s=>c.querySelector(s),vis=e=>!!e&&e.getClientRects().length>0;
return {active:c.classList.contains('active'),h2:q('h2').textContent,p:q('p').textContent,check:vis(q('.check')),spin:vis(q('.ci-spin')),
ticket:vis(q('.ticket')),say:(document.getElementById('ciSendSay')||{}).textContent||'',focus:document.activeElement.id,
err:(document.getElementById('ciSaveError')||{}).textContent||'',next:vis(document.getElementById('next'))?document.getElementById('next').textContent:null,
restart:!!document.getElementById('ciRestartWrap')}})()"""


async def ci(br, slow=None):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]" + (f";window.__ciSlowMs={slow}" if slow else ''))
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1200)
    return ctx, pg, errs


async def lang(pg, name):
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click(f'.lang-option[data-lang="{name}"]'); await pg.wait_for_timeout(350)


async def send(pg):
    await pg.evaluate(HOLD); await pg.evaluate("current=5;update()"); await pg.wait_for_timeout(150)
    await pg.evaluate("submit()"); await pg.wait_for_timeout(300)


@section(id='c469', title='n469 · Check-In · Feedback, File management, Going full screen: “Check-in submitted” only once the hospital has it; sending, slow and failed sends say what to do in the page’s language; VoiceOver hears the outcome',
         apps=['checkin'], topics=['feedback', 'loading', 'alerts'], engines=('chromium', 'webkit'))
async def s_c469(br):
    errs = []
    ctx, pg, e = await ci(br)
    await send(pg)
    s1 = await pg.evaluate(STATE)
    ok('Feedback · while sending there is no check mark and no “Check-in submitted” or “return the iPad”: a spinner, “Sending your check-in…” and “Keep this screen open until it’s sent.” (the success screen showed before the hospital had it)',
       s1['active'] and s1['h2'] == 'Sending your check-in…' and s1['p'] == 'Keep this screen open until it’s sent.' and s1['spin'] and not s1['check'] and not s1['ticket']
       and 'return the iPad' not in await pg.evaluate("document.body.innerText"), s1)
    await pg.evaluate("window.__ciRes()"); await pg.wait_for_timeout(500)
    s2 = await pg.evaluate(STATE)
    ok('Feedback · once the hospital has it: the check mark, “Check-in submitted” and the note to return the iPad, and VoiceOver hears it',
       s2['h2'] == 'Check-in submitted' and s2['check'] and not s2['spin'] and s2['ticket'] and 'return the iPad' in s2['p']
       and s2['say'].startswith('Check-in submitted') and s2['restart'], s2)
    errs += e; await ctx.close()
    # slow, and Reduce Motion
    ctx, pg, e = await ci(br, slow=400)
    await pg.emulate_media(reduced_motion='reduce')
    await send(pg)
    anim = await pg.evaluate("getComputedStyle(document.querySelector('#complete .ci-spin')).animationName")
    await pg.wait_for_timeout(700)
    s3 = await pg.evaluate(STATE)
    slow = 'This is taking longer than usual. Keep this screen open, or ask the front desk for help.'
    ok('Feedback · a send that takes long says so and what to do (“This is taking longer than usual…”), and VoiceOver hears it; with Reduce Motion the spinner doesn’t turn (since n492 it fades instead, so it never looks stalled)',
       s3['h2'] == 'Sending your check-in…' and s3['p'] == slow and s3['say'] == slow and anim != 'ciSpin', [s3, anim])
    errs += e; await ctx.close()
    # failure, in Spanish; the language changes while sending
    ctx, pg, e = await ci(br)
    await lang(pg, 'Español')
    await send(pg)
    s4 = await pg.evaluate(STATE)
    await pg.evaluate("window.__ciRej(new Error('synthetic'))"); await pg.wait_for_timeout(500)
    s5 = await pg.evaluate(STATE)
    sub = await pg.evaluate("i18nCurrent.submit")
    ok('Feedback · in Spanish: “Enviando su registro…” while sending; if it fails, the message is in Spanish, focused, and “Submit” is right there to try again (it was English, and focus was lost)',
       s4['h2'] == 'Enviando su registro…' and not s5['active'] and s5['focus'] == 'ciSaveError'
       and s5['err'] == 'El hospital no recibió su registro. Revise su conexión y envíelo de nuevo, o pida ayuda en recepción.' and s5['next'] == sub, [s4, s5, sub])
    await pg.evaluate("document.querySelector('.lang-option[data-lang=\"Français\"]').click()"); await pg.wait_for_timeout(200)
    fr = await pg.evaluate("document.getElementById('ciSaveError').textContent")
    await send(pg)
    await pg.evaluate("document.querySelector('.lang-option[data-lang=\"日本語\"]').click()"); await pg.wait_for_timeout(200)
    ja = await pg.evaluate(STATE)
    await pg.evaluate("window.__ciRes()"); await pg.wait_for_timeout(400)
    ja2 = await pg.evaluate(STATE)
    ok('Feedback · the words follow a change of language: the failure message in French, sending in Japanese, then Japanese’s own “submitted”',
       fr.startswith('L’hôpital n’a pas reçu votre check-in.') and ja['h2'] == 'チェックインを送信しています…' and ja2['check'] and ja2['h2'] != ja['h2'] and not ja2['spin'], [fr, ja, ja2])
    errs += e; await ctx.close()
    ok('No page errors (n469)', not errs, errs)
