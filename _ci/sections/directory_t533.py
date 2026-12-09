"""n533 · Directory against the HIG: VoiceOver (Machine learning, Generative AI: nothing to change)."""
from core import *
from helpers import *
from directory_t530 import dir530

FIRST = "[...document.querySelectorAll('#empGrid .emp-card')].find(c=>c.getClientRects().length)"


def lines(snap):
    return [l.strip() for l in snap.split('\n') if l.strip()]


@section(id='t533', title='n533 · Directory: a person is read name first, then role, department and contact; initials are never read; a profile’s sections are headings and its department is read once; the search is a landmark; Organization’s legend is left out and its chart points to the outline',
         apps=['directory'], topics=['voiceover', 'accessibility'], engines=('chromium', 'webkit'))
async def s_t533(br):
    ctx, pg, errs = await dir530(br)
    ok('the page carries n533', await pg.evaluate("!!window.pvxN533"), None)

    # a card, as VoiceOver reads it
    info = await pg.evaluate("(()=>{const c=%s; c.id='n533c'; return [c.querySelector('.emp-name').textContent.trim(), (c.querySelector('.emp-visual-role')||{}).textContent, c.dataset.dept]})()" % FIRST)
    snap = await pg.locator('#n533c').aria_snapshot()
    L = lines(snap)
    head = next((i for i, l in enumerate(L) if l.startswith('- heading')), -1)
    before = ' '.join(L[:head])
    ok('nothing about the person is read before their name except their star (it read “AM, Administration, Liaison” first)', head > 0 and 'text:' not in before, L[:head + 1])
    after = ' '.join(L[head:])
    role = (info[1] or '').strip()
    ok('… after the name come the role and the department, each once', role and after.count(role) >= 1 and after.count(info[2]) == 1 and after.index(role) < after.index(info[2]), [info, L])
    ini = await pg.evaluate("(()=>{const c=document.getElementById('n533c'); const a=c.querySelector('.emp-avatar-wrap'); return a?a.closest('[aria-hidden=true]')!==null:true})()")
    ok('a card’s initials (its picture) are hidden from VoiceOver', ini is True, ini)
    lm = await pg.evaluate("(()=>{const s=document.querySelector('[role=search]'); return s?[s.getAttribute('aria-label'), !!s.querySelector('#searchInput')]:null})()")
    ok('the search field is a search landmark the rotor can find', lm == ['Directory', True], lm)
    await pg.fill('#searchInput', 'galano'); await pg.wait_for_timeout(500)
    n = await pg.evaluate("document.getElementById('resultsCount').getAttribute('aria-live')+'|'+document.getElementById('resultsCount').textContent.trim()")
    ok('a search is announced with how many people it found (unchanged)', n.startswith('polite|32 of'), n)
    await pg.fill('#searchInput', ''); await pg.wait_for_timeout(400)

    # a profile
    pid = await pg.evaluate("+%s.dataset.id" % FIRST)
    await pg.evaluate("openDrawer(%d)" % pid); await pg.wait_for_timeout(1200)
    snap = await pg.locator('#drawer').aria_snapshot()
    L = lines(snap)
    heads = [l for l in L if l.startswith('- heading')]
    ok('a profile’s sections are headings the rotor can move between (it found only the name)', any('"Contact" [level=3]' in h for h in heads) and any('"Reporting" [level=3]' in h for h in heads) and any('"Weekly schedule" [level=3]' in h for h in heads), heads)
    ok('… the weekly schedule’s heading holds its disclosure button, not the other way round', any(l.startswith('- heading "Weekly schedule"') for l in L) and not any('button "Weekly schedule"' in L[i] and i + 1 < len(L) and L[i + 1].startswith('- heading') for i in range(len(L))), L)
    ok('… the department is read once beside the role (it was “Liaison · Administration Administration”)', not any(l.endswith(info[2] + ' ' + info[2]) for l in L) and sum(l.count(info[2]) for l in L if l.startswith('- text')) == 1, [l for l in L if l.startswith('- text')][:4])
    ok('… and no initials before the name', not any(l == '- text: ' + ''.join(w[0] for w in info[0].split()[:2]) for l in L), L[:4])
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)

    # Organization
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(900)
    o = await pg.evaluate("(()=>{const v=document.querySelector('#orgView .oc-viewport'), d=document.getElementById(v.getAttribute('aria-describedby')||'x'); return [v.getAttribute('aria-label'), d?d.textContent:null, [...document.querySelectorAll('#orgView .oc-initials')].every(i=>i.getAttribute('aria-hidden')==='true'), [...document.querySelectorAll('#orgView .oc-legend')].every(i=>i.getAttribute('aria-hidden')==='true')]})()")
    ok('the chart is named “Organization chart” and says the List shows the same structure as an outline (it said “Scroll horizontally to explore”)', o[0] == 'Organization chart' and o[1] and 'outline' in o[1], o)
    ok('… a person on the chart is read without their initials (“Joe Beck”, not “JB Joe Beck”)', o[2] is True, o)
    ok('… and the legend of line styles is left out', o[3] is True, o)
    await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#orgView [role=radio]')].find(b=>/^List$/.test(b.textContent.trim())); b&&b.click()})()"); await pg.wait_for_timeout(800)
    snap = await pg.locator('#orgView').aria_snapshot()
    ok('… in List the legend isn’t read either (it read “Reports to Shared Reporting”)', 'Shared Reporting' not in snap.split('navigation')[0], snap[:400])
    await pg.evaluate("setView('directory')"); await pg.wait_for_timeout(600)

    # editing: the role is its own field, not read twice
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(900)
    e = await pg.evaluate("document.querySelectorAll('#empGrid .emp-card .n533-sr').length")
    ok('while editing, the role is its own field and isn’t added again for VoiceOver', e == 0, e)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(600)
    e = await pg.evaluate("document.querySelectorAll('#empGrid .emp-card .n533-sr').length")
    ok('… and comes back when editing ends', e > 50, e)
    ok('no page errors', not errs, errs)
    await ctx.close()
