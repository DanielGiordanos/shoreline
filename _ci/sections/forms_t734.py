"""n734 · Forms against the HIG: Images, Inclusion (round 35, the last of Forms' own pass).
Forms on the fake Firebase, with the synthetic t700 consent PDF and a synthetic Spanish one made here."""
import os, struct, tempfile, zlib
from core import *
from forms_t700 import add700
from forms_t729 import page729
from forms_t731 import N


def pdf734(rows, title):
    """A one-page Letter PDF: a title, and for each (words, field name) the words with a text field beside them."""
    esc = lambda t: t.replace('\\', r'\\').replace('(', r'\(').replace(')', r'\)').encode('cp1252')
    o = [b'<</Type/Catalog/Pages 2 0 R/AcroForm<</Fields[' + b' '.join(b'%d 0 R' % (6 + i) for i in range(len(rows))) + b']/DA(/F1 10 Tf 0 g)/DR<</Font<</F1 5 0 R>>>>>>>>', b'<</Type/Pages/Kids[3 0 R]/Count 1>>',
         b'<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>/Annots[' + b' '.join(b'%d 0 R' % (6 + i) for i in range(len(rows))) + b']>>']
    st = b'BT /F1 14 Tf 72 720 Td (' + esc(title) + b') Tj ET\n' + b''.join(b'BT /F1 10 Tf 72 %d Td (%s) Tj ET\n' % (684 - 34 * i, esc(w)) for i, (w, f) in enumerate(rows))
    o += [b'<</Length %d>>stream\n' % len(st) + st + b'endstream', b'<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>']
    o += [b'<</Type/Annot/Subtype/Widget/FT/Tx/T(%s)/Rect[250 %d 500 %d]/P 3 0 R/F 4/DA(/F1 10 Tf 0 g)>>' % (esc(f), 680 - 34 * i, 698 - 34 * i) for i, (w, f) in enumerate(rows)]
    out = b'%PDF-1.5\n'; at = []
    for i, x in enumerate(o): at.append(len(out)); out += b'%d 0 obj\n' % (i + 1) + x + b'\nendobj\n'
    xr = len(out); out += b'xref\n0 %d\n0000000000 65535 f \n' % (len(o) + 1) + b''.join(b'%010d 00000 n \n' % a for a in at) + b'trailer<</Size %d/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF\n' % (len(o) + 1, xr)
    p = os.path.join(tempfile.gettempdir(), 'pvx-t734-consentimiento.pdf'); open(p, 'wb').write(out); return p


ES = [('Nombre del dueño', 'nombre_dueno'), ('Teléfono', 'telefono'), ('Dirección', 'direccion'), ('Nombre de la mascota', 'nombre_mascota'), ('Especie', 'especie'), ('Raza', 'raza'), ('Edad', 'edad'), ('Veterinario', 'veterinario'), ('Fecha de visita', 'fecha_visita'), ('Firma del dueño', 'firma_dueno')]
WANT = {'nombre_dueno': 'owner.name', 'telefono': 'owner.phone', 'direccion': 'family.address', 'nombre_mascota': 'pet.name', 'especie': 'pet.species', 'raza': 'pet.breed', 'edad': 'pet.age', 'veterinario': 'visit.doctor', 'fecha_visita': 'visit.date', 'firma_dueno': 'sign.owner'}
SLOT = "(()=>{const c=document.querySelector('.page canvas.canvas-slot');return c?[c.width,c.clientWidth,+(c.width/c.clientWidth/devicePixelRatio).toFixed(2)]:null})()"


@section(id='t734', title='n734 · Forms: Images, Inclusion (the PDF is as sharp as the screen at every zoom and prints at 300 dots an inch; pictures carry a colour profile; a form in Spanish is understood and read as Spanish)',
         apps=['forms'], topics=['images', 'zoom', 'printing', 'inclusion', 'spanish'], engines=('chromium', 'webkit'))
