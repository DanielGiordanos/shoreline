"""n704 · Forms against the HIG: Typography, Writing, Charting data (round 5 of Forms' own pass).
Forms on the fake Firebase, signed in as Daniel, with the synthetic test PDF from forms_t700 (fictional names only)."""
import os, re
from core import *
from forms_t700 import forms700, add700

NAME704 = "(()=>{const i=document.querySelector('#tname');return [i.scrollWidth,i.clientWidth]})()"


@section(id='t704', title='n704 · Forms: Typography, Writing, Charting data (failures in one pattern, a fictional doctor in the test copy, no ⌘K on touch, the form\'s name not cut off at larger text)',
         apps=['forms'], topics=['typography', 'writing', 'text-size'], engines=('chromium', 'webkit'))
async def s_t704(br):
    src = open(os.path.join(BUILD, 'forms', 'index.html'), encoding='utf-8').read()
    # 1 · Writing: every failure Forms shows reads "Couldn't <do what> — <how to fix it>"
    msgs = re.findall(r"err\('([^']+)'\)", src) + re.findall(r"new Error\('([^']+)'\); pe\.plain", src) + re.findall(r"e\.plain\?e\.message:'([^']+)'", src)
    bad = [m for m in msgs if not (m.startswith('Couldn’t ') and ' — ' in m)]
    ctx, pg, errs = await forms700(br, dark=True)
    async with pg.expect_file_chooser() as fc:
        await pg.evaluate("document.querySelector('main [data-act=\"upload\"]').click()")
    await (await fc.value).set_files(files=[{'name': 'big-test.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4\n' + b'0' * (15 * 1024 * 1024 + 10)}])
    await pg.wait_for_timeout(500)
    big = await pg.evaluate("[...document.querySelectorAll('.toast')].map(t=>t.textContent.trim())")
    await ctx.close()
    ok('n704: every failure Forms shows follows one pattern, "Couldn’t <do what> — <how to fix it>" (five said "Not saved", "That PDF is…", "This PDF is…" or "on your computer")',
       len(msgs) >= 6 and not bad and any(t.startswith('Couldn’t add that PDF — it’s over 15 MB') for t in big), {'bad': bad, 'shown': big})
    # 2 · Writing: Show with Rosie's test copy names a fictional doctor, as "Dr. <Last name>"
    doc = re.findall(r"doctor:'([^']*)'", src)
    ok('n704: Show with Rosie\'s test copy names a fictional doctor, "Dr. Sample" (it named a real Shoreline doctor)',
       doc == ['Dr. Sample'] and 'Downes' not in src, doc)
    # 3 · Writing: the ⌘K hint shows only where there's a keyboard and a pointer
    kbd = {}
    for k, vp, touch in (('mac', (1440, 900), False), ('ipad', (820, 1180), True), ('iphone', (390, 844), True)):
        ctx, pg, errs = await forms700(br, vp=vp, dark=True, touch=touch)
        kbd[k] = await pg.evaluate("(()=>{const k=document.querySelector('.srch kbd');return !!k&&k.getBoundingClientRect().width>0})()")
        await ctx.close()
    ok('n704: the ⌘K hint shows on a Mac, not on a touch iPad or iPhone (it showed everywhere)', kbd == {'mac': True, 'ipad': False, 'iphone': False}, kbd)
    # 4 · Typography: the form's name isn't cut off at larger text on a Mac or iPad
    nm = {}
    for k, vp, touch, fs in (('mac 100%', (1440, 900), False, '100%'), ('mac 200%', (1440, 900), False, '200%'), ('ipad 200%', (820, 1180), True, '200%')):
        ctx, pg, errs = await forms700(br, vp=vp, dark=True, touch=touch)
        if fs != '100%': await pg.evaluate(f"document.documentElement.style.fontSize='{fs}'")
        await add700(pg); await pg.wait_for_timeout(400)
        nm[k] = await pg.evaluate(NAME704)
        await ctx.close()
    ok('n704: the form\'s name shows in full at 200 % text on a Mac and an iPad (it was cut to 68 % and 40 %)',
       all(w <= c + 2 for w, c in nm.values()), nm)
    ok('n704: no errors on the page', not errs, errs[:3])
