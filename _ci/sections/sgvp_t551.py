"""SGVP — the n551 round's checks (Dec 21 2026): HIG Playing audio, Playing haptics, Playing video. Assessment and Assets left out.
Nothing needed changing: SGVP plays no sound and no video, and its one haptic is the shared menu's 6 ms tick when an admin
touches and holds an intern in the plan (the same as Anesia's, n439). These checks keep it that way: no media and no sound
on any page, one short tick only with the menu on screen, none for a tap, a mouse or an intern."""
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
SLUGS = ['alexa-vander-ploeg', 'benjamin-kerns', 'jordan-hanson', 'kristi-wenger', 'marissa-peck', 'rachel-eberle', 'sarah-herron']
# records any sound, speech, media or vibration a page starts
SPY = """(()=>{ window.__media=[]; const note=k=>window.__media.push(k);
  for (const n of ['AudioContext','webkitAudioContext']) if (window[n]) { const C=window[n]; window[n]=function(...a){ note(n); return new C(...a); }; }
  if (window.HTMLMediaElement) { const p=HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play=function(){ note('play'); return p.apply(this,arguments); }; }
  if (window.speechSynthesis) { const s=speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak=u=>{ note('speak'); return s(u); }; }
  window.__vib=[]; try { Object.defineProperty(navigator,'vibrate',{configurable:true,value:function(p){ window.__vib.push(p); return true; }}); } catch(e){}
})()"""
MEDIA = "[document.querySelectorAll('audio,video,iframe,embed,object').length, window.__media.slice()]"
HOLD = """(async (sel)=>{ const el=document.querySelector(sel); if(!el) return null; el.scrollIntoView({block:'center'}); await new Promise(r=>setTimeout(r,150));
  const r=el.getBoundingClientRect(), o={bubbles:true,cancelable:true,composed:true,pointerType:'touch',isPrimary:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0};
  window.__vib.length=0; el.dispatchEvent(new PointerEvent('pointerdown',o)); await new Promise(r=>setTimeout(r,800));
  const res=[window.__vib.slice(), !!(window.PvxCtx&&PvxCtx.isOpen())]; el.dispatchEvent(new PointerEvent('pointerup',o));
  if (window.PvxCtx&&PvxCtx.isOpen()) PvxCtx.close(false); await new Promise(r=>setTimeout(r,250));
  window.__vib.length=0; el.dispatchEvent(new PointerEvent('pointerdown',o)); await new Promise(r=>setTimeout(r,120)); el.dispatchEvent(new PointerEvent('pointerup',o));
  await new Promise(r=>setTimeout(r,700)); res.push(window.__vib.slice()); return res; })"""


async def page(br, path, user=ADMIN, touch=False, vp=(1440, 900)):
    ctx, pg, errs = await new_page(br, user=user, touch=touch, vp=vp)
    await ctx.add_init_script(SPY)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s551', title='n551 · SGVP · Playing audio, haptics, video: no sound or video anywhere; one short tick, only with the admin hold menu',
         apps=['sgvp'], topics=['haptics', 'audio', 'video'], engines=('chromium', 'webkit'))
async def s_s551(br):
    errs = []
    # 1. audio and video: nothing plays, nothing is embedded, on any SGVP page (signed in as an admin, who sees the most)
    bad = []
    for path in ['sgvp/', 'sgvp/mentors/', 'sgvp/shadow-schedule/'] + [f'sgvp/interns/{s}/' for s in SLUGS] + [f'sgvp/interns/{s}/curriculum/' for s in SLUGS]:
        ctx, pg, e = await page(br, path)
        m = await pg.evaluate(MEDIA)
        if m != [0, []]: bad.append((path, m))
        errs += e; await ctx.close()
    ok('Audio and video · no page plays sound, speaks, or embeds audio, video or a player (18 pages)', not bad, bad)

    # 2. haptics: the plan's Move menu (admins) — one 6 ms tick with the menu on screen; nothing for a tap
    if ENGINE == 'chromium':
        for path in ('sgvp/', 'sgvp/interns/kristi-wenger/curriculum/'):
            ctx, pg, e = await page(br, path, touch=True, vp=(820, 1180))
            await pg.evaluate("(document.getElementById('btnAllCurr')||{click(){}}).click()"); await pg.wait_for_timeout(300)
            r = await pg.evaluate(HOLD, '#currTbody .cell-initials[data-init=KW]')
            ok(f'Haptics · {path} on a touch screen: touch and hold an intern gives one 6 ms tick, with the Move menu on screen; a tap gives none', r == [[6], True, []], r)
            errs += e; await ctx.close()
        # an intern has a menu too since n558 (details, highlights), with the same tick; a mouse never ticks
        ctx, pg, e = await page(br, 'sgvp/', user=INTERN, touch=True, vp=(820, 1180))
        r = await pg.evaluate(HOLD, '#currTbody .cell-initials[data-init=KW]')
        ok('Haptics · an intern holding a cell: one tick, with the menu on screen; a tap gives none', r == [[6], True, []], r)
        errs += e; await ctx.close()
        ctx, pg, e = await page(br, 'sgvp/')
        r = await pg.evaluate(HOLD.replace("pointerType:'touch'", "pointerType:'mouse'"), '#currTbody .cell-initials[data-init=KW]')
        ok('Haptics · with a mouse (a computer): never a tick', r is not None and r[0] == [] and r[2] == [], r)
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