async def s_t734(br):
    allerrs = []; dpr = lambda n: f"Object.defineProperty(window,'devicePixelRatio',{{get:()=>{n},configurable:true}});"
    # 1 · sharp at every zoom, on a Mac and an iPhone screen
    ctx, pg, errs = await page729(br, js=dpr(2)); await add700(pg); await until(pg, N + ">5", 8000); r = {}
    for z in ('1', '2'):
        await pg.evaluate(f"__forms.state.zoom={z};__forms.render()"); await until(pg, "(s=>s&&s[2]>=.95)(" + SLOT + ")", 6000); r[z] = await pg.evaluate(SLOT)
    ok('n734: the PDF has a pixel for every pixel of a Mac\'s screen, at 100 % and 200 % (it had 80 % and 40 %, so it was soft)', all(v and v[2] >= .95 for v in r.values()), r)
    await pg.evaluate("(()=>{const c=document.querySelector('.page canvas.canvas-slot');c.__mark=1;__forms.select(__forms.state.tpl.boxes[1].id)})()"); same = await pg.evaluate("document.querySelector('.page canvas.canvas-slot').__mark===1"); ok('n734: choosing a box doesn\'t make it soft again, even for a moment', same, same)
    await pg.evaluate("__forms.state.zoom=.5;__forms.render()"); await pg.wait_for_timeout(700); sm = await pg.evaluate(SLOT); ok('n734: zoomed out, the large picture is let go', sm and sm[0] == 1224, sm)
    await pg.evaluate("__forms.state.zoom=2;__forms.render();document.querySelector('[data-mode=rosie]').click()"); await until(pg, "document.querySelectorAll('.page [data-pgtext] p').length>9&&(s=>s&&s[2]>=.95)(" + SLOT + ")", 12000); pv = await pg.evaluate(SLOT); ok('n734: Preview is as sharp', pv and pv[2] >= .95, pv)
    # 2 · print
    await pg.evaluate("document.querySelector('[data-mode=edit]').click();__forms.state.zoom=null;__forms.state.sel=null;__forms.render();window.__pr=[];window.print=()=>{dispatchEvent(new Event('beforeprint'));const c=document.querySelector('.page canvas.canvas-slot');__pr.push(c&&c.width);dispatchEvent(new Event('afterprint'))};0"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('.insp [data-act=print]').click()"); await until(pg, "__pr.length===1", 8000)
    pk = await pg.evaluate("(()=>{const e=new KeyboardEvent('keydown',{key:'p',ctrlKey:true,bubbles:true,cancelable:true});document.dispatchEvent(e);return e.defaultPrevented})()"); await until(pg, "__pr.length===2", 8000); w = await pg.evaluate("__pr"); back = await pg.evaluate("[document.querySelectorAll('.page canvas.canvas-slot').length,document.querySelector('.page canvas.canvas-slot').width>0,!__forms.state.printing]")
    ok('n734: a printed page has 300 dots an inch, from the button and from the keyboard, and the screen comes back (176)', pk and len(w) == 2 and all(x >= 300 * 6.9 for x in w) and back == [1, True, True], (w, pk, back)); allerrs += errs; await ctx.close()
    ctx, pg, errs = await page729(br, js=dpr(3), vp=(390, 760)); await add700(pg); await until(pg, N + ">5", 8000); await until(pg, "(s=>s&&s[2]>=.95)(" + SLOT + ")", 6000); ph = await pg.evaluate(SLOT); await pg.evaluate("__forms.select(__forms.state.tpl.boxes[0].id)"); await pg.wait_for_timeout(900); cr = await pg.evaluate("(c=>c&&!c.hidden?+(c.width/c.clientWidth/3).toFixed(2):null)(document.querySelector('.bcrop canvas'))")
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await until(pg, "!!document.querySelector('.tthumb img')", 6000); await pg.wait_for_timeout(300); th = await pg.evaluate("(i=>+(i.naturalWidth/i.clientWidth).toFixed(2))(document.querySelector('.tthumb img'))")
    ok('n734: on an iPhone\'s screen too: the page, the crop of a box and the library\'s pictures', ph and ph[2] >= .95 and cr and cr >= .9 and th >= 2.9, (ph, cr, th)); allerrs += errs; await ctx.close()
    # 3 · colour profiles
    ctx, pg0, errs = await page729(br); ic = {}
    for n in ('icon-180', 'icon-192', 'icon-512', 'icon-maskable-512', 'sc-find', 'sc-signed'):
        b = bytes(await pg0.evaluate("async n=>[...new Uint8Array(await (await fetch('/forms/'+n+'.png')).arrayBuffer())]", n)); i = 8; ic[n] = False
        while i < len(b):
            ln, t = struct.unpack('>I4s', b[i:i + 8])
            if t == b'iCCP': ic[n] = b'RGB XYZ ' in zlib.decompress(b[i + 8:i + 8 + ln].split(b'\0', 1)[1][1:])
            i += ln + 12
    await ctx.close(); ok('n734: Forms\' icons say which colours they mean (no profile)', all(ic.values()), ic)
    # 4 · Spanish
    ctx, pg, errs = await page729(br); p = pdf734(ES, 'Formulario de consentimiento (sintético)')
    async with pg.expect_file_chooser() as fc: await pg.evaluate("document.querySelector('main [data-act=\"upload\"]').click()")
    await (await fc.value).set_files(p); await until(pg, "(__forms.state.tpl||{boxes:[]}).boxes.length>=10", 15000); await until(pg, "document.querySelectorAll('.page [data-pgtext] p').length>9", 8000)
    got = await pg.evaluate("Object.fromEntries(__forms.state.tpl.boxes.map(b=>[b.field,b.src]))"); g = await pg.evaluate("__forms.state.tpl.boxes.every(b=>b.guess===true)")
    ok('n734: a form in Spanish gets its suggestions, all still to be confirmed (it got few, or wrong ones)', got == WANT and g, (got, g))
    lg = await pg.evaluate("[...document.querySelectorAll('.page [data-pgtext] p')].map(p=>[p.lang,p.textContent])"); ok('n734: VoiceOver reads its words with a Spanish voice', sum(l == 'es' for l, t in lg) >= 8 and [l for l, t in lg if t.startswith('Nombre')] == ['es', 'es'], lg)
    await pg.evaluate("""(()=>{const T=__forms.state.tpl;T.boxes=[];T.scan=null;const w=(t,x,y)=>({t,x0:x,x1:x+t.length*5,y0:y,y1:y+9,ocr:true}),W=(s,x,y)=>{let o=[];s.split(' ').forEach(t=>{o.push(w(t,x,y));x+=t.length*5+4});return o};
      window.PvxFind={stop(){},scan:()=>Promise.resolve({ocr:true,pages:[{i:0,w:612,h:792,ocr:true,rotated:false,rects:[],squares:[{x:80,y:500,s:10},{x:80,y:480,s:10},{x:80,y:420,s:10},{x:80,y:400,s:10}],lines:[{x0:200,x1:400,y:600}],words:[].concat(W('Nombre del dueno',100,602),W('Cremacion privada',96,500),W('Cremacion comunal',96,480),W('Autorizo reanimacion',80,436),W('Acepto',96,420),W('No acepto',96,400))}]})};__forms.render();document.querySelector('[data-act=find]').click()})()"""); await until(pg, "__forms.state.tpl.boxes.length===5", 5000)
    sc = await pg.evaluate("__forms.state.tpl.boxes.map(b=>[b.src,b.opt||null,b.label&&b.label.es||null,b.groupEs||null])")
    ok('n734: so does a scan, aftercare included; a question printed in Spanish keeps its words as its Spanish', ['owner.name', None, None, None] in sc and ['aftercare.care', 'private', None, None] in sc and ['aftercare.care', 'communal', None, None] in sc and ['family.choice', None, 'Acepto', 'Autorizo reanimacion'] in sc, sc)
    allerrs += errs; await ctx.close(); ctx, pg, errs = await page729(br); await add700(pg); await until(pg, "document.querySelectorAll('.page [data-pgtext] p').length>5", 8000); en = await pg.evaluate("[document.querySelectorAll('.page p[lang=es]').length,__forms.state.tpl.boxes.map(b=>b.src)]")
    ok('n734: a form in English is as it was', en[0] == 0 and en[1][:4] == ['owner.name', 'owner.phone', 'pet.name', 'pet.species'], en); await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300); pt = await pg.evaluate("[...document.querySelectorAll('.pub-h')].map(e=>e.textContent)"); ok('n734: the publish list is headed in plain words', 'Before you publish' in pt, pt)
    allerrs += errs; await ctx.close(); ok('n734: no page errors', not allerrs, allerrs[:3])
