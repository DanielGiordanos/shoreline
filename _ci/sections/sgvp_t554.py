"""SGVP — the n554 build's own checks (Dec 22 2026): HIG Image views, Text views, Web views. Assessment and Assets left out.
A profile's photo and its mentor's photo were buttons ("Profile photo") with a pointing hand for everyone, though they only
do something while the coordinator edits; the images had no name, and the hero cutout was read as "Intern cutout".
Mentors' text couldn't be selected (the reorder style applied at all times). No page embeds web content."""
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
SLUGS = ['alexa-vander-ploeg', 'benjamin-kerns', 'jordan-hanson', 'kristi-wenger', 'marissa-peck', 'rachel-eberle', 'sarah-herron']
PH = """(()=>{const a=document.querySelector('.avatar-wrap'),m=document.getElementById('mentorAvatar'),c=document.getElementById('heroCutoutImg');
  return {edit:document.body.classList.contains('edit-mode'), name:document.querySelector('.hero-name').textContent.trim(), mentor:(document.querySelector('[data-key=mentorName]')||{}).textContent,
    a:[a.getAttribute('role'), a.getAttribute('aria-label'), a.getAttribute('tabindex'), (a.querySelector('img')||{alt:'(no img)'}).alt, getComputedStyle(a).cursor],
    m:[m.getAttribute('role'), m.getAttribute('aria-label'), m.getAttribute('tabindex'), (m.querySelector('img')||{alt:'(no img)'}).alt],
    cut:c?c.getAttribute('alt'):''}; })()"""


async def page(br, path, user):
    ctx, pg, errs = await new_page(br, user=user)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s554', title='n554 · SGVP · Image views and Text views: photos are named images, buttons only while editing; Mentors’ text can be selected',
         apps=['sgvp'], topics=['images', 'text'], engines=('chromium', 'webkit'))
async def s_s554(br):
    errs = []
    # 1. every profile, as an intern: the photos are images named for their person, not buttons; the cutout is decorative
    bad = []
    for s in SLUGS:
        ctx, pg, e = await page(br, f'sgvp/interns/{s}/', INTERN)
        r = await pg.evaluate(PH)
        okk = (not r['edit'] and r['a'][0] == 'none' and r['a'][2] is None and r['a'][4] == 'default' and r['a'][3] in (r['name'], '(no img)')
               and r['m'][0] in ('none', 'img') and r['m'][2] is None and r['m'][3] in (r['mentor'], '(no img)') and r['cut'] == '')
        if not okk: bad.append((s, r))
        errs += e; await ctx.close()
    ok('Image views · 7 profiles (an intern viewing): the photo and the mentor’s photo are images named for who’s in them, not buttons; the cutout is skipped', not bad, bad[:2])
    # 2. the coordinator editing: they're buttons that say what they do; done editing, they go back to images
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/', ADMIN)
    r1 = await pg.evaluate(PH)
    await pg.evaluate("document.body.classList.remove('edit-mode')"); await pg.wait_for_timeout(300)
    r2 = await pg.evaluate(PH)
    await pg.evaluate("document.body.classList.add('edit-mode')"); await pg.wait_for_timeout(300)
    r3 = await pg.evaluate(PH)
    ok('Image views · while editing, the photos are buttons: “Change profile photo”, “Change mentor photo”',
       r1['edit'] and r1['a'][:3] == ['button', 'Change profile photo', '0'] and r1['m'][:3] == ['button', 'Change mentor photo', '0'] and r1['a'][3] == 'Kristi Wenger', r1)
    ok('Image views · done editing, they go back to named images; editing again makes them buttons again', r2['a'][0] == 'none' and r2['m'][0] in ('none', 'img') and r3['a'][0] == 'button', (r2, r3))
    errs += e; await ctx.close()
    # 3. Mentors: a pair's text can be selected (as an intern); a reorder (edit mode) still turns selection off
    ctx, pg, e = await page(br, 'sgvp/mentors/', INTERN)
    t = await pg.evaluate("""(()=>{const r=document.querySelector('.pair-row'); const sel=window.getSelection(); sel.removeAllRanges(); const rg=document.createRange(); const n=r.querySelector('.intern-card .mentor-info')||r.querySelector('.intern-card')||r; rg.selectNodeContents(n); sel.addRange(rg);
      const us=getComputedStyle(r).userSelect||getComputedStyle(r).webkitUserSelect; document.body.classList.add('edit-mode'); const us2=getComputedStyle(r).userSelect||getComputedStyle(r).webkitUserSelect; document.body.classList.remove('edit-mode');
      return [us, us2, sel.toString().trim().length>5]})()""")
    ok('Text views · Mentors: an intern’s details and a mentor’s certifications can be selected and copied (they couldn’t); reordering still turns it off', t[0] != 'none' and t[1] == 'none' and t[2], t)
    # 4. web views: nothing embedded anywhere
    n = await pg.evaluate("document.querySelectorAll('iframe,embed,object,webview').length")
    ok('Web views · no embedded web content (nothing to apply)', n == 0, n)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
