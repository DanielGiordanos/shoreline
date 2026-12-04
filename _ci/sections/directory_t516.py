"""n516 · Directory against the HIG: Split views, Tab views, Activity views."""
from core import *
from helpers import *

U516 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'


async def dir516(br, vp=(1440, 900), dark=True, share=False):
    ctx, pg, errs = await new_page(br, user=U516, vp=vp, dark=dark)
    await ctx.add_init_script(PINJS)
    if share: await ctx.add_init_script("navigator.share=async(d)=>{window.__shared=d};")
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


SIDE516 = """(()=>{const ov=document.getElementById('orgView'),b=ov.querySelector('[data-ocside]'),s=document.getElementById('ocSide'),v=ov.querySelector('.oc-viewport'),l=ov.querySelector('.oc-layout');
  return {exp:b&&b.getAttribute('aria-expanded'),ctl:b&&b.getAttribute('aria-controls'),txt:b&&b.textContent.trim(),side:!!s&&s.getClientRects().length>0,vw:v?Math.round(v.getBoundingClientRect().width):0,lw:l?Math.round(l.getBoundingClientRect().width):0}})()"""


@section(id='t516', title='n516 · Directory: each view tab controls its pane; Organization’s details can be hidden and come back; the Share sheet says what each action does',
         apps=['directory'], topics=['split-views', 'tab-views', 'activity-views'], engines=('chromium', 'webkit'))
async def s_t516(br):
    ctx, pg, errs = await dir516(br, vp=(1024, 768))
    await pg.evaluate("sessionStorage.removeItem('dir_oc_side')")

    # ── Tab views ──
    t1 = await pg.evaluate("""(()=>[...document.querySelectorAll('#viewSeg [role=tab]')].map(t=>{const p=document.getElementById(t.getAttribute('aria-controls'));
      return [t.textContent.trim(),!!p&&p.getAttribute('role')==='tabpanel'&&p.getAttribute('aria-labelledby')===t.id,!!p&&p.getClientRects().length>0]}))()""")
    inside = await pg.evaluate("!!document.querySelector('#dirPanel #empGrid') && !!document.querySelector('#dirPanel #favGrid')")
    ok('each view tab controls its pane: Directory → the people list, Organization → the chart, each a tabpanel named by its tab (they controlled nothing)',
       t1 == [['Directory', True, True], ['Organization', True, False]] and inside, [t1, inside])
    await pg.click('#viewTabOrg'); await pg.wait_for_timeout(900)
    t2 = await pg.evaluate("[document.getElementById('dirPanel').hidden, document.getElementById('orgView').getClientRects().length>0]")
    ok('with Organization chosen, the people list’s pane is hidden and the chart’s is shown', t2 == [True, True], t2)

    # ── Split views ──
    s0 = await pg.evaluate(SIDE516)
    ok('Organization has Hide details beside its other controls, expanded, controlling the details pane', s0['exp'] == 'true' and s0['ctl'] == 'ocSide' and s0['txt'] == 'Hide details' and s0['side'], s0)
    await pg.click('#orgView [data-ocside]'); await pg.wait_for_timeout(500)
    s1 = await pg.evaluate(SIDE516)
    ok('hiding the details gives the chart the whole width (at 1024 pt the chart had 653 pt of it)', s1['exp'] == 'false' and not s1['side'] and s1['txt'] == 'Show details' and s1['vw'] >= s1['lw'] - 2 and s1['vw'] > s0['vw'] + 200, [s0['vw'], s1])
    await pg.click('#orgView [data-zoom="in"]'); await pg.wait_for_timeout(500)
    s2 = await pg.evaluate(SIDE516)
    ok('the details stay hidden when the chart is drawn again (zoom)', s2['exp'] == 'false' and not s2['side'], s2)
    await pg.click('#orgView .oc-card[data-oc="heather"]'); await pg.wait_for_timeout(700)
    s3 = await pg.evaluate(SIDE516)
    nm = await pg.evaluate("(document.querySelector('#ocSide h3')||{}).textContent||''")
    ok('choosing a person in the chart brings the details back, showing that person', s3['exp'] == 'true' and s3['side'] and 'Heather Galano' in nm, [s3, nm])
    await pg.click('#orgView [data-ocside]'); await pg.wait_for_timeout(300)
    await pg.click('#viewTabDir'); await pg.wait_for_timeout(500); await pg.click('#viewTabOrg'); await pg.wait_for_timeout(800)
    s4 = await pg.evaluate(SIDE516)
    ok('…and the choice is kept for the window when you come back to Organization', s4['exp'] == 'false' and not s4['side'], s4)
    await pg.evaluate("sessionStorage.removeItem('dir_oc_side')")
    await ctx.close()

    # ── Activity views ──
    ctx, pg, errs = await dir516(br, share=True)
    await pg.evaluate("DIR_CONFIG.shareBaseUrl='https://shoreline.pravix.app/directory/';openDrawer(1)"); await pg.wait_for_timeout(700)
    await pg.click('#drawer [aria-label="Share profile"]'); await pg.wait_for_timeout(700)
    a1 = await pg.evaluate("""(()=>{const s=document.getElementById('shareScrim');return [...s.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.textContent.trim())})()""")
    ok('the Share sheet’s actions say what they do: “Copy link”, “Print profile…” (they said “Copy” and “Print…”, like the browser’s own Print)',
       'Copy link' in a1 and 'Print profile…' in a1 and 'Copy' not in a1 and 'Print…' not in a1, a1)
    await pg.evaluate("[...document.querySelectorAll('#shareScrim button')].find(b=>b.textContent.trim()==='Share…').click()"); await pg.wait_for_timeout(400)
    sh = await pg.evaluate("window.__shared||null")
    ok('Share… hands the system share sheet the link with “<name> · VCA Shoreline Directory” as its title (it used a dash)',
       sh and sh.get('title') == 'Heather Galano · VCA Shoreline Directory' and sh.get('url', '').endswith('?profile=1'), sh)
    await ctx.close()
