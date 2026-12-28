"""n700 · Forms against the HIG: Design principles, Accessibility, App icons (round 1 of Forms' own pass).
Forms on the fake Firebase, signed in as Daniel, with a synthetic fillable PDF made for the test (fictional names only)."""
import os, json, zlib, base64, struct, tempfile
from core import *

U700 = '{"uid":"dg1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
# "Test consent form (synthetic)": 5 text fields, a tick box and a signature field; no real hospital form
FX700 = """
eNrdWgl4FEXaFoSFDFdQUBQIzZGLkEwfc5IDZjITMiEXOckxhM50z6ShZ3rSPQOJRqMcLnItx0JcRBaWEOUQQhSWH9iFEMAAWXZhheUQOZ9VhF0IIodB3eqe
Tqal84vuDz7mz5Nnquur76j66q2vvuqu4HRTQiQShSmCl86ftwrKIN0M60nGi6FxpItkcQ9JQIADIhib10m6PFAY4yZdHONlbWS4AoFgiCmeooiJUSgTEAgF
1QxImYBCGP+kiItTkC6CZ0AljEacIxMYoEqZSNLTSA9lwyGl2WVjCMrlgJS5lMvg4ig/IRV3khCvXpnpLfaUu0ElC/wivgK0AF0SU9gPm4o0MjTxY+yhP9Ke
qs2e2O7XZKLsdpIlXTaSgwpQFaQsZslpgMOGs4wLFBQLnGqnyTJISTAe3GbjHaws8bocOOt10rgX1BgH4yKnQkpW0OihaIKEMD2kLPUyHpIDRJqE9BpI6WBx
oBpBdcCKl6ZJIErgDgfJtpZEMQ0pSZqm3BzFgScngXMloHT5SjvNABOgZHGbh+K75/BStGCAJu0eSZWlHCWg7qRcXqDHTbKeEsbL4S5C7BQwVAz87q/55Ftr
orhQlbRIyYIZnw4PixOkE2eBB+wU30tImczRQo/TzGCGRFfmERRwtDCwfJEEPEqTHAeEaFGAAfo4sfUlX4loYDBhXpYBT2B+bF6Wn65yUNPws8VMJV3FOAuq
wK1+EzbGXS72l2EJOwlcQbmA87UAMzTjACijXQxojAK/BGkHk0c6KA6MESwmpRO3+fpHOlgS9MhNeznRl57pDOcFDqUYMGueEtDsr+I2rwdwO70QosMEt1MM
wQPGp9VGEhRNg4UE0OIXAr1z4pzNSwvd0+mE5lIvznp4XIDnEpy2i6ZEMgchejAMgw9PSoNo1yAFq8EHQ6XB7xKDD58GMCfxbX0xi0rMohKzVInZL2wR+Swi
n0XKZ/HzmT1gFlNF42miUJoolCYVSmtl8gs7vbSHctPlgCjiIVvUkC1qyJZqyPZL5ontWSUMy68LknUCtBfToAkXVeAiCy5VgYudwP2qcJ+bcD4ItLmJFJWQ
ohJSqoT0C1MiHyXyUVI+ys9H8m5yicYZUYgRhRipENPK5BcmqGmUQBKd5BXlvaK8Vyrv9cuVi+0en5PKW1us/kipbouUUPubwMPx1heJeQZp7JVEWJWw4fgt
aKSx38iUQQWAAEOoDgboh6xAnqJ56BeAJxrsbSYSKCKFBoZ1CiaA2WTS5QAuRGAQA1JwD0vxehBBk+8X8GeQvj2Qg/jRpLOMLROE3AIlv1cqs8gyj1XsLNgW
hAHwg8+IiwOdhRSQZKi84dbRTUwrnkLahM2F87Ak7lSUrQxegCj2pQeaWvQHVk6ua1l6o6hgZnXSYqis87Zn588OKjq5t+nm3G5rVxd/fvWTIPjF8QNid5xz
/3rlyycDag73SV53a8y6wdlXU9TntDuPVL1bPmKS+4UP1pmPG5Yf7p824Eti34wvYy5163xiQB3woGhT9KVW4ktDOsQXqZBG3NfBBGYKpEyI/8+FotQC1WSA
wnzjRVAoyw5FIeI/6wgHrTlQGCgSwLwpE7LAqMsEXyTYgVZlynhBoTEeOLtNDHjROI4n6MC/CgP+twp2UvAyMEtgioBgOoTBvsQjAzgPMKOAqlHDkApMu0Yj
zHubu3MpwgEmijebBXKZ6SDHKXIBmIW3zoHBJYRuvqeSTV73xKGr/+VCV9fRoIvA7WFX32Gwi2h82MVUj8SuuwTs4o8AL4I8cfQi6C8XvsLwOxZ+sfbwK/i4
QwBYrUN9AIbhHwCwm/T8mNCLqJ48etW/YPSqOhx6Ne2iV91h0KvSCehVgzPg/45ezg3SdJJ7FHi1Tx68ul8weLUdDrz6dsGr6zDgBfFCAC+G/gB4p1Ec5Ski
ABgegV8Ubh9cwAqi+qnYUoEY8N9gy/qT4UNmWKbYJvT8pKWft/Oacp3h5KH+yUsm7Xi+VPn11wv+XP/t31Z3+83xiRnfFHY5H7j79Rc/dgV+sqd+8pwt58Y0
e4fWN8R9Ct3rUaNbderMN89WRt2oGhLT8O/zunWFKz6clQKrbCGvnx9wK6jqte7lG7u5AkM0QbPDSnd9PvrER8/V3jnUsPSZ+8bNLcuaFl6+vPnLsOy8zJbm
VYWbwpwfPmN5robeMbTxiOpXSdi5d3bUUw8asy9ZNupro950dV/wUfXe9flNCuOyiwHvqoJe6E7OvnVBEfrH2qTu5hZTQ8ny372zeGSPa8+zsxcvHHlEnzT6
1y3z3eMPnzxKHNrnzXur8TYXtm7hW5+uqVkSuzqrXn9tydEPhx8hNyx3544Lm3UmefdF4n1SCSU2FSz/JOCDi39baykgoLBZ0a+8/XH3PjOOZ35zzFkxuu+u
vx99h+hdtKTE3H9+02FVUePmEe8HfzVoWXnYZ3mN710KNKfH3akNvTDx2L/yTpx4sKOm9uWPVy1zXqjWOO9UX7syPvH3e0++OWdJZmLeBjqR+mzQ3LLGA9OR
v7/91Z7bzL3ZW460jDmyvXaIbM2hyGMEmUbzM2EsuGFrr9fgnub6TzN3B4yqDE48DamvB2bYFCfHdbr6bxTpO5gp29h18VIo3cq6V8w7f6xvn4tnc8lD9c6W
HjDXJ0LuBvSxrjX9z7bW/mdBwYSeTdkHssbejBt56pTLcMraja1lL9zp9Wr9cW3P3d0CG7jG+zu7xw0te3rZjJE7x85sCR3Qs/mVu9MrCud0q/zurrb7qzPD
Fyq33/h2YVEVU6VcOfzG7+9pm49XB9Mz1ryABTzYv+juji6mxoJY90x4a3OY6c2z5n+sj9v+2ra0oFW/bXyetWai0b0brJ9N2FBXc/Lm/4/lltMUMXd1xXU8
be/WP5z9YMPG+6Up+N33YiPO7rU4z1y3/ONQ1aK4199/tm/wu4vqsk4vOn5U36950bwbxTXaa5VXz998ekgVU/nUp6PqdsqBhj1GoGnhnwln6ob6Xq9BPcce
i858ELAiJ3hZgO5a772nX3K/MvPNQy/nor9KMFcYYm4s7Fe8Omx7yrHPLR/eHBNxcGbSt2dGmy+nftRj8Z7AaXJXqDromot2FRh6Xj8f/s8u+2+lrdq7jeta
n6NYV5tx5etOubW3Zzy16ynkQW99UbfLioMD3+uSNSng4DdzZ3fdXn63T0XQ/gU3vrvca/6YiVdaPji6q/LC3eZXKy4OKt9z6fz+tYlLqtAVO7NPN/dIyXFe
nxwSgXzUa3fJ1SmderyPLi+du633anLw2WevNxujbKzpvqapesg6tI7ruXFh/RJjARpYvbmun1aXt6Es/r1dGzprB2z7V+GaE2tOD9xIbOmc+fZ0eH7dRHX9
by8+Byusf+lVk1h1Ysfexo/VTydPOjkp/Qu8xjEi03ptduHqEZF19wYd6P+nL+ZvunRh/eCtumeq8DVN1r+umXX4T1Pf+GI+2XvN7f6xUZu7n8s7+I5+VsQR
696sDXTX4ZGWVzqlbsqJuZL61h32dEpS7KDUoxv31Vg0W97InDgnduc2b9eKafnI0tt3um6tdhgt6uxLs5uSjPPij07oW6D/qzHpakG/1OZTDSsn35/jOjoy
ZErLit1NMZ9tGj8w4Q/WDWk7EzSzrgQkD56eFje7+o2bs6qzbufsj4/SzLu6YtN36yob0iqCblR2MiXU/UYONPXj3OP0P9uaE/e4OLDHbaqA9iUvenFa9/VI
12troaHnrBaP6UDFvt335s5JDVlLzjn4u+SB360dFlS3bMs/h744/UzRjMGBZrkn2jkemoTfNLsdEmITSGnzwABQ/wuPVD8DImGA2xgy/AxqCYOq9Ts0z2MA
GTvP8XAOjwitbdm50eMScnNU8FUib/xHJ+ng6xc4CajCBY3tJuh8co7ySbq+3Zd7fHaO8x8Gw325+vdzc7770uz8yZ8u0R84XaKqn366VD3G0yX6fzldzmw7
XVZ+dfmP2fsPDxt2pYtltCHy9r26gKaXT8ycsCbJipR+t6/kdvHtFS0Dh4Q17ymfFf7lrENY5a2a7Jrcw8eCykY9v2t9qGbEC08zSafIxbtr9w0IHb5qQE2Q
9ql3B6yXI7/dsyXaYc6WKswHX5X60e+lOcrhwj1e9lEHTOx7r+p5FnBVAhImFkJ8XUB8IUF4rQQK4TU+hPpqqK/GrzuADPA1nIMwH4SVKeDLKe4HrAY4T6sX
DsXpOMtftMCw1hH6cafwIUyMMW0YhPwgBB+knbiDNIplvFhaRCdmgHsc4DMo7PMGi7sErUKTzw3pgFk6funZxwBuBgjYxcQYxjOn8MtJmc2RqeBNv4/EtfXd
pzMe9+Dg3oFUrfQsYfDyH2VBXHExrnInuKsB5iQeAJO/5mHiextmGo3CKPAQgiBqNYxgkbA6FIZDW/keFh5Plk8HVws4AXmgf49SAvxIeG0gSIT5rxfxDk2m
ilmcLYcioULJtaLC8PDW5cyvXCjM6xJettkpkuDRRIF7HTzRwz8IFBZ3u/lLEAk4zX3PudJEN57xCjOrHE8RPMZEgFulE8NJhaWpoT/IGTLjLRadWgxzD8c8
Mc6heq0k4IzDOTQepiPyC0OijXROiomeGhKXZ7IkGKOsEaNHl+Qnj8lP9eSUxujcVGxeMDE1dES+tXR0UWRY/nBLVGiUQ2PERuhK4BBbXLAlXRmbE+k1T47w
WEIi83JDcizxWSGTzVaE0hK0iRqfFk+5VaYxXm300DiYilUTUYwxozC6xJ6bost3GIudI6NTp2KOKcFZk0qVyXlUUVSua5yHyxgZHW0qTcwfW5qTSEcEU1lx
pcboEYVWRDncFJmZlJQbUsQpQ4stuNE8MmkUzY5FNKXcqGBONy5yAoGVBgfnWVMistToqPSJUQlFUam20mFjh2VnZxemWTBbRik7ITZ3fJJthHooMkydQ+dM
DSmImWz3EqybQT2lU4kJWNi4V+NkEROTZk3+OAjzYRCGhPCXIewWrfuXwJiRbEggWwltGUDr3gFJvsdDYmaQQJE08V8FHglgyljSroAhTKOA2/7Ad2g1GIQd
aqNpwIIXWlxtNARGZTQU1stoGCqTBbeWMBlNq5LxobBWxodiKpldVKWCZTStVsaHwXK7GCLXh6m0GhlNq1LLaDqV6mGaCtHqZDSVSqYPbEcyfSqdVuY/NaKW
jU2t1cjGoYFRmQ1NO37W6BGZPq2aT0oeomn1MlkdgsrGq0NROZ9aLRubTofJ5lcP62R29QAIMpoK08hpermsTiexCy7hUTTJCovLYoIUBTFaxFZs0+v0GIYS
KlRjR7S4xk6obXAxbAPjIOIezWFVBEtumzrav20aGQkRFIjLD907Bd1w2RkI8x0QwKYLMgthJwWVTOolkl+EQvwFV9qEZQmSGrVOERxsTktQ/AeKrbPf
"""
_fx = os.path.join(tempfile.gettempdir(), 'pvx-t700-test-consent.pdf')
open(_fx, 'wb').write(zlib.decompress(base64.b64decode(''.join(FX700.split()))))

