"""Client Check-In — the n468 build's own checks (Dec 1 2026): HIG Collaboration and sharing, Drag and drop, Entering data.
A phone number with its country code was mangled ("+1 (203) 555-0134" became "(120) 355-5013"); the email was never
checked ("alex" and "alex@gmial" went to reception); the phone was checked only on Continue; required fields weren't
marked for VoiceOver; names had no keyboard hints; Return did nothing in a field."""
from core import *
from helpers import *

ERR = "(()=>{const e=document.getElementById('emailError');return e?[document.getElementById('email').getAttribute('aria-invalid'),e.classList.contains('show'),e.textContent]:null})()"


async def ci(br):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=False)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1200)
    return ctx, pg, errs


async def step2(pg, phone='2035550134'):
    await pg.evaluate("current=2;update()"); await pg.fill('#first', 'Alex'); await pg.fill('#last', 'Synthetic'); await pg.fill('#phone', phone)


@section(id='c468', title='n468 · Check-In · Collaboration and sharing, Drag and drop, Entering data: phone numbers with a country code, the email checked (with “Did you mean…?”), checks when leaving a field, required fields marked, keyboard hints, Return moves on',
         apps=['checkin'], topics=['entering-data', 'text-fields'], engines=('chromium', 'webkit'))
async def s_c468(br):
    errs = []
    ctx, pg, e = await ci(br)
    await pg.evaluate("current=2;update()")
    got = {}
    for v in ('+1 (203) 555-0134', '1-203-555-0134', '203.555.0134'):
        await pg.fill('#phone', ''); await pg.focus('#phone'); await pg.keyboard.insert_text(v); await pg.wait_for_timeout(120)
        got[v] = await pg.evaluate("document.getElementById('phone').value")
    ok('Entering data · a phone number pasted or typed with the US country code is kept whole: “+1 (203) 555-0134” and “1-203-555-0134” give (203) 555-0134 (they gave (120) 355-5013)',
       set(got.values()) == {'(203) 555-0134'}, got)
    # the email
    res = {}
    for em in ('alex', 'alex@example'):
        await step2(pg); await pg.fill('#email', em)
        await pg.evaluate("document.getElementById('next').click()"); await pg.wait_for_timeout(300)
        res[em] = [await pg.evaluate("current"), await pg.evaluate("document.activeElement.id"), await pg.evaluate(ERR)]
    await pg.fill('#email', ''); await pg.evaluate("document.getElementById('next').click()"); await pg.wait_for_timeout(300)
    blank = await pg.evaluate("current")
    await step2(pg); await pg.fill('#email', 'alex@example.com'); await pg.evaluate("document.getElementById('next').click()"); await pg.wait_for_timeout(300)
    good = await pg.evaluate("current")
    ok('Entering data · an email that isn’t blank must look like one: “alex” and “alex@example” stop Continue with “Enter an email like name@example.com, or leave it blank.” and focus the field; blank or a real address goes on (both used to reach reception)',
       all(r[0] == 2 and r[1] == 'email' and r[2][0] == 'true' and r[2][1] and r[2][2] == 'Enter an email like name@example.com, or leave it blank.' for r in res.values())
       and blank == 3 and good == 3, [res, blank, good])
    # a common slip offers the fix
    await step2(pg); await pg.fill('#email', 'alex@gmial.com'); await pg.focus('#first'); await pg.wait_for_timeout(400)
    s1 = await pg.evaluate(ERR)
    fix = await pg.evaluate("(()=>{const b=document.querySelector('#emailError .ci-fix');return b?b.textContent:null})()")
    await pg.click('#emailError .ci-fix'); await pg.wait_for_timeout(200)
    s2 = [await pg.evaluate("document.getElementById('email').value"), await pg.evaluate(ERR)]
    ok('Entering data · checked as soon as the owner leaves the field: “alex@gmial.com” offers “Did you mean alex@gmail.com?”, and one tap puts it in and clears the message',
       s1[0] == 'true' and s1[2] == 'Did you mean alex@gmail.com?' and fix == 'alex@gmail.com' and s2[0] == 'alex@gmail.com' and s2[1][0] == 'false' and not s2[1][1], [s1, fix, s2])
    errs += e; await ctx.close()
    # Spanish, and the phone checked on leaving it
    ctx, pg, e = await ci(br)
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(350)
    await step2(pg, '203555'); await pg.focus('#email'); await pg.wait_for_timeout(250)
    ph = await pg.evaluate("[document.getElementById('phone').getAttribute('aria-invalid'),document.getElementById('phoneError').classList.contains('show')]")
    await pg.focus('#phone'); await pg.keyboard.type('0134'); await pg.wait_for_timeout(150)
    ph2 = await pg.evaluate("[document.getElementById('phone').value,document.getElementById('phoneError').classList.contains('show')]")
    await pg.fill('#email', 'ana@hotmial.com'); await pg.focus('#first'); await pg.wait_for_timeout(400)
    es = await pg.evaluate(ERR)
    ok('Entering data · the phone number is checked when the owner leaves it (not only on Continue) and the message clears once it’s complete; in Spanish the email asks “¿Quiso decir ana@hotmail.com?”',
       ph == ['true', True] and ph2 == ['(203) 555-0134', False] and es[2] == '¿Quiso decir ana@hotmail.com?', [ph, ph2, es])
    errs += e; await ctx.close()
    # required fields, keyboard hints, Return
    ctx, pg, e = await ci(br)
    req = await pg.evaluate("['petName','species','breed','sex','first','last','phone','reason','email'].map(i=>document.getElementById(i).getAttribute('aria-required'))")
    hints = await pg.evaluate("['first','petName','email','phone'].map(i=>{const e=document.getElementById(i);return [e.getAttribute('autocapitalize'),e.getAttribute('autocorrect'),e.getAttribute('spellcheck'),e.getAttribute('enterkeyhint')]})")
    ok('Entering data · the required fields are marked for VoiceOver (email, optional, is not); names capitalise words without auto-correct, email has no capitals, and the keyboard’s Return says Next',
       req == ['true'] * 8 + [None] and hints[0] == ['words', 'off', 'false', 'next'] and hints[1][0] == 'words' and hints[2][:3] == ['none', 'off', 'false'] and hints[3][1] == 'off', [req, hints])
    await step2(pg); await pg.fill('#email', '')
    await pg.focus('#first'); await pg.keyboard.press('Enter'); a = await pg.evaluate("document.activeElement.id")
    await pg.keyboard.press('Enter'); b = await pg.evaluate("document.activeElement.id")
    await pg.focus('#email'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    c = await pg.evaluate("current")
    ok('Entering data · Return moves to the next field (First name → Last name → Phone) and from the last field it’s Continue (it did nothing)', [a, b, c] == ['last', 'phone', 3], [a, b, c])
    errs += e; await ctx.close()
    ok('No page errors (n468)', not errs, errs)
