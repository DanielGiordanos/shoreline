"""Client Check-In — the n472 build's own checks (Dec 1 2026): HIG Multitasking, Offering help, Onboarding.
The signature boxes said "Tap to sign" (in every language) on a computer with a mouse too; the legacy copy is opened from
Flow on reception's computers."""
from core import *
from helpers import *

SIG = "[document.getElementById('sig1').textContent,document.getElementById('sig2').textContent]"
WIDE = """(()=>{const iw=document.documentElement.clientWidth;let bad=0;document.querySelectorAll('.shell *').forEach(e=>{if(!e.getClientRects().length)return;
const r=e.getBoundingClientRect();if(r.width>=1&&(r.right>iw+1||r.left<-1))bad++});return [document.documentElement.scrollWidth<=iw,bad]})()"""


async def ci(br, touch, vp=(820, 1180), path='checkin/'):
    ctx, pg, errs = await new_page(br, vp=vp, touch=touch)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/' + path); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


async def lang(pg, name):
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click(f'.lang-option[data-lang="{name}"]'); await pg.wait_for_timeout(350)


@section(id='c472', title='n472 · Check-In · Multitasking, Offering help, Onboarding: “Click to sign” with a mouse and “Tap to sign” on a touch screen, in each language; every iPad window size fits',
         apps=['checkin'], topics=['offering-help', 'writing', 'multitasking'], engines=('chromium', 'webkit'))
async def s_c472(br):
    errs = []
    got = {}
    for touch in (False, True):
        for path in ('checkin/', 'flow-client-checkin.html'):
            ctx, pg, e = await ci(br, touch, path=path)
            await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(200)
            en = await pg.evaluate(SIG)
            await lang(pg, 'Español'); es = await pg.evaluate(SIG)
            await lang(pg, '日本語'); ja = await pg.evaluate(SIG)
            got[('touch' if touch else 'mouse', path)] = [en, es, ja]
            errs += e; await ctx.close()
    m = got[('mouse', 'checkin/')]; t = got[('touch', 'checkin/')]
    ok('Offering help · with a mouse the signature boxes say “Click to sign” (“Haga clic para firmar”, “クリックして署名”); they said “Tap to sign” on every device',
       m == [['Click to sign'] * 2, ['Haga clic para firmar'] * 2, ['クリックして署名'] * 2] and got[('mouse', 'flow-client-checkin.html')] == m, got)
    ok('Offering help · on a touch screen they still say “Tap to sign” (“Toque para firmar”, “タップして署名”), in both copies',
       t == [['Tap to sign'] * 2, ['Toque para firmar'] * 2, ['タップして署名'] * 2] and got[('touch', 'flow-client-checkin.html')] == t, got)
    # signing then changing language keeps the signature; an unsigned box follows
    ctx, pg, e = await ci(br, False)
    await pg.evaluate("document.getElementById('first').value='Alex';document.getElementById('last').value='Synthetic';current=4;update()"); await pg.wait_for_timeout(200)
    await pg.click('#sig1'); await pg.wait_for_timeout(300)
    s1 = await pg.evaluate("[document.getElementById('sig1').classList.contains('signed'),document.getElementById('sig1').textContent,document.getElementById('sig2').textContent]")
    await lang(pg, 'Français')
    s2 = await pg.evaluate("[document.getElementById('sig1').classList.contains('signed'),document.getElementById('sig1').textContent,document.getElementById('sig2').textContent]")
    ok('Offering help · a signed box keeps its signature when the language changes; the unsigned one says “Cliquez pour signer”',
       s1[0] and s2[0] and s1[1] == s2[1] and s1[1] not in ('Click to sign', 'Tap to sign', 'Cliquez pour signer') and s1[2] == 'Click to sign' and s2[2] == 'Cliquez pour signer', [s1, s2])
    errs += e; await ctx.close()
    # Multitasking: Split View and Stage Manager widths
    fit = {}
    for vp in ((320, 700), (507, 1180), (678, 1180), (694, 820)):
        ctx, pg, e = await ci(br, True, vp=vp)
        r = []
        for st in (1, 2, 3, 4, 5):
            await pg.evaluate(f"current={st};update()"); await pg.wait_for_timeout(120); r.append(await pg.evaluate(WIDE))
        fit[vp[0]] = r; errs += e; await ctx.close()
    ok('Multitasking · every step fits the iPad’s window sizes (Split View and Stage Manager, 320 to 694 px): nothing wider than the window',
       all(x[0] and x[1] == 0 for v in fit.values() for x in v), fit)
    ok('No page errors (n472)', not errs, errs)
