"""n517 · Directory against the HIG: Buttons, Context menus, Dock menus."""
from core import *
from helpers import *

U517 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'


async def dir517(br, vp=(1440, 900), dark=True, touch=False, path='/directory/'):
    ctx, pg, errs = await new_page(br, user=U517, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}{path}')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


# does a style rule written for :active apply to this element? (engine-neutral: the rule's selector without :active)
PRESS517 = """(sel=>{const rules=[];const walk=l=>{for(const r of l){if(r.cssRules&&!r.selectorText){try{if(!r.media||matchMedia(r.media.mediaText).matches)walk(r.cssRules)}catch(e){}}else if(r.selectorText&&r.selectorText.includes(':active'))rules.push(r)}};
  for(const s of document.styleSheets){try{walk(s.cssRules)}catch(e){}}
  const has=el=>rules.some(r=>{try{return el.matches(r.selectorText.replace(/:active/g,''))&&/filter|scale|transform|background|opacity/.test(r.style.cssText)}catch(e){return false}});
  const out={};for(const el of document.querySelectorAll(sel)){if(!el.getClientRects().length||el.closest('#pvxTopnav'))continue;const k=(typeof el.className=='string'&&el.className.split(' ')[0])||el.tagName;if(k in out)continue;out[k]=has(el)}return out})"""

LUM517 = """(c=>{const m=c.match(/[\\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])})"""


async def menu517(pg):
    return await pg.evaluate("""(()=>{const m=document.querySelector('.pvx-cx [role=menu]');if(!m)return null;
      return {name:m.getAttribute('aria-label'),items:[...m.children].map(c=>c.getAttribute('role')==='separator'?'—':c.textContent.trim()+(c.classList.contains('danger')?' (red)':'')),focus:document.activeElement&&document.activeElement.textContent.trim()}})()""")


@section(id='t517', title='n517 · Directory: press states, one height and 44 pt on touch, ellipses, few prominent buttons; a person’s context menu; the Dock menu’s shortcuts',
         apps=['directory'], topics=['buttons', 'context-menus', 'dock-menus'], engines=('chromium', 'webkit'))
