"""n515 · Directory against the HIG: Lists and tables, Lockups, Outline views."""
from core import *
from helpers import *

U515 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
OPEN515 = "[...document.querySelectorAll('#orgView details.oc-o-group')].map(d=>d.open?1:0).join('')"
TOK515 = """(t)=>{const d=document.createElement('span');d.style.color='var('+t+')';document.body.appendChild(d);const c=getComputedStyle(d).color;d.remove();return c}"""


async def dir515(br, vp=(1440, 900), dark=True):
    ctx, pg, errs = await new_page(br, user=U515, vp=vp, dark=dark)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


async def list515(pg):
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(800)
    if not await pg.evaluate("!!document.querySelector('#orgView .oc-outline')"):
        await pg.click('#orgView [data-oclist]'); await pg.wait_for_timeout(600)


@section(id='t515', title='n515 · Directory: the List keeps its open groups, Option-click opens them all, search marks and opens matches; the open person stays marked',
         apps=['directory'], topics=['lists-and-tables', 'lockups', 'outline-views'], engines=('chromium', 'webkit'))
async def s_t515(br):
    ctx, pg, errs = await dir515(br)
    await pg.evaluate("sessionStorage.removeItem('dir_oc_open')")
    await list515(pg)
    n = await pg.evaluate("document.querySelectorAll('#orgView details.oc-o-group').length")
    await pg.click('#orgView details.oc-o-group >> nth=1 >> summary'); await pg.wait_for_timeout(300)
    a = await pg.evaluate(OPEN515)
    await pg.click('#orgView [data-occhart]' if await pg.evaluate("!!document.querySelector('#orgView [data-occhart]')") else '#orgView [data-oclist]'); await pg.wait_for_timeout(500); await pg.click('#orgView [data-oclist]'); await pg.wait_for_timeout(600)  # n520: Chart | List
    b = await pg.evaluate(OPEN515)
    await pg.evaluate("setView('directory')"); await pg.wait_for_timeout(400); await list515(pg)
    c = await pg.evaluate(OPEN515)
    ok('the List keeps the groups you opened when it is drawn again: after the chart and back, and after the people list and back (they all closed)',
       n >= 3 and a[1] == '1' and b == a and c == a, [n, a, b, c])

    await pg.click('#orgView details.oc-o-group >> nth=0 >> summary', modifiers=['Alt']); await pg.wait_for_timeout(300)
    d1 = await pg.evaluate(OPEN515)
    await pg.click('#orgView details.oc-o-group >> nth=0 >> summary', modifiers=['Alt']); await pg.wait_for_timeout(300)
    d2 = await pg.evaluate(OPEN515)
    ok('Option-click on a group opens every group, and again closes every group (it opened only that one)', d1 == '1' * n and d2 == '0' * n, [d1, d2])

    await pg.click('#orgView details.oc-o-group >> nth=1 >> summary'); await pg.wait_for_timeout(300)
    keep = await pg.evaluate(OPEN515)
    await pg.fill('#searchInput', 'phommarath'); await pg.wait_for_timeout(900)
    s1 = await pg.evaluate("""(()=>{const h=[...document.querySelectorAll('#orgView .oc-o-person.n515-hit')];const st=document.querySelector('#orgView .n515-count');
      return {hits:h.map(b=>b.textContent.trim()),open:h.every(b=>!b.closest('details')||b.closest('details').open),shown:h.length&&h[0].getClientRects().length>0,
        st:st&&!st.hidden?st.textContent:'',role:st&&st.getAttribute('role'),inview:h.length?(r=>r.top>=0&&r.bottom<=innerHeight)(h[0].getBoundingClientRect()):false}})()""")
    ok('a search while the List is shown marks the match, opens its group and brings it into view (the List did nothing; the match stayed hidden in a closed group)',
       s1['hits'] == ['Ariana Phommarath'] and s1['open'] and s1['shown'] and s1['inview'], s1)
    ok('…and says how many match, as a status VoiceOver reads', s1['st'] == '1 person matches “phommarath”' and s1['role'] == 'status', [s1['st'], s1['role']])
    await pg.fill('#searchInput', 'zzqx'); await pg.wait_for_timeout(700)
    s2 = await pg.evaluate("document.querySelector('#orgView .n515-count').textContent")
    await pg.fill('#searchInput', ''); await pg.wait_for_timeout(700)
    s3 = await pg.evaluate(OPEN515)
    ok('no match says so; clearing the search puts back the groups you had open', s2 == 'No one matches “zzqx”' and s3 == keep, [s2, s3, keep])

    # the open person stays marked
    await pg.click('#orgView details.oc-o-group >> nth=1 >> .oc-o-person >> nth=0'); await pg.wait_for_timeout(700)
    r1 = await pg.evaluate("""(()=>{const b=document.querySelector('#orgView details.oc-o-group:nth-of-type(1)')&&[...document.querySelectorAll('#orgView details.oc-o-group')][1].querySelector('.oc-o-person');
      return [document.getElementById('drawer').classList.contains('open'),b.getAttribute('aria-current'),getComputedStyle(b).backgroundColor]})()""")
    ok('the row whose profile is open stays marked in the outline (aria-current, a filled row)', r1[0] is True and r1[1] == 'true' and r1[2] == 'rgb(21, 122, 147)', r1)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    r2 = await pg.evaluate("document.querySelectorAll('#orgView [aria-current=\"true\"]:not(.oc-card)').length")   # n528: the chart's chosen card is current too
    ok('…and is no longer marked once the profile closes', r2 == 0, r2)

    sec = await pg.evaluate(TOK515, '--text-secondary')
    tc = await pg.evaluate("getComputedStyle(document.querySelector('#orgView .oc-o-title')).color")
    ok('job titles in the outline are secondary text (they were muted)', tc == sec, [tc, sec])

    await pg.evaluate("setView('directory')"); await pg.wait_for_timeout(500)
    cid = await pg.evaluate("(()=>{const c=[...document.querySelectorAll('#empGrid .emp-card')][2];c.scrollIntoView({block:'center'});return c.dataset.id})()")
    await pg.click(f'#empGrid .emp-card[data-id="{cid}"] .emp-visual'); await pg.wait_for_timeout(700)
    k1 = await pg.evaluate(f"(()=>{{const c=document.querySelector('#empGrid .emp-card[data-id=\"{cid}\"]');return [c.getAttribute('aria-current'),getComputedStyle(c).boxShadow]}})()")
    ok('with a profile open, its card in the list is marked: aria-current and a ring (nothing showed whose profile it was)', k1[0] == 'true' and 'rgb(56, 189, 210) 0px 0px 0px 2px' in k1[1], k1)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    k2 = await pg.evaluate("document.querySelectorAll('#empGrid [aria-current=\"true\"]').length")
    ok('…and unmarked when it closes', k2 == 0, k2)
    await ctx.close()

    ctx, pg, errs = await dir515(br, dark=False)
    await pg.evaluate("openDrawer(1)")
    K3 = "getComputedStyle(document.querySelector('#empGrid .emp-card[data-id=\"1\"]')).boxShadow"
    await until(pg, K3 + ".includes('rgb(15, 107, 130) 0px 0px 0px 2px')", 3000)  # the card's shadow eases in
    k3 = await pg.evaluate(K3)
    ok('in light the ring is #0F6B82', 'rgb(15, 107, 130) 0px 0px 0px 2px' in k3, k3)
    await ctx.close()
