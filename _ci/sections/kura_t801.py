"""n801 · Kura against the HIG: Branding, Color, Dark Mode (round 2 of Kura's own pass).

Same setup as t800: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json). Never the real workspace."""
import json, os, asyncio, re
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
DEV = {'mac': ((1440, 900), False), 'iphone': ((390, 844), True)}
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
MEASURE = """(more) => {
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return false; if (e.closest('[inert],[aria-hidden=true]')) return false; const dlg = document.querySelector('dialog[open]'); if (dlg && !dlg.contains(e)) return false; return r.bottom > 0 && r.top < innerHeight * 3; };
  const lum = c => { const m = c && c.match(/[\\d.]+/g); if (!m) return null; const [r, g, b] = m.slice(0, 3).map(v => { v = v / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return { L: .2126 * r + .7152 * g + .0722 * b, a: m[3] === undefined ? 1 : +m[3], rgb: m.slice(0, 3).map(Number) }; };
  const mix = (f, b) => f.a >= 1 ? f : (() => { const rgb = f.rgb.map((v, i) => v * f.a + b.rgb[i] * (1 - f.a)); return lum('rgb(' + rgb.join(',') + ')'); })();
  function bgOf(e, skipSelf) { const layers = []; for (let x = skipSelf ? e.parentElement : e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage)) return null;
      if (/gradient/.test(s.backgroundImage)) { const m = s.backgroundImage.match(/rgba?\\([^)]+\\)/); if (m) { layers.push(lum(m[0])); if (layers[layers.length - 1].a >= 1) break; } }
      const c = lum(s.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } }
    let b = lum(getComputedStyle(document.documentElement).backgroundColor); if (!b || b.a < 1) b = lum('rgb(255,255,255)');
    for (let i = layers.length - 1; i >= 0; i--) b = mix(layers[i], b); return b; }
  const ratio = (a, b) => { const [x, y] = [a.L, b.L].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const where = e => { const c = e.closest('[class]'); return c ? c.className.toString().split(' ')[0] : e.tagName; };
  const low = []; const seen = new Set();
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const t = tw.currentNode; if (!t.textContent.trim()) continue; const e = t.parentElement; if (!e || seen.has(e) || !vis(e)) continue; seen.add(e);
    if (e.closest('.pvx-sr,.sr-only,[class*=visually-hidden],script,style,noscript,canvas,svg')) continue;
    const s = getComputedStyle(e), fs = parseFloat(s.fontSize); const b = bgOf(e); if (!b) continue; let f = lum(s.color); if (!f) continue;
    f = mix({ ...f, a: f.a * (+s.opacity || 1) }, b); const r = ratio(f, b), big = fs >= 24 || (fs >= 18.66 && +s.fontWeight >= 700);
    const need = more ? (big ? 4.5 : 7) : (big ? 3 : 4.5);
    if (r < need - 0.01) low.push(t.textContent.trim().slice(0, 28) + ' «' + where(e) + '» ' + r.toFixed(2)); }
  // edges of fields and buttons against what's behind them (3:1 non-text; Increase Contrast: visible edge)
  const edges = [];
  for (const e of document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea,.pv-button,button')) { if (!vis(e)) continue;
    const s = getComputedStyle(e); const behind = bgOf(e, true); if (!behind) continue; const own = lum(s.backgroundColor); const ownMixed = own && own.a > 0 ? mix(own, behind) : behind;
    const bw = parseFloat(s.borderTopWidth) || 0; let best = ratio(ownMixed, behind);
    if (bw >= 1 && s.borderTopStyle !== 'none') { const bc = lum(s.borderTopColor); if (bc && bc.a > 0) best = Math.max(best, ratio(mix(bc, behind), behind)); }
    const txt = (e.getAttribute('aria-label') || e.textContent || e.placeholder || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 24);
    // text-only (link-style) buttons have no edge by design; record kind
    const plain = (!own || own.a === 0) && !(bw >= 1 && s.borderTopStyle !== 'none');
    if (best < 3 - 0.01) edges.push(txt + ' «' + where(e) + '»' + (plain ? ' (no edge)' : '') + ' ' + best.toFixed(2)); }
  // placeholders
  const ph = [];
  for (const e of document.querySelectorAll('input[placeholder],textarea[placeholder]')) { if (!vis(e) || e.value) continue; const c = lum(getComputedStyle(e, '::placeholder').color); const b = bgOf(e); if (!c || !b) continue; const r = ratio(mix(c, b), b); ph.push((e.placeholder || '').slice(0, 24) + ' ' + r.toFixed(2)); }
  // accent ink on things you can't press
  const acc = getComputedStyle(document.documentElement).getPropertyValue('--pravix-accent-text').trim();
  const probe = document.createElement('span'); probe.style.color = acc; document.body.appendChild(probe); const accRGB = getComputedStyle(probe).color; probe.remove();
  const accentStatic = []; const seen2 = new Set();
  for (const e of document.querySelectorAll('body *')) { if (seen2.size > 4000) break; if (!vis(e) || !e.childNodes.length) continue; const direct = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (!direct) continue;
    if (getComputedStyle(e).color !== accRGB) continue; if (e.closest('a,button,[role=button],[role=tab],[role=link],summary,label,select,input,[tabindex="0"],[onclick]')) continue; seen2.add(e);
    accentStatic.push(e.textContent.trim().slice(0, 30) + ' «' + where(e) + '»'); }
  const meta = document.querySelector('meta[name=theme-color]');
  return { low: [...new Set(low)], edges: [...new Set(edges)], ph, accentStatic: [...new Set(accentStatic)].slice(0, 30), theme: document.documentElement.dataset.theme, scheme: getComputedStyle(document.documentElement).colorScheme, metaTheme: meta && meta.content, bg: getComputedStyle(document.body).backgroundColor, dlgBg: (d => d ? getComputedStyle(d).backgroundColor : null)(document.querySelector('dialog[open]')) };
}"""

