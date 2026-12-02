"""Client Check-In — the n474 build's own checks (Dec 2 2026): HIG Settings, Undo and redo, Workouts.
The page always opened in English, even on a device set to one of the eight other languages it speaks; a signature, once
tapped, couldn't be taken back."""
from core import *
from helpers import *
import core as _core


async def ci_locale(br, locale):
    ctx = await br.new_context(viewport={'width': 820, 'height': 1180}, timezone_id='America/Los_Angeles', locale=locale, color_scheme='dark')
    init = _core.INIT.replace('@@USER@@', 'null').replace('@@SEED@@', _core.SEED)
    await ctx.add_init_script(init); await ctx.add_init_script(_core.FAKE); await ctx.add_init_script(_core.WRAP)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        else: await r.fulfill(status=204, body='')
    await pg.route('**/*', route)
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


@section(id='c474', title='n474 · Check-In · Settings, Undo and redo, Workouts: opens in the device’s language when it’s one of the nine; a signature can be taken back',
         apps=['checkin'], topics=['settings', 'undo', 'localization'], engines=('chromium', 'webkit'))
async def s_c474(br):
    errs = []
    got = {}
    for loc in ('es-ES', 'ja-JP', 'fr-CA', 'en-US', 'de-DE'):
        ctx, pg, e = await ci_locale(br, loc)
        got[loc] = await pg.evaluate("[activeLang,document.getElementById('next').textContent.trim()]")
        errs += e; await ctx.close()
    ok('Settings · the page opens in the device’s language when it speaks it (Español, 日本語, Français); English and languages it doesn’t speak (German) open in English (it was always English)',
       got['es-ES'][0] == 'Español' and got['ja-JP'][0] == '日本語' and got['fr-CA'][0] == 'Français' and got['en-US'][0] == 'English' and got['de-DE'][0] == 'English'
       and got['es-ES'][1] != got['en-US'][1], got)
    ctx, pg, errs2 = await new_page(br, vp=(820, 1180), touch=False)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    await pg.evaluate("document.getElementById('first').value='Alex';document.getElementById('last').value='Synthetic';current=4;update()"); await pg.wait_for_timeout(200)
    before = await pg.evaluate("[!!document.getElementById('sig1Clear')&&document.getElementById('sig1Clear').getClientRects().length>0]")
    await pg.click('#sig1'); await pg.wait_for_timeout(250)
    signed = await pg.evaluate("[document.getElementById('sig1').classList.contains('signed'),document.getElementById('sig1').textContent,(document.getElementById('sig1Clear')||{}).textContent,!!document.getElementById('sig1Clear')&&document.getElementById('sig1Clear').getClientRects().length>0]")
    await pg.click('#sig1Clear'); await pg.wait_for_timeout(250)
    cleared = await pg.evaluate("[document.getElementById('sig1').classList.contains('signed'),document.getElementById('sig1').textContent,document.getElementById('sig1Clear').getClientRects().length>0,document.activeElement.id]")
    ok('Undo · a signed box has “Clear signature”; it takes the signature back (“Click to sign” again), hides itself and puts focus on the box (a signature couldn’t be taken back)',
       before == [False] and signed[0] and signed[1] == 'Alex Synthetic' and signed[2] == 'Clear signature' and signed[3]
       and cleared == [False, 'Click to sign', False, 'sig1'], [before, signed, cleared])
    await pg.click('#sig2'); await pg.wait_for_timeout(200)
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(350)
    es = await pg.evaluate("[document.getElementById('sig2Clear').textContent,document.getElementById('sig2').textContent]")
    ok('Undo · in Spanish it reads “Borrar firma”, and the signature stays through the change of language',
       es == ['Borrar firma', 'Alex Synthetic'], es)
    errs += errs2; await ctx.close()
    ok('No page errors (n474)', not errs, errs)
