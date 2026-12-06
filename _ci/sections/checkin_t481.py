"""Client Check-In — the n481 build's own checks (Dec 5 2026): HIG Edit menus, Home Screen quick actions, Menus.
The language menu and the species list didn't work from the keyboard like the sex list: the arrow keys did nothing, Escape
didn't close the species list or dropped focus to the page, tabbing out left them open (two lists open at once), and the
species list always started on Dog. Holding a button, row or consent choice on the iPad selected its words and opened the
edit menu. A pasted email kept spaces around it and a leading "mailto:"."""
from core import *
from helpers import *

AT = """()=>{const a=document.activeElement;return [a.id||'',(a.querySelector&&(a.querySelector('.lang-option-name,.bc-name')||a)||a).textContent.trim().slice(0,16),
['langMenu','speciesPanel','sexPanel'].filter(i=>document.getElementById(i).classList.contains('open')).join(',')]}"""
US = "s=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e);return c.webkitUserSelect||c.userSelect}"


async def ci(br, path='checkin/', touch=False):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=touch)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


async def keys(pg, seq):
    out = []
    for k in seq:
        await pg.keyboard.press(k); await pg.wait_for_timeout(180); out.append(await pg.evaluate(AT))
    return out


@section(id='c481', title='n481 · Check-In · Edit menus, Home Screen quick actions, Menus: every list works the same from the keyboard; holding a control presses it instead of selecting its words; a pasted email is cleaned',
         apps=['checkin'], topics=['menus', 'keyboard', 'edit-menus'], engines=('chromium', 'webkit'))
async def s_c481(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await ci(br, path)
        # the language menu
        await pg.focus('#langTrigger')
        a = await keys(pg, ['Enter', 'ArrowDown', 'ArrowDown', 'End', 'Home', 'e', 'e'])
        b = await keys(pg, ['Escape'])
        ok(f'Menus · {path}: the language menu opens on the current language; ↓, End, Home and typing a letter move through it; Escape closes it and focus is back on its button',
           a[0][1] == 'English' and a[2][1] == 'Español' and a[3][1] == 'العربية' and a[4][1] == 'English' and a[5][1] == 'Español' and a[6][1] == 'English'
           and b[0][0] == 'langTrigger' and b[0][2] == '', [a, b])
        await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(200)
        c = await keys(pg, ['ArrowDown', 'ArrowDown', 'Enter'])
        lang = await pg.evaluate("activeLang")
        ok(f'Menus · {path}: ↓ opens it too, Return chooses (Español) and focus goes back to its button', c[1][1] == 'Español' and lang == 'Español' and c[2][0] == 'langTrigger' and c[2][2] == '', [c, lang])
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        d = await keys(pg, ['Tab'] * 10)
        ok(f'Menus · {path}: tabbing out of the language menu closes it (it stayed open over the form)', 'langMenu' not in d[-1][2] and d[-1][0] not in ('', 'langTrigger'), d[-2:])
        # the species list
        await pg.focus('#species')
        s1 = await keys(pg, ['Enter', 'ArrowDown', 'End', 'Home', 'g'])
        s2 = await keys(pg, ['Escape'])
        ok(f'Menus · {path}: the species list: ↓, End, Home and a letter move through it; Escape closes it and focus is back on the field (they did nothing)',
           [x[1] for x in s1] == ['Perro', 'Gato', 'Otro', 'Perro', 'Gato'] and s2[0][0] == 'species' and 'speciesPanel' not in s2[0][2], [s1, s2])
        s3 = await keys(pg, ['Enter', 'ArrowDown', 'Enter'])
        await pg.focus('#species'); s4 = await keys(pg, ['Enter'])
        await pg.focus('#species'); s5 = await keys(pg, ['Enter', 'Tab', 'Tab'])
        ok(f'Menus · {path}: the species list reopens on the chosen species (it always started on Dog), and tabbing out closes it (it stayed open beside the sex list)',
           s4[0][1] == 'Gato' and 'speciesPanel' not in s5[-1][2], [s3, s4, s5])
        # the sex list gains Home and End
        await pg.focus('#sex'); await pg.wait_for_timeout(200)
        await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('End'); await pg.wait_for_timeout(150)
        end = await pg.evaluate("(document.querySelector('#sexPanel .bc-opt.hl')||{}).textContent||''")
        await pg.keyboard.press('Home'); await pg.wait_for_timeout(150)
        home = await pg.evaluate("(document.querySelector('#sexPanel .bc-opt.hl')||{}).textContent||''")
        ok(f'Menus · {path}: the sex list takes Home and End too', home.startswith('Macho') and end and end != home, [home, end])
        await pg.keyboard.press('Escape')
        # the item the keyboard is on is ringed
        await pg.focus('#species'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        ring = await pg.evaluate("getComputedStyle(document.activeElement).outlineStyle")
        await pg.keyboard.press('Escape')
        ok(f'Menus · {path}: the item the keyboard is on has the accent ring (it had only the browser’s default ring)', ring == 'solid', ring)
        errs += e; await ctx.close()
        # edit menus: controls don't select their words; content does
        ctx, pg, e = await ci(br, path, touch=True)
        await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(300)
        ctl = {s: await pg.evaluate(US, s) for s in ['#next', '#back', 'label.choice', '.sigbox', '.dob-mode-btn', '.lang-option']}
        await pg.evaluate("current=3;update()"); await pg.wait_for_timeout(200); ctl['.normal-btn'] = await pg.evaluate(US, '.normal-btn')
        await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(200)
        con = {s: await pg.evaluate(US, s) for s in ['#cprLegal', '#reason']}
        ok(f'Edit menus · {path}: holding a control doesn’t select its words (buttons, rows, consent choices, signature boxes); legal text and typed answers stay selectable',
           all(v == 'none' for v in ctl.values()) and all(v in ('text', 'auto') for v in con.values()), [ctl, con])
        # a pasted email is cleaned
        await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(300)
        await pg.focus('#email'); await pg.keyboard.insert_text(' mailto:Ana@example.com ')
        await pg.evaluate("document.getElementById('email').dispatchEvent(new ClipboardEvent('paste',{bubbles:true}))"); await pg.wait_for_timeout(200)
        v1 = await pg.evaluate("document.getElementById('email').value")
        await pg.fill('#email', 'ana@example.com  '); await pg.locator('#email').blur(); await pg.wait_for_timeout(200)
        v2 = await pg.evaluate("document.getElementById('email').value")
        ok(f'Edit menus · {path}: a pasted email loses the spaces around it and a leading “mailto:” (it was sent that way)', v1 == 'Ana@example.com' and v2 == 'ana@example.com', [v1, v2])
        errs += e; await ctx.close()
    ok('No page errors (n481)', not errs, errs)