async def k801(br, device='mac', dark=False, more=False, hash='#overview'):
    vp, touch = DEV[device]
    mobile = touch and ENGINE == 'chromium' and device == 'iphone'
    opts = dict(viewport={'width': vp[0], 'height': vp[1]}, color_scheme='dark' if dark else 'light', has_touch=touch, is_mobile=mobile,
                device_scale_factor=2 if touch else 1, service_workers='block', timezone_id='America/New_York', locale='en-US')
    if more: opts['contrast'] = 'more'
    ctx = await br.new_context(**opts)
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'dark' if dark else 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE)
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        elif u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route); await kura_clock(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(f'http://127.0.0.1:{PORT}/kura/{hash}')
    await until(pg, READY, 120000); await pg.wait_for_timeout(1500)
    return ctx, pg, errs

async def go(pg, h):
    await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(1300)
    await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")

PAGES = ['#overview', '#inventory', '#scan', '#expiry', '#replenish', '#activity', '#insights', '#integrations', '#settings']
DISABLED = re.compile(r'^(Previous|Next|Read label) «')

@section(id='t801', title="n801 · Kura: Branding, Color, Dark Mode (Increase Contrast at 7 : 1 with visible edges, the browser bar follows the look, hints at 4.5 : 1, an alert's sentence in the text colour, the area map's state in shape and words, no \"null\" in Insights)",
         apps=['kura'], topics=['color', 'dark-mode', 'accessibility', 'hig'], engines=('chromium', 'webkit'))
async def s_t801(br):
    # ── the default looks: the browser bar, hints, alerts, the area map, Insights' readout ──
    for dark in (False, True):
        look = 'dark' if dark else 'light'
        ctx, pg, errs = await k801(br, 'mac', dark)
        bar = await pg.evaluate("(document.querySelector('meta[name=\"theme-color\"]')||{}).content")
        want = '#0E1628' if dark else '#FFFFFF'
        ok(f't801 {look}: the browser bar takes the header\'s colour ({want})', (bar or '').upper() == want, bar)
        if not dark:
            await pg.click('.kura-theme-toggle'); await pg.wait_for_timeout(700)
            bar2 = await pg.evaluate("[(document.querySelector('meta[name=\"theme-color\"]')||{}).content, document.documentElement.dataset.theme]")
            ok("t801 Kura's day/night switch takes the browser bar with it", bar2 == ['#0E1628', 'dark'], bar2)
            await pg.click('.kura-theme-toggle'); await pg.wait_for_timeout(700)
            muted = await pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--pravix-text-muted').trim().toUpperCase()")
            ok('t801 without Increase Contrast Kura keeps its usual quiet ink', muted == '#636B82', muted)
        cells = await pg.evaluate("""[...document.querySelectorAll('.ovx-cell')].map(c=>[c.getAttribute('aria-label'), c.dataset.tone, getComputedStyle(c,'::before').content])""")
        named = cells and all(re.search(r'(% at par|no stock yet)$', c[0] or '') for c in cells)
        shaped = cells and all(c[2] not in ('none', 'normal', '') for c in cells if c[1] in ('warning', 'critical'))
        ok(f"t801 {look}: the area map's cells say each area's state in words", named, cells)
        ok(f"t801 {look}: a low or empty area's cell carries a shape, not just a colour", shaped and any(c[1] in ('warning', 'critical') for c in cells), cells)
        await go(pg, '#insights')
        ro = await pg.evaluate("(document.querySelector('.ins-readout')||{}).textContent||''")
        ok(f"t801 {look}: Insights' week readout never prints \"null\"", ro and 'null' not in ro, ro)
        ph = await pg.evaluate(f"({MEASURE})(false).ph")
        ok(f"t801 {look}: every field's hint reads at 4.5 : 1 (Insights' \"Find an item\" included)", ph and all(float(x.rsplit(' ', 1)[1]) >= 4.5 for x in ph), ph)
        await go(pg, '#integrations')
        al = await pg.evaluate("""(()=>{const p=document.querySelector('.pv-alert p'); if(!p) return null; const r=getComputedStyle(document.documentElement);
            const s=document.createElement('span'); s.style.color='var(--pravix-text-primary)'; document.body.append(s); const t=getComputedStyle(s).color; s.remove();
            return [getComputedStyle(p).color, t];})()""")
        ok(f"t801 {look}: an alert's sentence is in the text colour, not the link colour", al and al[0] == al[1], al)
        ok(f't801 no page errors (Mac, {look})', not errs, errs[:3])
        await ctx.close()

    # ── Increase Contrast, both looks: 7 : 1 for small text, 4.5 for large, a visible edge on fields, buttons and tiles ──
    for dark in (False, True):
        look = 'dark' if dark else 'light'
        ctx, pg, errs = await k801(br, 'mac', dark, True)
        low, edges, n = {}, {}, 0
        for h in PAGES:
            await go(pg, h)
            r = await pg.evaluate(f"({MEASURE})(true)")
            n += 1
            l = [x for x in r['low'] if not DISABLED.match(x)]
            e = [x for x in r['edges'] if '(no edge)' not in x and 'pv-sidebar-item' not in x]
            if l: low[h] = l[:6]
            if e: edges[h] = e[:6]
        await go(pg, '#inventory')
        await pg.locator('.kura-main tbody tr').filter(has_text='Sterile gauze').first.click(); await pg.wait_for_timeout(1200)
        r = await pg.evaluate(f"({MEASURE})(true)")
        l = [x for x in r['low'] if not DISABLED.match(x)]
        if l: low['drawer'] = l[:6]
        ok(f'Increase Contrast, {look}: every word on {n} pages and an item\'s drawer reads at 7 : 1 (4.5 for large text)'.replace('Increase', 't801 Increase'), not low, low)
        ok(f'Increase Contrast, {look}: fields, buttons, tabs and tiles have an edge at 3 : 1'.replace('Increase', 't801 Increase'), not edges, edges)
        ok(f't801 no page errors (Mac, {look}, Increase Contrast)', not errs, errs[:3])
        await ctx.close()

    # ── iPhone, Increase Contrast in light: the tab bar and the Overview ──
    ctx, pg, errs = await k801(br, 'iphone', False, True)
    r = await pg.evaluate(f"({MEASURE})(true)")
    l = [x for x in r['low'] if not DISABLED.match(x)]
    ok('t801 iPhone, Increase Contrast: the Overview and the tab bar read at 7 : 1', not l, l[:8])
    ok('t801 no page errors (iPhone, Increase Contrast)', not errs, errs[:3])
    await ctx.close()
