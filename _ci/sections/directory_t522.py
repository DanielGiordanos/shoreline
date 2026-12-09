"""n522 · Directory against the HIG: Token fields, Action sheets, Alerts."""
from core import *
from helpers import *
import re

U522 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'


async def dir522(br, vp=(1440, 900), dark=True, touch=False):
    ctx, pg, errs = await new_page(br, user=U522, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    # a browser box would stop the page: record any, and answer it as Cancel
    await ctx.add_init_script("window.__boxes=[];window.confirm=function(m){window.__boxes.push(String(m));return false;};window.alert=function(m){window.__boxes.push(String(m));};")
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


AL = """(()=>{const w=document.querySelector('.n522-al'); if(!w) return null; const b=w.querySelector('[role=alertdialog]');
  const btn=[...w.querySelectorAll('button')].map(x=>{const r=x.getBoundingClientRect();return {t:x.textContent,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),c:getComputedStyle(x).color}});
  const r=b.getBoundingClientRect();
  return {title:b.querySelector('h2').textContent, msg:(b.querySelector('p')||{}).textContent||'', labelled:!!document.getElementById(b.getAttribute('aria-labelledby')),
    described:!!document.getElementById(b.getAttribute('aria-describedby')||'x'), modal:b.getAttribute('aria-modal'), btn,
    focus:document.activeElement===b?'box':(document.activeElement||{}).textContent, inertBehind:!!document.getElementById('dirPanel').closest('[inert]'),
    box:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)], vw:innerWidth}})()"""

REVIEW = """(()=>{const e=EMPLOYEES.find(x=>x.phone); window.__p=e.id; window.__old=e.phone;
  _reviewCache=[{id:'r522',personId:e.id,category:'phone',suggestion:'(203) 555-0199',status:'open'}];
  reviewPatch=async function(){ return true; }; reviewApply('r522'); return e.name; })()"""


@section(id='t522', title='n522 · Directory: its own alert instead of the browser’s boxes; Undo instead of a question for an introduction; the discard question is an alert, an action sheet on an iPhone; the tab bar stays clear of sheets',
         apps=['directory'], topics=['alerts', 'action-sheets', 'token-fields'], engines=('chromium', 'webkit'))
async def s_t522(br):
    ctx, pg, errs = await dir522(br)
    src = await pg.evaluate("document.documentElement.outerHTML")
    ok('no browser boxes left in the page (confirm, alert, prompt)', not re.search(r'(?<![\w.])(confirm|alert|prompt)\(', ''.join(re.findall(r'<script[^>]*>([\s\S]*?)</script>', src)).replace('window.confirm', '').replace('window.alert', '')), None)

    # applying a reported correction asks with Directory's alert
    name = await pg.evaluate(REVIEW); await until(pg, "!!document.querySelector('.n522-al')", 2000)
    a = await pg.evaluate(AL)
    ok('applying a correction asks with an alert: a dialog to VoiceOver, named by its title, described by its message, modal', a and a['modal'] == 'true' and a['labelled'] and a['described'], a)
    ok('the title says what will happen, the message gives from and to', a and a['title'] == f'Change {name}’s phone number?' and 'From “' in a['msg'] and '(203) 555-0199' in a['msg'], a and (a['title'], a['msg']))
    ok('Cancel leads, the action trails, named for what it does (no OK)', a and [b['t'] for b in a['btn']] == ['Cancel', 'Change'] and a['btn'][0]['x'] < a['btn'][1]['x'], a and a['btn'])
    ok('the action is the default (focused); everything behind is out of reach', a and a['focus'] == 'Change' and a['inertBehind'], a and (a['focus'], a['inertBehind']))
    await pg.keyboard.press('Tab'); f1 = await pg.evaluate("document.activeElement.textContent")
    await pg.keyboard.press('Tab'); f2 = await pg.evaluate("document.activeElement.textContent")
    ok('Tab stays inside the alert', (f1, f2) == ('Cancel', 'Change'), (f1, f2))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    gone = await pg.evaluate("[!document.querySelector('.n522-al'), EMPLOYEES.find(x=>x.id===__p).phone===__old, !document.getElementById('dirPanel').closest('[inert]')]")
    ok('Esc cancels: nothing changes, and the page is usable again', gone == [True, True, True], gone)
    await pg.evaluate(REVIEW); await until(pg, "!!document.querySelector('.n522-al')", 2000)
    await pg.keyboard.press('Meta+Period' if await pg.evaluate("/Mac/.test(navigator.platform)||/Macintosh/.test(navigator.userAgent)") else 'Control+Period'); await pg.wait_for_timeout(300)
    ok('⌘. (Ctrl+. off a Mac) cancels too', await pg.evaluate("!document.querySelector('.n522-al') && EMPLOYEES.find(x=>x.id===__p).phone===__old"), None)
    await pg.evaluate(REVIEW); await until(pg, "!!document.querySelector('.n522-al')", 2000)
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
    ch = await pg.evaluate("[!document.querySelector('.n522-al'), EMPLOYEES.find(x=>x.id===__p).phone]")
    ok('Return chooses the action: the phone number is changed', ch == [True, '(203) 555-0199'], ch)

    # a destructive alert has no default
    await pg.evaluate("window.__r=null; void pvxN522Alert({title:'Replace your changes with the shared directory?',message:'Changes on this computer that haven’t been published will be lost.',action:'Replace',destructive:true}).then(v=>window.__r=v)")
    await until(pg, "!!document.querySelector('.n522-al')", 2000)
    d = await pg.evaluate(AL)
    ok('a destructive action is red and not the default: focus waits on the alert itself', d and d['focus'] == 'box' and d['btn'][1]['c'] in ('rgb(255, 138, 128)', 'rgb(179, 38, 30)'), d and (d['focus'], d['btn']))
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    ok('Return doesn’t choose a destructive action', await pg.evaluate("!!document.querySelector('.n522-al') && window.__r===null"), None)
    await pg.click('.n522-al-can'); await pg.wait_for_timeout(250)
    ok('Cancel answers no', await pg.evaluate("window.__r===false && !document.querySelector('.n522-al')"), None)

    # removing an introduction: no question, Undo puts it back
    await pg.evaluate("dirEditMode=true; const e=EMPLOYEES[3]; window.__i=e.id; e.intro={text:'Welcome',startDate:'2026-12-01',expiresAt:'2027-01-01',status:'published'}; saveEmployees(); render();")
    await pg.evaluate("introRemove(__i)"); await pg.wait_for_timeout(400)
    t = await pg.evaluate("[!document.querySelector('.n522-al'), !EMPLOYEES.find(x=>x.id===__i).intro, (document.getElementById('toast').textContent||''), !!document.querySelector('#toast .toast-act')]")
    ok('removing an introduction acts at once, with Undo (no question)', t[0] and t[1] and t[2].startswith('Introduction removed') and t[3], t)
    await pg.click('#toast .toast-act'); await pg.wait_for_timeout(400)
    ok('Undo puts the introduction back', await pg.evaluate("!!EMPLOYEES.find(x=>x.id===__i).intro && EMPLOYEES.find(x=>x.id===__i).intro.text==='Welcome'"), None)
    await pg.evaluate("dirEditMode=false; closeDrawer()"); await pg.wait_for_timeout(500)

    # the discard question is an alert, and the sheet waits for the answer
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(600)
    await pg.fill('#f-firstName', 'Test'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    q = await pg.evaluate("""(()=>{const a=document.querySelector('.n508-ask'); return a && {role:a.getAttribute('role'), named:!!document.getElementById(a.getAttribute('aria-labelledby')),
      fields:!!document.getElementById('f-firstName').closest('[inert]'), add:!![...document.querySelectorAll('.add-modal button')].find(b=>/Add contact/.test(b.textContent)&&b.closest('[inert]')),
      focus:document.activeElement.textContent}})()""")
    ok('the discard question is an alert to VoiceOver, named by its question', q and q['role'] == 'alertdialog' and q['named'], q)
    ok('while it waits, the sheet’s fields and its Cancel / Add contact are out of reach', q and q['fields'] and q['add'], q)
    await pg.click('.n508-keep'); await pg.wait_for_timeout(300)
    k = await pg.evaluate("[!document.querySelector('.n508-ask'), !document.getElementById('f-firstName').closest('[inert]'), document.getElementById('f-firstName').value]")
    ok('Keep editing gives the sheet back as it was', k == [True, True, 'Test'], k)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400); await pg.click('.n508-discard'); await pg.wait_for_timeout(500)
    ok('no browser boxes appeared, and no page errors', await pg.evaluate("window.__boxes.length===0") and not errs, (await pg.evaluate("window.__boxes"), errs))
    await ctx.close()

    # iPhone: the discard question stacks like an action sheet, the tab bar stays clear of the sheet, the alert fits
    for dark in (True, False):
        look = 'dark' if dark else 'light'
        ctx, pg, errs = await dir522(br, vp=(390, 844), dark=dark, touch=True)
        await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(700)
        tb = await pg.evaluate("getComputedStyle(document.getElementById('viewSeg')).visibility")
        ok(f'iPhone ({look}): the tab bar isn’t shown beside an open sheet', tb == 'hidden', tb)
        await pg.fill('#f-firstName', 'Test'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        o = await pg.evaluate("[...document.querySelectorAll('.n508-ask button')].map(b=>[b.textContent,Math.round(b.getBoundingClientRect().y)])")
        ok(f'iPhone ({look}): the choices stack like an action sheet, Discard first and Keep editing last', len(o) == 2 and o[0][0] == 'Discard' and o[0][1] < o[1][1], o)
        await pg.click('.n508-discard'); await pg.wait_for_timeout(600)
        tb = await pg.evaluate("getComputedStyle(document.getElementById('viewSeg')).visibility")
        ok(f'iPhone ({look}): the tab bar comes back when the sheet closes', tb == 'visible', tb)
        await pg.evaluate(REVIEW); await until(pg, "!!document.querySelector('.n522-al')", 2000)
        a = await pg.evaluate(AL)
        ok(f'iPhone ({look}): the alert fits the screen with 44 pt buttons, and the tab bar steps aside', a and a['box'][0] >= 24 and a['box'][0] + a['box'][2] <= a['vw'] - 24 and all(b['h'] >= 44 for b in a['btn'])
           and await pg.evaluate("getComputedStyle(document.getElementById('viewSeg')).visibility") == 'hidden', a and (a['box'], a['btn']))
        await shot(pg, f't522-iphone-{look}-alert')
        await pg.click('.n522-al-can'); await pg.wait_for_timeout(300)
        ok(f'iPhone ({look}): no page errors', not errs, errs)
        await ctx.close()
