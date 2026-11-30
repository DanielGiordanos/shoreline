"""Anesia — the n458 build's own checks (Nov 29 2026): HIG Progress indicators (Gauges: none; Rating indicators: macOS only).
Emergency drugs said "Loading Yakuri…" for as long as Yakuri took; now after 8 s it says it's slow and what's still there."""
from core import *
from helpers import *

STALL = """(()=>{ delete window.PRAVIX_DRUGS; window.__yk = null;
  const p = new Promise(res => { window.__yk = res; });
  if (!window.PvxYakuri) window.PvxYakuri = { ready: () => false, link: (n, h) => h };
  window.PvxYakuri.drugs = () => p; return true; })()"""
NOTE = "[...document.querySelectorAll('#anSheet .an-em-note')].map(x=>x.innerText.trim()).join(' | ')"


@section(id='a458', title='n458 · Anesia · Progress indicators: when Yakuri is slow, Emergency drugs says so after 8 s and keeps the strengths; doses appear when it answers',
         apps=['anesia'], topics=['progress', 'emergency'], engines=('chromium', 'webkit'))
async def s_a458(br):
    errs = []
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    await pg.evaluate(STALL)
    await pg.click('#anEmer'); await pg.wait_for_selector('#anSheet .an-em-list'); await pg.wait_for_timeout(500)
    n0 = await pg.evaluate(NOTE); rows = await pg.evaluate("document.querySelectorAll('#anSheet .an-em-row').length")
    await pg.wait_for_timeout(8600)
    n1 = await pg.evaluate(NOTE); st = await pg.evaluate("[...document.querySelectorAll('#anSheet .an-em-note[role=status]')].map(x=>x.innerText.trim())")
    ok('Emergency drugs · while Yakuri answers it says “Loading Yakuri…”; after 8 s it says it’s taking longer and that the strengths are listed (it said “Reference doses from Yakuri” with no doses, for as long as Yakuri took)',
       'Loading Yakuri' in n0 and rows > 0 and 'Yakuri is taking longer than usual' in n1 and 'Loading Yakuri' not in n1 and any('taking longer' in x for x in st), [n0, n1, st, rows])
    await pg.evaluate("window.__yk([])"); await pg.wait_for_timeout(600)
    n2 = await pg.evaluate(NOTE)
    ok('…when Yakuri answers, the sheet shows its doses note at once, with nothing left saying it’s slow',
       'Reference doses from Yakuri' in n2 and 'taking longer' not in n2, n2)
    errs += list(e); await ctx.close()
    ok('no page errors', not errs, errs)
