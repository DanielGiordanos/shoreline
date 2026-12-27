"""n804 · Kura against the HIG: Typography, Writing, Charting data (round 5 of Kura's own pass).

Same setup as t800 to t803: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio, re
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
DEV = {'mac': ((1440, 900), False), 'mac-s': ((1024, 768), False), 'iphone': ((390, 844), True)}
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
SCALE = [11, 12, 13, 14, 15, 16, 17, 20, 22, 24, 28, 30, 34]
TYPE = r"""()=>{ const o={tight:[],off:[]}; const SC=%s; const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT); let n;
  while((n=w.nextNode())){ const t=n.textContent.trim(); const e=n.parentElement; if(!t||!e||e.closest('svg,script,style,[aria-hidden="true"]')) continue;
    const r=e.getBoundingClientRect(); if(!r.width||!r.height) continue; const s=getComputedStyle(e); const fs=parseFloat(s.fontSize), ls=parseFloat(s.letterSpacing)||0;
    if(fs<=12.5&&ls<-0.01&&s.textTransform!=='uppercase') o.tight.push(e.className+' '+t.slice(0,16)+' '+ls);
    if(fs<24&&!SC.some(v=>Math.abs(v-fs)<.26)&&!e.classList.contains('ins-cur')) o.off.push(e.className+' '+t.slice(0,16)+' '+fs); }
  o.body=getComputedStyle(document.body).letterSpacing; o.tight=[...new Set(o.tight)].slice(0,8); o.off=[...new Set(o.off)].slice(0,8); return o; }""" % json.dumps(SCALE)
FIT = r"""()=>{ const o=[]; for(const c of document.querySelectorAll('.ovx-inv, .ovx-dist')){ const r=c.getBoundingClientRect();
    for(const e of c.querySelectorAll('span,b,small')){ const q=e.getBoundingClientRect(); if(q.width&&(q.right>r.right+1||q.left<r.left-1)) o.push('outside '+e.textContent.trim().slice(0,20)); }
    for(const row of c.querySelectorAll('.ovx-tr')){ const cells=[...row.children].filter(x=>x.getBoundingClientRect().width); for(let i=1;i<cells.length;i++){ const a=cells[i-1], b=cells[i];
      if(a.scrollWidth>a.clientWidth+1||a.getBoundingClientRect().right>b.getBoundingClientRect().left+1) o.push('runs into the next column: '+a.textContent.trim().slice(0,20)); } }
    const ps=[...c.querySelectorAll('.ovx-block-col span')].map(s=>s.getBoundingClientRect()); for(let i=1;i<ps.length;i++) if(ps[i-1].right>ps[i].left-2) o.push('percentages touch'); }
  return o; }"""

async def k804(br, device='mac', hash='#overview', textpx=None):
    vp, touch = DEV[device]
    mobile = touch and ENGINE == 'chromium' and device == 'iphone'
    ctx = await br.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=touch, is_mobile=mobile, device_scale_factor=2 if touch else 1,
                               service_workers='block', timezone_id='America/New_York', locale='en-US')
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE)
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        elif u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route); await kura_clock(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    if textpx:
        cdp = await ctx.new_cdp_session(pg); await cdp.send('Page.setFontSizes', {'fontSizes': {'standard': textpx, 'fixed': int(textpx * .8)}})
    await pg.goto(f'http://127.0.0.1:{PORT}/kura/{hash}')
    await until(pg, READY, 120000); await pg.wait_for_timeout(1500)
    return ctx, pg, errs

async def go(pg, h):
    await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(1300)
    await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")

@section(id='t804', title="n804 · Kura: Typography, Writing, Charting data (SF's own tracking, sizes on the Pravix scale, nothing cut or run together, one name per state, plurals, no \"null\", the distribution chart spoken, week labels whole at large text)",
         apps=['kura'], topics=['typography', 'writing', 'charts', 'hig'], engines=('chromium', 'webkit'))
async def s_t804(br):
    # ── Typography and Writing on a Mac ──
    ctx, pg, errs = await k804(br, 'mac')
    t = {}
    for h in ('#overview', '#inventory', '#insights', '#activity'):
        await go(pg, h); t[h] = await pg.evaluate(TYPE)
    ok("t804 Mac: SF keeps its own tracking: the page isn't tightened, and no small text (12.5 pt and under) is", t['#overview']['body'] == 'normal' and not any(v['tight'] for v in t.values()), {k: (v['body'], v['tight']) for k, v in t.items()})
    ok('t804 Mac: every size under 24 pt is on the Pravix scale (Overview, Inventory, Insights, Activity)', not any(v['off'] for v in t.values()), {k: v['off'] for k, v in t.items()})
    await go(pg, '#overview')
    fit = await pg.evaluate(FIT)
    ok("t804 Mac: the Overview's inventory list and distribution chart keep every word in its column and inside the card", not fit, fit)
    words = await pg.evaluate("""()=>({pills:[...document.querySelectorAll('.ovx-inv .ovx-pill')].map(p=>p.textContent.trim()), legend:[...document.querySelectorAll('.ovx-leg-name')].map(p=>p.textContent.trim()),
        qty:[...document.querySelectorAll('.ovx-qty')].map(p=>p.textContent.trim()), dist:(document.querySelector('.ovx-blocks')||{getAttribute(){return null}}).getAttribute('aria-label'), role:(document.querySelector('.ovx-blocks')||{getAttribute(){return null}}).getAttribute('role')})""")
    ok('t804: the Overview names a state as Inventory does ("Healthy", "Out of stock"; never "Well" or "Out")', 'Healthy' in words['pills'] and 'Out of stock' in words['pills'] and 'Healthy' in words['legend'] and not {'Well', 'Out'} & set(words['pills'] + words['legend']), words)
    ok('t804: the Overview\'s quantities have their plurals ("32 rolls", "36 packs", "5 boxes")', {'32 rolls', '36 packs', '5 boxes'} <= set(words['qty']), words['qty'])
    ok('t804: "Distribution by state" is one image VoiceOver reads as a sentence', words['role'] == 'img' and words['dist'] == 'Items by state: 63% healthy, 25% low, 13% critical', (words['role'], words['dist']))
    await go(pg, '#activity')
    acts = await pg.evaluate("[...document.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')).filter(a=>/Bandage roll, ICU/.test(a))")
    ok('t804: Activity\'s rows read with their plurals ("Used: 4 rolls, Bandage roll, ICU, …")', any(a.startswith('Used: 4 rolls, Bandage roll, ICU') for a in acts), acts[:3])
    await go(pg, '#inventory')
    await pg.locator('.kura-main tbody tr').filter(has_text='Sterile gauze').first.click(); await pg.wait_for_timeout(1000)
    loc = await pg.evaluate("[...document.querySelectorAll('dialog[open] [aria-label]')].map(e=>e.getAttribute('aria-label')).filter(a=>/^Emergency:/.test(a))")
    ok('t804: an item\'s locations read with their plurals ("Emergency: 36 packs")', 'Emergency: 36 packs' in loc, loc)
    await go(pg, '#settings')
    tabs = await pg.evaluate("[...document.querySelectorAll('[role=tab]')].map(t=>t.textContent.trim())")
    body = await pg.evaluate("document.body.innerText")
    ok('t804: one name for one setting: "People & permissions" (the tab said "Users & permissions")', 'People & permissions' in tabs and 'Users & permissions' not in body, tabs)
    ok('t804 no page errors (Mac)', not errs, errs[:3])
    await ctx.close()

    ctx, pg, errs = await k804(br, 'mac-s')
    fit = await pg.evaluate(FIT)
    ok('t804 Mac at 1024 pt: the inventory list and chart keep every word in its column and inside the card', not fit, fit)
    await ctx.close()

    # ── the iPhone ──
    ctx, pg, errs = await k804(br, 'iphone', '#inventory')
    nul = await pg.evaluate("document.body.innerText.split('\\n').map(s=>s.trim()).filter(s=>s==='null'||s==='undefined')")
    ok('t804 iPhone: no "null" under the inventory list', not nul, nul)
    t = {}
    for h in ('#overview', '#inventory', '#insights'):
        await go(pg, h); t[h] = await pg.evaluate(TYPE)
    ok('t804 iPhone: no small text is tightened (the tab bar, Insights\' week labels, chips and badges were)', not any(v['tight'] for v in t.values()), {k: v['tight'] for k, v in t.items()})
    ok('t804 iPhone: every size under 24 pt is on the Pravix scale', not any(v['off'] for v in t.values()), {k: v['off'] for k, v in t.items()})
    ok('t804 no page errors (iPhone)', not errs, errs[:3])
    await ctx.close()

    # ── Insights' week chart at 200 % text (the browser's own text size: Chromium only) ──
    if ENGINE == 'chromium':
        ctx, pg, errs = await k804(br, 'iphone', '#insights', textpx=32)
        wk = await pg.evaluate("""()=>[...document.querySelectorAll('.ins-col')].map(c=>{const l=c.querySelector('.ins-col-label'), s=getComputedStyle(l);
            const r=document.createRange(); r.selectNodeContents(l); const tw=r.getBoundingClientRect().width;
            return {t:l.textContent, shown:s.visibility!=='hidden', cut:s.textOverflow==='ellipsis'&&l.scrollWidth>l.clientWidth+1, inside:r.getBoundingClientRect().left>=c.parentElement.getBoundingClientRect().left-1&&r.getBoundingClientRect().right<=c.parentElement.getBoundingClientRect().right+1, name:c.getAttribute('aria-label')};})""")
        shown = [w for w in wk if w['shown']]
        ok('t804 200 % text: Insights\' week chart names its first and last week in full, inside the chart; every week keeps its name for VoiceOver',
           len(wk) == 8 and [w['t'] for w in shown] == [wk[0]['t'], 'Now'] and all(not w['cut'] and w['inside'] for w in shown) and all(w['name'] for w in wk), wk)
        # n810: the readout shows the chosen week; pick the week with the most use, so the check doesn't depend on today's date
        await pg.evaluate("(()=>{const cols=[...document.querySelectorAll('.ins-col')];const v=c=>Number(((c.getAttribute('aria-label')||'').match(/\\$([\\d,.]+) used/)||[0,'0'])[1].replace(/,/g,''));const best=cols.reduce((a,c)=>v(c)>v(a)?c:a,cols[0]);best&&best.click();})()"); await pg.wait_for_timeout(500)
        chips = await pg.evaluate("(()=>{const c=[...document.querySelectorAll('.ins-readout .ins-chip, .ins-chips .ins-chip')].filter(x=>x.getBoundingClientRect().width).map(x=>x.getBoundingClientRect());const o=[];for(let i=1;i<c.length;i++)if(c[i].left<c[i-1].right-1)o.push(i);return [c.length,o];})()")
        ok("t804 200 % text: Insights' area chips sit side by side, so none covers another's name", chips[0] >= 2 and not chips[1], chips)
        await ctx.close()

    # ── fallback errors say what to do ──
    api = open(os.path.join(BUILD, 'kura', 'src', 'api.js'), encoding='utf-8').read()
    ok('t804: the fallback errors say what to do ("Try again"), not only what failed',
       'could not be completed.' not in api and 'could not be recorded on this device.' not in api and api.count('Try again') >= 3, [l for l in api.splitlines() if 'could not' in l][:3])