async def s_t517(br):
    ctx, pg, errs = await dir517(br)
    # ── Buttons ──
    pr = await pg.evaluate(PRESS517 + "('#dirApp button, main button, .chip, .seg-btn, .star-btn, .emp-open, .qa-btn, .emp-ext, .emp-card')")
    if not pr: pr = await pg.evaluate(PRESS517 + "('button, .emp-card')")
    ok('every button of Directory’s own has a press state: stars, chips, the view tabs, the cards and their names, Copy and Ext. (21 kinds had none)', pr and all(pr.values()), pr)
    await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(600)
    await pg.evaluate("openReport(1)"); await pg.wait_for_timeout(500)
    rp = await pg.evaluate("[...document.querySelectorAll('#reportScrim .dx-foot button, #reportScrim button.dx-btn')].filter(b=>b.getClientRects().length).map(b=>[b.textContent.trim(),Math.round(b.getBoundingClientRect().height)])")
    ok('Report a problem: Write email… ends in an ellipsis (it opens Mail) and sits at the same height as Cancel (31 pt beside 33)',
       any(t == 'Write email…' for t, h in rp) and len(set(h for t, h in rp)) == 1, rp)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(500)
    el = await pg.evaluate("""(()=>({add:(document.querySelector('[onclick="openAddModal()"]')||{}).innerText,rev:(document.querySelector('.banner-btn')||{}).textContent}))()""")
    await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(700)
    el['sched'] = await pg.evaluate("(document.querySelector('#drawer .dw-edit')||{}).textContent")
    ok('buttons that open a sheet say so: Add team member…, Review problem reports…, Edit schedule…', el == {'add': 'Add team member…', 'rev': 'Review problem reports…', 'sched': 'Edit schedule…'}, el)
    pm0 = await pg.evaluate("[...document.querySelectorAll('#drawer .dx-btn.primary, #drawer .drawer-action-btn.primary')].filter(b=>b.getClientRects().length).map(b=>b.textContent.trim())")
    await pg.fill('#ie-text', 'Joined the neurology service this month.'); await pg.wait_for_timeout(200)
    pm1 = await pg.evaluate("[...document.querySelectorAll('#drawer .dx-btn.primary, #drawer .drawer-action-btn.primary')].filter(b=>b.getClientRects().length).map(b=>b.textContent.trim())")
    ok('a profile being edited has at most two prominent buttons: an editor’s Save stands out once it has something to save (three at once before)',
       len(pm0) <= 1 and 'Save introduction' not in pm0 and 'Save introduction' in pm1 and len(pm1) <= 2, [pm0, pm1])
    ty = await pg.evaluate("[...document.querySelectorAll('#drawer button, #empGrid button')].filter(b=>/^(✕|\\+ )/.test(b.textContent.trim())).length")
    ok('no typed ✕ or + in a button: Remove, Remove manager, Add manager… use symbols', ty == 0, ty)
    await pg.evaluate("schedOpen('Heather Galano')"); await pg.wait_for_timeout(500)
    sc = await pg.evaluate("(L=>{const bs=[...document.querySelectorAll('[onclick^=schedSave],[onclick^=schedClose],[onclick^=schedCopyFirst]')].filter(b=>b.getClientRects().length);const s=bs.find(b=>(b.getAttribute('onclick')||'').startsWith('schedSave'));const cs=getComputedStyle(s);const a=L(cs.backgroundColor),b=L(cs.color);return {cr:Math.round(((Math.max(a,b)+.05)/(Math.min(a,b)+.05))*10)/10,h:bs.map(b=>Math.round(b.getBoundingClientRect().height))}})(" + LUM517 + ")")
    ok('Edit schedule’s Save reads at 4.5:1 or more (white on #38BDD2 was 2.2:1) and its three buttons share one height of 28 pt or more (24–27)', sc['cr'] >= 4.5 and len(set(sc['h'])) == 1 and sc['h'][0] >= 28, sc)
    await pg.evaluate("schedClose()"); await pg.wait_for_timeout(300); await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)

    # ── Context menus ──
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(400)
    card = pg.locator('#empGrid .emp-card[data-id="3"]').first
    await card.click(button='right', position={'x': 40, 'y': 40}); await pg.wait_for_timeout(300)
    m1 = await menu517(pg)
    ok('right-clicking a person opens their menu, named for them: Open profile, favorites, Share profile…, then Email… and Copy (no Call with a mouse; the browser’s menu before)',
       m1 and m1['name'] == 'Actions for Alexa Marucci' and [x for x in m1['items'] if x != 'Open in new window'][:3] == ['Open profile', 'Add to favorites', 'Share profile…'] and 'Email…' in m1['items'] and 'Copy phone number' in m1['items'] and 'Call' not in m1['items'] and not any('(red)' in x for x in m1['items']), m1)
    await pg.keyboard.press('ArrowDown'); f1 = await pg.evaluate("document.activeElement.textContent.trim()")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    gone = await pg.evaluate("[!!document.querySelector('.pvx-cx'), document.getElementById('drawer').classList.contains('open')]")
    ok('the menu moves with the arrow keys and Esc closes it, and nothing else', f1 in ('Add to favorites', 'Open in new window') and gone == [False, False], [f1, gone])
    await card.click(button='right', position={'x': 40, 'y': 40}); await pg.wait_for_timeout(300)
    await pg.locator('.pvx-cx [role=menuitem]', has_text='Open profile').click(); await pg.wait_for_timeout(600)
    op = await pg.evaluate("[document.getElementById('drawer').classList.contains('open'), (document.querySelector('#drawer h2, #drawer .drawer-name')||{}).textContent]")
    ok('Open profile opens that person', op[0] and 'Alexa Marucci' in (op[1] or ''), op)
    chip = pg.locator('#drawer .person-chip').first
    await chip.click(button='right'); await pg.wait_for_timeout(300)
    m2 = await menu517(pg)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    still = await pg.evaluate("document.getElementById('drawer').classList.contains('open')")
    ok('the profile’s people have the same menu, and Esc closes only the menu, not the profile under it', m2 and m2['name'].startswith('Actions for ') and still, [m2, still])
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)
    await pg.evaluate("toggleDirEditModal()"); await pg.wait_for_timeout(500)
    await card.click(button='right', position={'x': 60, 'y': 60}); await pg.wait_for_timeout(300)
    m3 = await menu517(pg)
    ok('while editing, Remove from directory comes last, in red, after a separator', m3 and m3['items'][-1] == 'Remove from directory (red)' and m3['items'][-2] == '—', m3)
    await pg.locator('.pvx-cx [role=menuitem]', has_text='Remove from directory').click(); await pg.wait_for_timeout(500)
    rm = await pg.evaluate("[!!document.querySelector('#empGrid .emp-card[data-id=\"3\"]'), document.getElementById('toast').innerText]")
    ok('Remove from directory takes the person off and offers Undo, like the card’s Remove', not rm[0] and 'Undo' in rm[1], rm)
    await pg.evaluate("toggleDirEditModal()"); await pg.wait_for_timeout(500)
    # a selection inside a card keeps the browser's menu (Copy)
    await pg.evaluate("""(()=>{const t=document.querySelector('#empGrid .emp-card[data-id="4"] .emp-contact, #empGrid .emp-card[data-id="4"] .qa-row')||document.querySelector('#empGrid .emp-card[data-id="4"]');const r=document.createRange();r.selectNodeContents(t);getSelection().removeAllRanges();getSelection().addRange(r);
      window.__cm517=null;document.addEventListener('contextmenu',e=>setTimeout(()=>window.__cm517=e.defaultPrevented),{once:true})})()""")
    pt = await pg.evaluate("(()=>{const r=getSelection().getRangeAt(0).getClientRects()[0];return [r.left+Math.min(r.width/2,20),r.top+r.height/2]})()")
    await pg.mouse.click(pt[0], pt[1], button='right'); await pg.wait_for_timeout(300)   # on the selected text itself
    sel = await pg.evaluate("[window.__cm517, !!document.querySelector('.pvx-cx')]")
    await pg.keyboard.press('Escape'); await pg.evaluate("getSelection().removeAllRanges()")
    ok('with text selected in a card, a right-click keeps the browser’s own menu (its Copy)', sel == [False, False], sel)
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(900)
    await pg.locator('#orgView .oc-card', has_text='Gregory Lalka').first.click(button='right'); await pg.wait_for_timeout(300)
    m4 = await menu517(pg); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    await pg.evaluate("window.__cm517=null;document.addEventListener('contextmenu',e=>setTimeout(()=>window.__cm517=e.defaultPrevented),{once:true})")
    await pg.locator('#orgView .oc-card', has_text='colleagues').first.click(button='right'); await pg.wait_for_timeout(300)
    team = await pg.evaluate("[window.__cm517, !!document.querySelector('.pvx-cx')]")
    await pg.keyboard.press('Escape')
    ok('Organization’s people have the menu too; a team tile, which is no one, keeps the browser’s', m4 and m4['name'] == 'Actions for Gregory Lalka' and team == [False, False], [m4, team])
    await ctx.close()

    # ── Dock menus ──
    ctx, pg, errs = await dir517(br)
    mf = await pg.evaluate("""(async()=>{const l=document.querySelector('link[rel=manifest]');const m=await (await fetch(l.href)).json();const sc=m.shortcuts||[];
      const st=await Promise.all(sc.map(async s=>{const u=new URL(s.icons[0].src,l.href);const r=await fetch(u);return r.status}));
      return {names:sc.map(s=>s.name),urls:sc.map(s=>s.url),icons:st,sizes:sc.map(s=>s.icons[0].sizes),lh:m.launch_handler}})()""")
    ok('the Dock menu has four commands, each with its 96 pt symbol: Find a person, Favorites, Doctors, Organization (it had none)',
       mf['names'] == ['Find a person', 'Favorites', 'Doctors', 'Organization'] and mf['icons'] == [200] * 4 and set(mf['sizes']) == {'96x96'} and mf['urls'][0] == '/directory/#find', mf)
    await ctx.close()
    ctx, pg, errs = await dir517(br, path='/directory/#show=favorites')
    await pg.wait_for_timeout(500)
    fv = await pg.evaluate("[location.hash, (document.querySelector('.chip.active')||{}).textContent]")
    ok('#show=favorites opens Directory on Favorites, then tidies the address', fv[0] == '' and 'Favorites' in (fv[1] or ''), fv)
    await pg.evaluate("location.hash='#find'"); await pg.wait_for_timeout(500)
    fd = await pg.evaluate("[location.hash, document.activeElement&&document.activeElement.id]")
    await pg.evaluate("location.hash='#view=org'"); await pg.wait_for_timeout(900)
    og = await pg.evaluate("[location.hash, !document.getElementById('orgView').hidden && document.getElementById('dirPanel').hidden]")
    ok('#find puts the cursor in the search; #view=org shows Organization; each acts once and leaves no trace in the address', fd == ['', 'searchInput'] and og == ['', True], [fd, og])
    ok('no page errors', not errs, errs)
    await ctx.close()

    # ── 44 pt on touch ──
    ctx, pg, errs = await dir517(br, vp=(820, 1180), touch=True)
    await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(600); await pg.evaluate("openReport(1)"); await pg.wait_for_timeout(500)
    t1 = await pg.evaluate("[...document.querySelectorAll('#reportScrim button.dx-btn')].filter(b=>b.getClientRects().length).map(b=>Math.round(b.getBoundingClientRect().height))")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(500)
    t2 = await pg.evaluate("""(()=>{const b=document.querySelector('#empGrid .card-delete-btn');const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      return [-19,19].every(d=>{const t=document.elementFromPoint(x+d,y+3)||document.elementFromPoint(x,y+d);return t===b})||[[0,19],[19,0]].every(([dx,dy])=>document.elementFromPoint(x+dx,y+dy)===b)})()""")
    await pg.evaluate("exitDirEdit();setView('org')"); await pg.wait_for_timeout(800)
    t3 = await pg.evaluate("[...document.querySelectorAll('.oc-controls button')].map(b=>Math.round(b.getBoundingClientRect().height))")
    ok('on touch, the sheets’ buttons, Organization’s zoom and the cards’ Remove reach 44 pt (31–40, 36 and 24 before)', t1 and min(t1) >= 44 and t2 and t3 and min(t3) >= 44, [t1, t2, t3])
    await ctx.close()
