# Original vector illustration "Bogotá, 9 de abril de 1948" — authored by OmegaX (no third-party assets). Reconstrucción ilustrativa.
import random, json
random.seed(48)
W,H=1000,620
o=[]
A=o.append
A(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" overflow="hidden">')
A('''<defs>
<linearGradient id="bg-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe3ee"/><stop offset="1" stop-color="#f6e7cf"/></linearGradient>
<linearGradient id="bg-smoke" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3f"/><stop offset="1" stop-color="#6b6663"/></linearGradient>
<radialGradient id="bg-fire" cx="0.5" cy="0.8" r="0.7"><stop offset="0" stop-color="#ffd35c"/><stop offset="0.55" stop-color="#f08a2c"/><stop offset="1" stop-color="#c8402a"/></radialGradient>
</defs>''')
# 1 · Bogotá y los cerros orientales
A('<g id="bg-cielo" data-part="cielo"><rect x="0" y="0" width="1000" height="360" fill="url(#bg-sky)"/></g>')
A('<g id="bg-cerros" data-part="cerros"><path d="M0 250 L90 205 L170 232 L260 170 L340 215 L430 150 L520 200 L610 140 L700 195 L790 160 L880 210 L1000 180 L1000 360 L0 360 Z" fill="#9db8a0"/><path d="M0 290 L110 250 L210 280 L330 235 L450 272 L580 228 L700 268 L820 240 L930 275 L1000 255 L1000 360 L0 360 Z" fill="#7fa086"/></g>')
# city roofs low behind the plaza
roofs=[]
x=0
while x<1000:
    w=random.randint(34,64); h=random.randint(22,48)
    col=random.choice(["#d9b99a","#cfa98a","#e3c7a8","#c9a283","#bfa088"])
    roofs.append(f'<rect x="{x}" y="{330-h}" width="{w}" height="{h+30}" fill="{col}"/><path d="M{x} {330-h} L{x+w/2:.0f} {330-h-8} L{x+w} {330-h} Z" fill="#a8603f"/>')
    x+=w+random.randint(0,6)
A('<g id="bg-ciudad" data-part="ciudad">'+''.join(roofs)+'</g>')
# 2 · Plaza de Bolívar: Capitolio (centre-left) and Catedral (right)
cap=['<rect x="270" y="268" width="270" height="92" fill="#e9dfcf" stroke="#b8a98f" stroke-width="2"/>',
     '<path d="M290 268 L405 214 L520 268 Z" fill="#efe6d6" stroke="#b8a98f" stroke-width="2"/>',
     '<path d="M330 268 L405 236 L480 268 Z" fill="#dcd0bb"/>']
for i in range(7):
    cx=300+i*33
    cap.append(f'<rect x="{cx}" y="276" width="14" height="84" fill="#f6efe1" stroke="#b8a98f" stroke-width="1.5"/>')
cap.append('<rect x="262" y="360" width="286" height="12" fill="#cbbd9f"/><rect x="250" y="372" width="310" height="10" fill="#bcae92"/>')
A('<g id="bg-capitolio" data-part="capitolio">'+''.join(cap)+'</g>')
cat=['<rect x="610" y="246" width="190" height="124" fill="#e2d3bb" stroke="#a89877" stroke-width="2"/>',
     '<path d="M630 246 L705 204 L780 246 Z" fill="#ead9bd" stroke="#a89877" stroke-width="2"/>',
     '<path d="M672 204 Q705 160 738 204 Z" fill="#b9895e" stroke="#8c633f" stroke-width="2"/><rect x="702" y="150" width="6" height="22" fill="#8c633f"/><rect x="696" y="158" width="18" height="5" fill="#8c633f"/>',
     '<rect x="690" y="290" width="30" height="80" rx="15" fill="#8a6a49"/>']
for i in range(4):
    cx=626+i*44
    cat.append(f'<rect x="{cx}" y="268" width="12" height="102" fill="#f0e6d0" stroke="#a89877" stroke-width="1.5"/>')
A('<g id="bg-catedral" data-part="catedral">'+''.join(cat)+'</g>')
# plaza ground + street
A('<g id="bg-plaza" data-part="plaza"><rect x="0" y="360" width="1000" height="260" fill="#cdbfa6"/><path d="M0 395 H1000 V404 H0 Z" fill="#b9ab91"/></g>')
# 3 · Carrera Séptima and the tram
A('<g id="bg-calle" data-part="calle"><path d="M0 420 H1000 V500 H0 Z" fill="#8d8780"/><path d="M0 460 H1000" stroke="#d8d2c4" stroke-width="3" stroke-dasharray="26 18"/><path d="M0 436 H1000 M0 486 H1000" stroke="#6f6a64" stroke-width="3"/></g>')
tram=['<rect x="95" y="378" width="250" height="78" rx="12" fill="#2f6b4f" stroke="#1d4733" stroke-width="3"/>','<rect x="95" y="418" width="250" height="14" fill="#efe3c3"/>']
for i in range(6):
    tram.append(f'<rect x="{112+i*40}" y="390" width="28" height="26" rx="3" fill="#cfe2ea" stroke="#1d4733" stroke-width="2"/>')
tram.append('<path d="M220 378 L196 342 H262" fill="none" stroke="#3b3b3b" stroke-width="3"/><circle cx="140" cy="462" r="13" fill="#2a2a2a"/><circle cx="300" cy="462" r="13" fill="#2a2a2a"/>')
A('<g id="bg-tranvia" data-part="tranvia">'+''.join(tram)+'</g>')
# 4 · crowd (generic silhouettes; no individuals)
crowd=[]
cols=["#5b4a3f","#7a5c47","#3f4f63","#6d3f3a","#4c5a45","#8a7352","#34383f","#a5846a"]
rows=[(560,1.0),(535,0.9),(512,0.8)]
for (yb,sc) in rows:
    x=40+random.randint(0,20)
    while x<970:
        c=random.choice(cols); hh=int(70*sc); r=int(13*sc)
        crowd.append(f'<g><rect x="{x-int(15*sc)}" y="{yb-hh+r}" width="{int(30*sc)}" height="{hh}" rx="{int(12*sc)}" fill="{c}"/><circle cx="{x}" cy="{yb-hh+r-2}" r="{r}" fill="#d8b392"/>')
        if random.random()<0.22: crowd.append(f'<path d="M{x+int(12*sc)} {yb-hh+r+8} L{x+int(26*sc)} {yb-hh-14}" stroke="{c}" stroke-width="{int(8*sc)}" stroke-linecap="round"/>')
        crowd.append('</g>')
        x+=int(random.randint(34,48)*sc)
A('<g id="bg-multitud" data-part="multitud">'+''.join(crowd)+'</g>')
# 5 · a generic multi-storey building on the right burns; the tram too (burned trams are documented). The cathedral is untouched.
bld=['<rect x="832" y="236" width="168" height="136" fill="#d2c3ad" stroke="#9c8c72" stroke-width="2"/>']
for r in range(3):
    for c in range(5):
        bld.append(f'<rect x="{846+c*30}" y="{252+r*36}" width="16" height="22" fill="#6c7782"/>')
A('<g id="bg-edificios" data-part="edificios">'+''.join(bld)+'</g>')
sm=['<path d="M850 250 C800 200 830 150 800 110 C780 60 850 20 905 50 C940 0 1000 30 990 90 C1000 140 985 200 950 220 C960 250 930 262 900 256 Z" fill="url(#bg-smoke)" opacity="0.93"/>',
    '<path d="M905 100 C890 66 930 46 955 60 C980 50 1000 80 985 106 C965 124 925 124 905 100 Z" fill="#2c2c31" opacity="0.8"/>']
A('<g id="bg-humo" data-part="humo">'+''.join(sm)+'</g>')
fire=['<path d="M846 372 C836 340 860 322 856 296 C880 312 888 336 882 350 C898 340 904 322 902 308 C926 330 930 360 916 374 Z" fill="url(#bg-fire)"/>',
      '<path d="M930 374 C922 350 940 338 938 322 C956 334 960 352 954 366 C964 360 968 352 968 344 C982 358 982 372 974 376 Z" fill="url(#bg-fire)"/>',
      '<path d="M280 392 C272 364 290 352 288 332 C304 344 310 364 302 384 Z" fill="url(#bg-fire)"/>']
A('<g id="bg-incendio" data-part="incendio">'+''.join(fire)+'</g>')
# 6 · portrait panel (reserved: no licensed likeness available)
por=['<rect x="28" y="28" width="196" height="236" rx="14" fill="#f4ecdc" stroke="#9a8a6d" stroke-width="3"/>',
     '<rect x="42" y="42" width="168" height="168" rx="8" fill="#e5dbc6"/>',
     '<circle cx="126" cy="106" r="38" fill="#b8ad98"/><path d="M52 210 C60 150 96 140 126 140 C156 140 192 150 200 210 Z" fill="#a89d88"/>',
     '<rect x="52" y="224" width="148" height="26" rx="6" fill="#fff6c9" stroke="#c9b25a" stroke-width="1.5"/>']
A('<g id="bg-retrato" data-part="retrato">'+''.join(por)+'</g>')
# 7 · timeline strip (complementary): a rising line so each milestone has its own height for its leader
pts=[("conferencia",150,604),("asesinato",420,590),("violencia",690,576),("frente",900,562)]
tl=['<path d="M40 608 L'+" L".join(f"{x} {y}" for _,x,y in pts)+' L960 556" fill="none" stroke="#7d5ac7" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>']
for hid,x,y in pts:
    tl.append(f'<circle id="bg-{hid}" data-part="hito-{hid}" cx="{x}" cy="{y}" r="9" fill="#ffd34d" stroke="#7d5ac7" stroke-width="3"/>')
A('<g id="bg-linea" data-part="linea">'+''.join(tl)+'</g>')
A('</svg>')
svg=''.join(o)
open('/tmp/art/final/bogota-1948.svg','w').write(svg)
print(len(svg))
