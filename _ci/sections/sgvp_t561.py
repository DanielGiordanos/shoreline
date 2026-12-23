"""SGVP — the n561 build's own checks (Dec 22 2026): HIG Toolbars, Path controls, Search fields, Sidebars. Buttons squeezed the
sections out of the bar: editing a profile on an iPad showed two of six, Mentors on an iPhone one; long search hints were cut."""
from core import *
from helpers import *
ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
KRISTI = '{"uid":"u7","email":"kristi.wenger@vca.com","displayName":"Kristi Wenger"}'
BAR = """(()=>{const s=document.getElementById('pvxSubnav'),w=s.querySelector('.switcher'),o=e=>e.getBoundingClientRect(),W=o(w),v=e=>o(e).width>0&&getComputedStyle(e).display!=='none';
  const B=[...s.querySelectorAll('.pvx-actions>button')].filter(v),a=o(w.querySelector('.active'));
  return {all:[...w.querySelectorAll('.seg')].every(e=>o(e).left>=W.left-1&&o(e).right<=W.right+1),active:a.left>=W.left-1&&a.right<=W.right+1,room:Math.round(W.width),clear:!B.length||W.right<=Math.min(...B.map(b=>o(b).left))||W.bottom<=o(B[0]).top,
    small:B.filter(b=>o(b).height<43.5||o(b).width<43.5).length,peek:B.filter(b=>o(b).width<50&&b.querySelector('svg')&&(()=>{const g=document.createRange();g.selectNodeContents(b);const R=o(b);return [...b.childNodes].some(n=>{if(n.nodeType!==3&&n.tagName!=='SPAN'||!n.textContent.trim())return false;g.selectNodeContents(n);const q=g.getBoundingClientRect();return q.width&&q.left<R.right-1})})()).length,named:B.every(b=>(b.getAttribute('aria-label')||b.textContent).trim()&&(o(b).width>50||b.title)),b:B.map(b=>(b.getAttribute('aria-label')||b.textContent).trim().replace(/\\s+/g,' ')),over:document.documentElement.scrollWidth-innerWidth,h:Math.round(o(s).height)}})()"""


async def page(br, path, user, vp):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, dark=True, touch=True)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s561', title='n561 · SGVP · Toolbars: the sections stay in reach at every width; Search fields: the hint fits',
         apps=['sgvp'], topics=['toolbars', 'search'], engines=('chromium', 'webkit'))
async def s_s561(br):
    errs, bad, hints = [], [], []
    for path, u in (('sgvp/', ADMIN), ('sgvp/mentors/', ADMIN), ('sgvp/shadow-schedule/', ADMIN), ('sgvp/interns/kristi-wenger/', KRISTI), ('sgvp/interns/kristi-wenger/curriculum/', KRISTI), ('sgvp/interns/kristi-wenger/', ADMIN)):
        ed = path.endswith('wenger/') and u == ADMIN
        for vp in ((1440, 900), (1180, 820), (820, 1180), (390, 844)):
            ctx, pg, e = await page(br, path, u, vp)
            r = await pg.evaluate(BAR); fits = vp[0] > 1000 or (vp[0] == 820 and not ed)
            if not (r['active'] and r['clear'] and r['named'] and not r['small'] and not r['peek'] and r['over'] <= 0 and r['h'] <= 120 and (r['all'] if fits else r['room'] >= 230)): bad.append((path, ed, vp[0], r))
            if vp[0] == 390 and not ed:
                h = await pg.evaluate("(()=>{const c=document.createElement('canvas').getContext('2d');return ['searchInput','pvxAskIn','currSearch'].map(i=>document.getElementById(i)).filter(i=>i&&i.clientWidth).map(i=>{const s=getComputedStyle(i);c.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;return [i.placeholder,c.measureText(i.placeholder).width<=i.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)+1||i.id==='currSearch',i.getAttribute('autocorrect')]})})()")
                hints += h
            errs += e; await ctx.close()
    ok('Toolbars · 6 bars at 1440, 1180, 820 and 390: every section shows from 820 up (four or more while editing), the current one always; buttons are 44 pt, named, and never over the sections', not bad, bad[:3])
    ok('Search fields · on an iPhone the hints fit whole, and autocorrect leaves names alone', len(hints) >= 2 and all(x[1] and x[2] == 'off' for x in hints), hints)
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/', ADMIN, (1180, 820))
    r = await pg.evaluate("(async()=>{const w=n=>new Promise(r=>setTimeout(r,n)),m=document.querySelector('.pvx-tb-more');let x=0;const ex=window.exportProfile;window.exportProfile=()=>{x++};m.click();await w(250);const it=[...document.querySelectorAll('.pvx-cx [role=menuitem]')];const o=[it.map(b=>b.textContent.trim()),m.getAttribute('aria-expanded')];it[1].click();await w(250);o.push(x,m.getAttribute('aria-expanded'));window.exportProfile=ex;toggleEditMode();await w(400);o.push(m.hidden,[...document.querySelectorAll('#pvxSubnav .pvx-actions>button')].filter(b=>b.offsetWidth).map(b=>b.textContent.trim()));return o})()")
    ok('Toolbars · More holds Print, Export and New intern while editing, and they work; it goes when editing ends', r == [['Print', 'Export', 'New intern'], 'true', 1, 'false', True, ['Edit', 'Print']], r)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