# every text's contrast against what is painted behind it (texts hidden by opacity and disabled buttons left out)
C700 = r"""(ic)=>{
 const rgb=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,/]+/).filter(Boolean).map(Number);return [p[0],p[1],p[2],p.length>3?p[3]:1]};
 const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
 const op=e=>{let a=1;for(let x=e;x;x=x.parentElement)a*=parseFloat(getComputedStyle(x).opacity);return a};
 const bgOf=e=>{const L=[];for(let x=e;x;x=x.parentElement){const b=rgb(getComputedStyle(x).backgroundColor);if(b&&b[3]>0){L.push(b);if(b[3]>=1)break}}
   const bb=rgb(getComputedStyle(document.body).backgroundColor);let c=[bb[0],bb[1],bb[2]];if(L.length&&L[L.length-1][3]>=1){const l=L.pop();c=l.slice(0,3)}
   for(let i=L.length-1;i>=0;i--){const l=L[i];c=c.map((v,k)=>v*(1-l[3])+l[k]*l[3])}return c};
 const top=document.querySelector('#pvxTopnav,nav.topnav');const low=[];let n=0;
 document.querySelectorAll('body *').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height||r.width<=1||r.height<=1||(top&&top.contains(e))||e.closest('button[disabled],[aria-hidden=true]'))return;
   if(![...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim().length>1))return;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||op(e)<0.1)return;
   const fg=rgb(cs.color),bg=bgOf(e),a=fg[3]*op(e),f=fg.slice(0,3).map((v,k)=>v*a+bg[k]*(1-a));const L1=lum(f),L2=lum(bg),cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
   const fz=parseFloat(cs.fontSize),big=fz>=24||(fz>=18.66&&+cs.fontWeight>=700);n++;if(cr<(ic?(big?4.5:7):(big?3:4.5)))low.push([e.textContent.trim().slice(0,24),+cr.toFixed(2),fz])});
 return [n,low.slice(0,12)]}"""


