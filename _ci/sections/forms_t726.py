"""n726 · Forms against the HIG: Image wells, Pickers, Segmented controls (round 27 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF; no names."""
from core import *
from forms_t700 import forms700, add700

PICK = "(t=>{const e=[...document.querySelectorAll('.bitem')].find(x=>x.textContent.includes(t));if(e)e.click();return !!e})"
SEG = """(()=>[...document.querySelectorAll('.map-bar .seg,.insp .seg')].map(g=>({n:g.getAttribute('aria-label'),w:[...g.children].map(b=>Math.round(b.getBoundingClientRect().width)),
  h:Math.min(...[...g.children].map(b=>Math.round(b.getBoundingClientRect().height))),t:[...g.children].map(b=>b.textContent),tip:[...g.children].map(b=>b.title),cut:[...g.children].some(b=>b.scrollWidth>b.clientWidth+1),in:[...g.children].every(b=>b.getBoundingClientRect().right<=g.getBoundingClientRect().right)})))()"""
CR = """(()=>{const n=s=>s.match(/[\\d.]+/g).map(Number),l=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])},r=(a,b)=>{a=l(a);b=l(b);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
  const g=document.querySelector('.map-bar .seg'),b=g.querySelector('[aria-checked=true]'),t=n(getComputedStyle(g).backgroundColor),p=n(getComputedStyle(document.querySelector('.map-bar')).backgroundColor),a=t[3]===undefined?1:t[3],tr=[0,1,2].map(i=>t[i]*a+p[i]*(1-a)),s=n(getComputedStyle(b).backgroundColor);
  return {track:+r(s,tr).toFixed(2),text:+r(n(getComputedStyle(b).color),s).toFixed(2),edge:getComputedStyle(b).boxShadow}})()"""
KIND = "(()=>({k:(document.querySelector('.insp [data-type][aria-checked=true]')||{dataset:{}}).dataset.type,h:(document.querySelector('.insp h3')||{}).textContent,pick:!!document.querySelector('#bq'),toast:[...document.querySelectorAll('.toast')].map(e=>e.textContent),sugg:!!document.querySelector('.insp .sugg')}))()"


@section(id='t726', title='n726 · Forms: Image wells, Pickers, Segmented controls (equal segments, the chosen one plainly chosen, tooltips, a kind that clears a field says so and offers Undo)',
         apps=['forms'], topics=['controls', 'color', 'touch', 'undo'], engines=('chromium', 'webkit'))
async def s_t726(br):
    allerrs = []
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(500); await pg.evaluate(PICK, 'signature'); await pg.wait_for_timeout(500)
    g = await pg.evaluate(SEG); c = await pg.evaluate(CR)
    ok('n726: each segmented control\'s segments are equal in width and hold their labels, and View reads Boxes | Preview',
       len(g) == 2 and all(max(x['w']) - min(x['w']) <= 1 and not x['cut'] and x['in'] for x in g) and g[0]['t'] == ['Boxes', 'Preview'], g)
    ok('n726: every segment has a tooltip, and a kind that would clear the box\'s field says so before it\'s chosen',
       all(all(x['tip']) for x in g) and ['clears' in t for t in g[1]['tip']] == [True, True, False, True], g[1]['tip'])
    ok('n726: in dark the chosen segment stands out from its track (1.04 : 1 before), its label over 4.5 : 1', c['track'] >= 1.7 and c['text'] >= 4.5, c)
    # choosing the kind it already has changes nothing; one that doesn't fit says so and can be undone
    k0 = await pg.evaluate(KIND); await pg.click('.insp [data-type=signature]'); await pg.wait_for_timeout(300); k1 = await pg.evaluate(KIND)
    ok('n726: pressing the kind a box already has changes nothing (it confirmed Pravix\'s suggestion)', k0['sugg'] and k1['sugg'], (k0, k1))
    await pg.click('.insp [data-type=text]'); await pg.wait_for_timeout(400); k2 = await pg.evaluate(KIND)
    await (pg.click('.toast .undo') if any('Undo' in t for t in k2['toast']) else pg.wait_for_timeout(10)); await pg.wait_for_timeout(500); k3 = await pg.evaluate(KIND)
    ok('n726: a kind the field can\'t fill says what was cleared, with Undo that puts the field and the kind back',
       k2['k'] == 'text' and k2['pick'] and any('can’t fill a text box' in t and 'Undo' in t for t in k2['toast']) and k3['k'] == 'signature' and k3['h'] == k0['h'], (k2, k3))
    await pg.click('.insp [data-type=date]'); await pg.wait_for_timeout(300); n1 = len((await pg.evaluate(KIND))['toast'])
    await pg.evaluate("document.querySelector('[data-src=\"sign.owner_date\"]').click()"); await pg.wait_for_timeout(400); k4 = await pg.evaluate(KIND)
    ok('n726: the notice goes once something else changes, so its Undo can\'t undo the wrong thing', n1 >= 1 and not any('can’t fill' in t for t in k4['toast']), (n1, k4))
    # pop-up: a choice another box has says so
    await pg.evaluate(PICK, 'Agree'); await pg.wait_for_timeout(300)
    await pg.evaluate("(document.querySelector('[data-act=change]')||{click(){}}).click()"); await pg.wait_for_timeout(200)
    await pg.evaluate("document.querySelector('[data-src=\"aftercare.care\"]').click()"); await pg.wait_for_timeout(300)
    await pg.select_option('#bopt', 'private'); await pg.wait_for_timeout(400)
    own = await pg.evaluate("document.querySelector('#bopt').selectedOptions[0].textContent")
    await pg.evaluate("document.activeElement.blur();document.querySelector('.page .box.on').focus()")
    await pg.evaluate("""(()=>{const d=new DataTransfer();const f=k=>document.activeElement.dispatchEvent(new ClipboardEvent(k,{bubbles:true,cancelable:true,clipboardData:d}));f('copy');f('paste')})()"""); await pg.wait_for_timeout(500)
    opts = await pg.evaluate("[...document.querySelectorAll('#bopt option')].map(o=>o.textContent)")
    ok('n726: the aftercare menu says which choice another box already has', own == 'Private cremation' and 'Private cremation · on another box' in opts and 'Communal cremation' in opts, (own, opts))
    allerrs += errs; await ctx.close()

    ctx, pg, errs = await forms700(br, vp=(320, 568), dark=False, touch=True)
    await add700(pg); await pg.wait_for_timeout(500); await pg.evaluate(PICK, 'signature'); await pg.wait_for_timeout(700)
    s = await pg.evaluate(SEG); sc = await pg.evaluate(CR)
    await pg.evaluate("document.documentElement.style.fontSize='200%'"); await pg.wait_for_timeout(400); b = await pg.evaluate(SEG)
    allerrs += errs; await ctx.close()
    ok('n726: on a small iPhone in light too, 44 pt tall; at 200 % text the four kinds take two rows, still equal and whole',
       all(max(x['w']) - min(x['w']) <= 1 and not x['cut'] and x['in'] and x['h'] >= 44 for x in s + b) and b[1]['w'][0] > 100 and sc['text'] >= 7, (s, b, sc))
    ctx, pg, errs = await forms700(br, dark=True, ic=True)
    await add700(pg); await pg.wait_for_timeout(400); i = await pg.evaluate(CR); allerrs += errs; await ctx.close()
    ok('n726: with Increase Contrast the chosen segment is outlined, its label at 7 : 1', 'inset' in i['edge'] and i['text'] >= 7, i)
    ok('n726: no page errors', not allerrs, allerrs[:3])
