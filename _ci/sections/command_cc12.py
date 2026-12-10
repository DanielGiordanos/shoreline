"""Pravix Command Center — how figures move (Dec 10 2026, command/numbers.js).
Daniel: "Is there a way to make the numbers motion look more premium?", then "Across the command center".
cc12-num   a figure that changes rolls only its changed digits, up or down; a large figure counts up once, when it comes into view;
           the text is the real figure all the while (the count and the old digits are drawn by the stylesheet); a vital never
           counts and rolls only between two readings; nothing moves with Reduce motion on, or in an automated browser unless a
           check asks for it."""
from core import ok, section
from command_cc1 import cc, wait, opened
from command_cc4 import CLOCK
from command_cc11 import SEED11, READY11

ON = "window.ccNumMotion = true;"
REC = """window.__numRec = []; document.addEventListener('DOMContentLoaded', function () {
  new MutationObserver(function (ms) { ms.forEach(function (m) { var t = m.target; if (t.id === 'ccMoProjected' && m.attributeName === 'data-num-show' && t.hasAttribute('data-num-show'))
    window.__numRec.push([t.textContent, t.getAttribute('data-num-show'), t.classList.contains('cc-num-count')]); }); })
  .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-num-show'] }); });"""


@section(id='cc12-num', title='Command Center · figures: changed digits roll up or down, large figures count up once in view, the text is always the real figure, vitals never count, and Reduce motion stops all of it',
         apps=['command'], topics=['behaviour', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc12_num(br):
    c, p, e = await cc(br, extra=CLOCK + SEED11 + ON + REC, path='#money')
    await opened(p); await wait(p, READY11, 12000); await p.wait_for_timeout(900)
    seen = await p.evaluate("window.__numRec")
    ok('A large figure counts up as it comes into view, from $0, rising, drawn over the real one: its text is the final figure all along',
       len(seen) >= 3 and seen[0][1] == '$0' and all(x[0] == '$15,700' and x[2] for x in seen)
       and [int(x[1].replace('$', '').replace(',', '')) for x in seen] == sorted(int(x[1].replace('$', '').replace(',', '')) for x in seen) and seen[-1][1] == '$15,700', seen[:3] + seen[-2:])
    end = await p.evaluate("""(()=>{const el=document.getElementById('ccMoProjected');return [el.textContent,el.classList.contains('cc-num-count'),el.hasAttribute('data-num-show')]})()""")
    ok('…and ends on it, leaving nothing behind', end == ['$15,700', False, False], end)
    await p.click('#ccTabs a[data-view=insights]'); await p.wait_for_timeout(300); await p.click('#ccTabs a[data-view=money]')
    await wait(p, "!!document.getElementById('ccMoProjected')", 4000)
    ok('Once a sign-in: back on the tab, it doesn’t count again', await p.evaluate("document.getElementById('ccMoProjected').classList.contains('cc-num-count')") is False)
    await p.click('#ccMoTargetEdit'); await p.fill('#ccMoTargetIn', '20450'); await p.click('#ccMoTargetSave')
    await wait(p, "document.getElementById('ccMoTarget').textContent==='$20,450'", 3000)
    r = await p.evaluate("""(()=>{const el=document.getElementById('ccMoTarget');return {text:el.textContent,roll:[...el.querySelectorAll('.cc-num-r')].map(s=>[s.className,s.getAttribute('data-o'),s.textContent])}})()""")
    ok('A changed figure rolls only its changed digits, the old ones drawn leaving, up for a rise; its text is the new figure',
       r == {'text': '$20,450', 'roll': [['cc-num-r is-up', '0', '4'], ['cc-num-r is-up', '0', '5']]}, r)
    await p.wait_for_timeout(800)
    ok('…and settles back to plain text', await p.evaluate("document.getElementById('ccMoTarget').innerHTML") == '$20,450')
    await p.click('#ccMoTargetEdit'); await p.fill('#ccMoTargetIn', '20400'); await p.click('#ccMoTargetSave')
    await wait(p, "document.getElementById('ccMoTarget').textContent==='$20,400'", 3000)
    ok('A fall rolls down', await p.evaluate("[...document.querySelectorAll('#ccMoTarget .cc-num-r')].map(s=>s.className+':'+s.getAttribute('data-o')+'>'+s.textContent)") == ['cc-num-r is-down:5>0'])
    v = await p.evaluate("""(()=>{const root=document.createElement('div');root.id='ccNumT';root.innerHTML='<dl class="cc-vitals"><div class="cc-vital" data-k="hr"><dt>HR</dt><dd><b class="x">–</b></dd></div></dl>';
      document.body.appendChild(root);const b=()=>root.querySelector('b');const out=[];
      ccNum.scan(root); out.push(b().classList.contains('cc-num-count'));
      b().textContent='88'; ccNum.scan(root); out.push(b().querySelectorAll('.cc-num-r').length, b().classList.contains('cc-num-count'));
      root.querySelector('b').replaceWith(Object.assign(document.createElement('b'),{textContent:'92'})); ccNum.scan(root); out.push(b().textContent,[...b().querySelectorAll('.cc-num-r')].map(s=>s.className+':'+s.getAttribute('data-o')+'>'+s.textContent).join(','));
      root.remove(); return out})()""")
    ok('A vital never counts; it appears from “–” as it is, and rolls only from one reading to the next', v == [False, 0, False, '92', 'cc-num-r is-up:8>9,cc-num-r is-up:8>2'], v)
    f = await p.evaluate("[ccNum.parse('$15,700'), ccNum.parse('−$3,500'), ccNum.parse('11%'), ccNum.parse('$15.7k'), ccNum.parse('Built-in'), ccNum.parse('12 min'), ccNum.format(ccNum.parse('$15,700'),1234.4), ccNum.format(ccNum.parse('$15.7k'),3.25)]")
    ok('Only figures move: a number with its $, sign, %, k or M, formatted the same way while it counts', [x and x['n'] for x in f[:4]] == [15700, -3500, 11, 15.7] and f[4] is None and f[5] is None and f[6:] == ['$1,234', '$3.3k'], f)
    ok('No script failed', e == [], e)
    await c.close()
    c, p, e = await cc(br, extra=CLOCK + SEED11, path='#money')
    await opened(p); await wait(p, READY11, 12000)
    ok('In an automated browser, unless a check asks, nothing moves', await p.evaluate("document.querySelectorAll('.cc-num-count, .cc-num-r').length") == 0)
    await c.close()
    c, p, e = await cc(br, extra=CLOCK + SEED11 + ON, path='')
    await p.emulate_media(reduced_motion='reduce'); await p.goto(p.url.split('#')[0] + '#money')
    await opened(p); await wait(p, READY11, 12000)
    ok('With Reduce motion on, nothing counts or rolls', await p.evaluate("document.querySelectorAll('.cc-num-count, .cc-num-r').length") == 0)
    await c.close()