async def forms700(br, vp=(1440, 900), dark=True, touch=False, ic=False, welcome=False):
    ctx, pg, errs = await new_page(br, user=U700, vp=vp, dark=dark, touch=touch)
    if not welcome: await ctx.add_init_script("try{localStorage.setItem('pvx_forms_welcome1','1')}catch(e){}")
    if ic: await pg.emulate_media(contrast='more')
    await pg.goto(f'http://127.0.0.1:{PORT}/forms/')
    await until(pg, "!!document.querySelector('main [data-act=\"upload\"]')", 8000); await pg.wait_for_timeout(300)
    return ctx, pg, errs


async def add700(pg):
    async with pg.expect_file_chooser() as fc:
        await pg.evaluate("document.querySelector('main [data-act=\"upload\"]').click()")
    await (await fc.value).set_files(_fx)
    return await until(pg, "document.querySelectorAll('.paper .box').length>=7", 15000)


def png700(path):
    """width, height and colour type from a PNG's header (2 = RGB, no alpha)"""
    b = open(path, 'rb').read(33)
    return list(struct.unpack('>II', b[16:24])) + [b[25]] if b[:8] == b'\x89PNG\r\n\x1a\n' else None


@section(id='t700', title='n700 · Forms: Design principles, Accessibility, App icons (own icon, Undo on screen, notices that wait, focus back, readable box tags, 44 pt, Increase Contrast 7 : 1)',
         apps=['forms'], topics=['accessibility', 'icons', 'feedback', 'color'], engines=('chromium', 'webkit'))
