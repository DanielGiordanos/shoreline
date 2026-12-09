"""Client Check-In — the n493 build's own checks (Dec 8 2026): HIG App Shortcuts, Notifications, Status bars.
Safari and the Home Screen tint the status bar with theme-color, which was the page background, not the top bar under it,
so a band of another colour sat above the top bar."""
import os
from core import *
from helpers import *

NOTIF = """(()=>{window.__ciAsked=[];try{if(window.Notification){Notification.requestPermission=function(){window.__ciAsked.push('notification');return Promise.resolve('default');};}}catch(e){}
try{if(window.PushManager){PushManager.prototype.subscribe=function(){window.__ciAsked.push('push');return Promise.reject(new Error('no'));};}}catch(e){}})()"""
THEME = """(dark)=>{const q=dark?'(prefers-color-scheme: dark)':'(prefers-color-scheme: light)';const m=[...document.querySelectorAll('meta[name=theme-color]')].filter(x=>x.media===q);
const h=document.querySelector('header.top').getBoundingClientRect();return {n:m.length,c:m.length?m[0].content:'',top:h.top,hh:h.height,match:matchMedia(q).matches}}"""


def png_rgb(path):
    """a small PNG reader (8-bit RGB or RGBA, not interlaced), so the check needs no image library on GitHub"""
    import zlib, struct
    b = open(path, 'rb').read(); i = 8; idat = b''; w = h = ct = 0
    while i < len(b):
        n, t = struct.unpack('>I4s', b[i:i + 8]); d = b[i + 8:i + 8 + n]; i += 12 + n
        if t == b'IHDR': w, h, bd, ct, _, _, il = struct.unpack('>IIBBBBB', d[:13]); assert bd == 8 and ct in (2, 6) and il == 0
        elif t == b'IDAT': idat += d
    raw = zlib.decompress(idat); bpp = 3 if ct == 2 else 4; st = w * bpp; rows = []; prev = bytearray(st); o = 0
    for _ in range(h):
        f = raw[o]; line = bytearray(raw[o + 1:o + 1 + st]); o += 1 + st
        for x in range(st):
            a = line[x - bpp] if x >= bpp else 0; up = prev[x]; c = prev[x - bpp] if x >= bpp else 0
            if f == 1: line[x] = (line[x] + a) & 255
            elif f == 2: line[x] = (line[x] + up) & 255
            elif f == 3: line[x] = (line[x] + (a + up) // 2) & 255
            elif f == 4:
                pa, pb, pc = abs(up - c), abs(a - c), abs(a + up - 2 * c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else up if pb <= pc else c)) & 255
        rows.append(line); prev = line
    return w, h, (lambda x, y: tuple(rows[y][x * bpp:x * bpp + 3]))


def hexrgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


@section(id='c493', title='n493 · Check-In · Status bars: theme-color matches the top bar, so the status bar and the top bar read as one surface; Check-In never asks to send notifications',
         apps=['checkin'], topics=['status-bars', 'notifications', 'color'], engines=('chromium', 'webkit'))
async def s_c493(br):
    errs = []
    shot = os.path.join(os.environ.get('PVX_SHOTS', '/tmp'), 'c493-top.png')
    for path in ('checkin/', 'flow-client-checkin.html'):
        for vp in ((820, 1180), (390, 844)):
            for dark in (True, False):
                ctx, pg, e = await new_page(br, vp=vp, touch=True, dark=dark)
                await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
                await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(900)
                t = await pg.evaluate(THEME, dark)
                await pg.screenshot(path=shot, clip={'x': vp[0] // 2 - 20, 'y': 0, 'width': 40, 'height': 20})
                w, h, px = png_rgb(shot); got = px(20, 8)
                want = hexrgb(t['c']) if t['c'] else (0, 0, 0)
                ok(f'Status bars · {path} {vp[0]} {"dark" if dark else "light"}: theme-color is the colour of the top bar right under the status bar (it was the page background)',
                   t['n'] == 1 and t['match'] and abs(t['top']) < 1 and t['hh'] > 20 and all(abs(a - b) <= 3 for a, b in zip(got, want)), [t, got])
                errs += e; await ctx.close()
        ctx, pg, e = await new_page(br, vp=(820, 1180), touch=True, dark=True)
        await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]"); await ctx.add_init_script(NOTIF)
        await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(700)
        for st in (1, 2, 3, 4, 5):
            await pg.evaluate(f"current={st};update()"); await pg.wait_for_timeout(250)
        asked = await pg.evaluate("window.__ciAsked")
        ok(f'Notifications · {path}: going through every step never asks to send notifications or subscribes to push (a shared iPad: the next owner would see them)', asked == [], asked)
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs)
