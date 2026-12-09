"""Client Check-In — the n491 build's own checks (Dec 7 2026): HIG Toggles, Virtual keyboards, Activity rings.
While Email's suggestions were open, Return (the iPad keyboard's "next") did nothing: the list couldn't be used from a
keyboard, and it stayed open even for a complete address ("alex@gmail.com" offered "alex@gmail.com")."""
from core import *
from helpers import *

ST = """()=>{const e=document.getElementById('email'),s=document.getElementById('emailSuggestions');
return {open:s.style.display!=='none'&&s.children.length>0,opts:[...s.querySelectorAll('button')].map(b=>b.getAttribute('data-email')),
hl:[...s.querySelectorAll('button.hl')].map(b=>b.getAttribute('data-email')),ad:e.getAttribute('aria-activedescendant'),exp:e.getAttribute('aria-expanded'),
role:e.getAttribute('role'),lrole:s.getAttribute('role'),orole:[...s.querySelectorAll('button')].map(b=>b.getAttribute('role')),
val:e.value,focus:document.activeElement.id,step:current}}"""


async def step2(br, path, touch=False):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=touch, dark=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(900)
    await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(300)
    for f, v in (('first', 'Alex'), ('last', 'Rivera'), ('phone', '2035550134')):
        await pg.fill('#' + f, v)
    await pg.focus('#email')
    return ctx, pg, errs


@section(id='c491', title='n491 · Check-In · Virtual keyboards: Return works in Email while its suggestions are open; the list works from a keyboard',
         apps=['checkin'], topics=['virtual-keyboards', 'keyboard'], engines=('chromium', 'webkit'))
async def s_c491(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await step2(br, path)
        await pg.keyboard.type('alex@gmail.com'); await pg.wait_for_timeout(300)
        full = await pg.evaluate(ST)
        ok(f'Virtual keyboards · {path}: a complete address isn’t offered back to the owner: the list closes (“alex@gmail.com” offered “alex@gmail.com”)',
           not full['open'] and full['exp'] == 'false', full)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
        s = await pg.evaluate(ST)
        ok(f'Virtual keyboards · {path}: Return (the keyboard’s “next”) then moves on to the reason step, as from every field (it did nothing)', s['step'] == 3, s)
        errs += e; await ctx.close()
        ctx, pg, e = await step2(br, path)
        await pg.keyboard.type('alex@gm'); await pg.wait_for_timeout(300)
        o = await pg.evaluate(ST)
        ok(f'Virtual keyboards · {path}: to VoiceOver Email is a combo box with an open list of options', o['open'] and o['role'] == 'combobox' and o['exp'] == 'true' and o['lrole'] == 'listbox' and set(o['orole']) == {'option'}, o)
        await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(150)
        h = await pg.evaluate(ST)
        ok(f'Virtual keyboards · {path}: Down highlights the first suggestion and VoiceOver is told which; focus stays in Email', h['hl'] == ['alex@gmail.com'] and h['ad'] and h['focus'] == 'email', h)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        p = await pg.evaluate(ST)
        ok(f'Virtual keyboards · {path}: Return takes the highlighted address and keeps the keyboard in Email', p['val'] == 'alex@gmail.com' and not p['open'] and p['focus'] == 'email' and p['step'] == 2, p)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
        ok(f'Virtual keyboards · {path}: … and the next Return moves on', await pg.evaluate("current") == 3, await pg.evaluate("current"))
        errs += e; await ctx.close()
        ctx, pg, e = await step2(br, path)
        await pg.keyboard.type('alex@gm'); await pg.wait_for_timeout(300)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        x = await pg.evaluate(ST)
        ok(f'Virtual keyboards · {path}: Escape closes the list and leaves the text as typed', not x['open'] and x['val'] == 'alex@gm' and x['focus'] == 'email', x)
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs)