async def s_t700(br):
    F = os.path.join(BUILD, 'forms')
    # 1 · App icons: Forms' own icon and manifest
    sz = {n: png700(os.path.join(F, n)) if os.path.exists(os.path.join(F, n)) else None for n in ('icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png')}
    want = {'icon-180.png': [180, 180, 2], 'icon-192.png': [192, 192, 2], 'icon-512.png': [512, 512, 2], 'icon-maskable-512.png': [512, 512, 2]}
    mp = os.path.join(F, 'manifest.webmanifest'); m = json.load(open(mp)) if os.path.exists(mp) else {}
    ok('n700: Forms has its own square, opaque icons (180, 192, 512 and a maskable 512) and a manifest named Forms that opens /forms/ and stays in it',
       sz == want and m.get('name') == 'Forms · Pravix' and m.get('start_url') == '/forms/' and m.get('scope') == '/forms/' and any(i.get('purpose') == 'maskable' for i in m.get('icons', [])), (sz, m))
    ctx, pg, errs = await forms700(br, welcome=True)
    hd = await pg.evaluate("""(async()=>{const q=s=>document.querySelector(s);const l=[q('link[rel=icon]'),q('link[rel=apple-touch-icon]'),q('link[rel=manifest]')];
      if(l.some(x=>!x))return null;const r=[];for(const x of l){const f=await fetch(x.href);r.push(f.status)}
      return [r,q('link[rel=icon]').getAttribute('href'),q('link[rel=apple-touch-icon]').getAttribute('href'),(q('meta[name=apple-mobile-web-app-title]')||{}).content]})()""")
    ok('n700: the tab icon, the Home Screen icon and the manifest are linked and load; the Home Screen title is "Forms"',
       hd == [[200, 200, 200], '/forms/icon-192.png', '/forms/icon-180.png', 'Forms'], hd)
    # 4 · focus back: Welcome (Esc) puts it on Add a form…, How Forms works puts it back on the link
    await until(pg, "!!document.querySelector('.welcome')", 4000)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    f1 = await pg.evaluate("(()=>{const a=document.activeElement;return [!!document.querySelector('.welcome'),a&&a.getAttribute('data-act'),!!(a&&a.closest('main'))]})()")
    await pg.evaluate("document.querySelector('[data-act=how]').focus()"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    f2 = await pg.evaluate("!!document.querySelector('.scrim [role=dialog]')")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    f3 = await pg.evaluate("(()=>{const a=document.activeElement;return [!!document.querySelector('.scrim'),a&&a.getAttribute('data-act')]})()")
    ok('n700: closing Welcome to Forms puts the focus on Add a form…; How Forms works gives it back to its link',
       f1 == [False, 'upload', True] and f2 and f3 == [False, 'how'], (f1, f2, f3))
    # 3 · notices wait: the routine one stays 4 s, and while it's pointed at
    added = await add700(pg)
    NOTE = "(()=>{const s=document.querySelector('#pstatus .mtoast');return s?s.textContent.trim().slice(0,30):null})()"
    await pg.wait_for_timeout(3300); n1 = await pg.evaluate(NOTE)
    await pg.wait_for_timeout(1800); n2 = await pg.evaluate(NOTE)
    ok('n700: a routine notice stays 4 s ("Found 7 fields…" is still there at 3.3 s, gone by 5.1 s; it left at 2.8 s)',
       added and n1 and n1.startswith('Found 7 fields') and n2 is None, (added, n1, n2))
    # 2 · Undo on screen
    await pg.evaluate("document.querySelector('.paper .box').focus()"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    nb = await pg.evaluate("document.querySelectorAll('.paper .box').length")
    await pg.evaluate("document.querySelector('[data-act=\"del\"]').click()"); await pg.wait_for_timeout(700)
    u1 = await pg.evaluate("(()=>{const s=document.querySelector('#pstatus .mtoast');const b=s&&s.querySelector('[data-act=\"undo-remove\"]');return [document.querySelectorAll('.paper .box').length,s&&s.firstChild&&s.firstChild.textContent.trim(),!!b,b&&b.textContent.trim(),(document.getElementById('pvxLive')||{}).textContent]})()")
    await pg.hover('#pstatus .mtoast'); await pg.wait_for_timeout(8600)
    u2 = await pg.evaluate("!!document.querySelector('#pstatus [data-act=\"undo-remove\"]')")
    await pg.click('#pstatus [data-act="undo-remove"]'); await pg.wait_for_timeout(350)
    u3 = await pg.evaluate("(()=>{const a=document.activeElement;return [document.querySelectorAll('.paper .box').length,!!document.querySelector('[data-act=\"undo-remove\"]'),!!(a&&a.classList.contains('box')&&a.classList.contains('on'))]})()")
    ok('n700: removing a box says "Box removed" with an Undo button (no keyboard needed); it waits while pointed at; Undo brings the box back, selected and focused',
       u1 == [nb - 1, 'Box removed', True, 'Undo', 'Box removed'] and u2 and u3 == [nb, False, True], (nb, u1, u2, u3))
    await pg.keyboard.press('Delete'); await pg.wait_for_timeout(300)
    k1 = await pg.evaluate("document.querySelectorAll('.paper .box').length")
    await pg.keyboard.press('Meta+z' if ENGINE == 'webkit' else 'Control+z'); await pg.wait_for_timeout(350)
    k2 = await pg.evaluate("document.querySelectorAll('.paper .box').length")
    ok('n700: ⌘Z still brings a removed box back', k1 == nb - 1 and k2 == nb, (nb, k1, k2))
    # 5 · a small box's name tag is readable
    tags = await pg.evaluate("""(()=>{const rgb=s=>s.match(/\\d+(\\.\\d+)?/g).slice(0,3).map(Number);const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
      return [...document.querySelectorAll('.paper .box em')].map(e=>{const cs=getComputedStyle(e),a=lum(rgb(cs.color)),b=lum(rgb(cs.backgroundColor));return [e.closest('.box').dataset.who,+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)]})})()""")
    ok('n700: the name tag over a box reads at 4.5 : 1 or more (white on the deep label colour; dark ink on the signature amber)',
       len(tags) >= 7 and all(c >= 4.5 for _, c in tags), tags)
    ok('n700: no page errors (Mac, dark)', not errs, errs[:3])
    await ctx.close()
    # 6 · 44 pt on touch
    t44 = {}; hs = {}
    for vp in ((820, 1180), (390, 844)):
        ctx, pg, errs = await forms700(br, vp=vp, touch=True)
        a = await pg.evaluate("[document.querySelector('.subnav .srch'),document.querySelector('.howlink')].map(e=>e?Math.round(e.getBoundingClientRect().height):0)")
        await add700(pg)
        b = await pg.evaluate("(()=>{const e=document.querySelector('.name input.title');return e?Math.round(e.getBoundingClientRect().height):0})()")
        if min(a + [b]) < 44: t44[vp[0]] = a + [b]
        sw = await pg.evaluate("[document.documentElement.scrollWidth,innerWidth]")
        if sw[0] > sw[1]: hs[vp[0]] = sw
        await ctx.close()
    ok('n700: on iPad and iPhone the search field, How Forms works and the form\'s name are 44 pt or more (38, 40 and 30 before)', not t44, t44)
    ok('n700: the mapper doesn\'t scroll sideways on iPad or iPhone (Publish… sat 5 pt past the edge in Safari)', not hs, hs)
    # 7 · Increase Contrast: every text 7 : 1 (4.5 from 18 pt bold or 24 pt), library, mapper and Publish sheet, both looks
    low = {}
    for dark in (True, False):
        ctx, pg, errs = await forms700(br, dark=dark, ic=True)
        r1 = await pg.evaluate(C700, True)
        await add700(pg); await pg.wait_for_timeout(300)
        r2 = await pg.evaluate(C700, True)
        await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(350)
        r3 = await pg.evaluate(C700, True)
        for k, r in (('library', r1), ('mapper', r2), ('publish', r3)):
            if r[1] or r[0] < 10: low[('dark ' if dark else 'light ') + k] = r
        if errs: low['errors ' + str(dark)] = errs[:2]
        await ctx.close()
    ok('n700: with Increase Contrast every text in the library, the mapper (box labels too) and the Publish sheet reads at 7 : 1 in dark and in light', not low, low)
