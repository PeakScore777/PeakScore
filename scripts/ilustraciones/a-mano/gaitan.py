"""Gaitán ante la multitud, dibujado trazo a trazo (sin modelo de imágenes ni fotografías). Escribe gaitan.svg en la carpeta actual; un navegador lo convierte en PNG."""
import math,os,random
random.seed(9)
def cr(P,closed=False,n=14):
    Q=list(P); L=len(Q); out=[]
    rng=range(L if closed else L-1)
    for i in rng:
        a=Q[(i-1)%L] if closed or i>0 else Q[0]; b=Q[i]; c=Q[(i+1)%L]; d=Q[(i+2)%L] if closed or i+2<L else Q[-1]
        for k in range(n):
            t=k/n; out.append(tuple(.5*((2*b[j])+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(-a[j]+3*b[j]-3*c[j]+d[j])*t**3) for j in (0,1)))
    if not closed: out.append(Q[-1])
    return out
S=[]
def d(p,z=True): return "M"+"L".join(f"{x:.1f} {y:.1f}" for x,y in p)+("Z" if z else "")
INK="#2b1d17"
def fill(P,c,o=1,cls="w",raw=False): S.append(f'<path d="{d(P if raw else cr(P,True))}" fill="{c}" opacity="{o}" class="{cls}"/>')
def ink(P,w=5,c=INK,o=1,a=.15,b=.1,raw=False):
    p=P if raw else cr(P); n=len(p); L=[];R=[]
    for i,(x,y) in enumerate(p):
        q=p[min(n-1,i+1)];r=p[max(0,i-1)];dx,dy=q[0]-r[0],q[1]-r[1];m=math.hypot(dx,dy) or 1;t=i/max(1,n-1)
        k=w/2*(min(1,a+t*4)*min(1,b+(1-t)*4))*(.86+.2*math.sin(i*.31+w)); L.append((x-dy/m*k,y+dx/m*k));R.append((x+dy/m*k,y-dx/m*k))
    S.append(f'<path d="{d(L+R[::-1])}" fill="{c}" opacity="{o}"/>')
def shape(P,c,w=5,shade=None):
    fill(P,c); ink(P+[P[0],P[1]],w)
def hatch(x,y,w,h,n,ang=.9,c=INK,o=.35,lw=1.8):
    for i in range(n):
        a=x+w*i/n+random.uniform(-2,2); l=h*random.uniform(.6,1); ink([(a,y+random.uniform(0,6)),(a-l*math.cos(ang)*.5,y+l*.5),(a-l*math.cos(ang),y+l*math.sin(ang))],lw,c,o)
def G(tag): S.append(tag)
W,H=1500,900
# ---------- cielo y cerros
G('<g filter="url(#wash)">')
fill([(-40,-40),(1540,-40),(1540,420),(-40,420)],"#dfe3dc",1)
for x,y,r,c in [(200,90,190,"#cfd7d6"),(520,60,230,"#e9e2d2"),(1300,110,230,"#d4d9d5"),(820,120,200,"#eee6d6")]: fill([(x-r,y),(x-r*.4,y-r*.3),(x+r*.4,y-r*.26),(x+r,y),(x+r*.3,y+r*.25),(x-r*.5,y+r*.22)],c,.8)
fill([(-40,300),(120,190),(270,215),(420,120),(560,170),(700,110),(880,190),(1080,130),(1300,200),(1540,150),(1540,460),(-40,460)],"#a9b8ac",.9)
fill([(-40,350),(160,270),(360,290),(560,230),(760,290),(1000,250),(1540,300),(1540,470),(-40,470)],"#8fa294",.75)
G('</g>')
ink([(-10,300),(120,190),(270,215),(420,120),(560,170),(700,110),(880,190)],3,o=.45); ink([(1140,146),(1300,200),(1510,155)],3,o=.45)
# ---------- edificios en fuga
def house(x0,x1,y0,y1,b0,b1,col,fl,win):
    P=[(x0,y0),(x1,y1),(x1,b1),(x0,b0)]
    S.append('<g filter="url(#wash)">'); fill(P,col,1,raw=True); fill([(x0,y0),(x1,y1),(x1,y1+(b1-y1)*.16),(x0,y0+(b0-y0)*.16)],"#5b4a45",.16,raw=True); S.append('</g>')
    pt=lambda u,v:(x0+(x1-x0)*u,(y0+(y1-y0)*u)*(1-v)+(b0+(b1-b0)*u)*v)
    ink([pt(0,0),pt(.5,0),pt(1,0)],6);ink([pt(0,0),pt(0,.5),pt(0,1)],4);ink([pt(1,0),pt(1,.5),pt(1,1)],4); ink([pt(0,.05),pt(1,.05)],2.5,o=.8)
    for f in range(fl):
        v=.12+f*.86/fl; hh=.5/fl
        ink([pt(0,v+.72/fl),pt(1,v+.72/fl)],2.4,o=.6)
        for i in range(win):
            u=(i+.28)/win; uu=u+.44/win
            q=[pt(u,v),pt(uu,v),pt(uu,v+hh),pt(u,v+hh)]; fill(q,"#4d4a50",.85,raw=True); ink(q+[q[0]],2.6,raw=False) if False else S.append(f'<path d="{d(q)}" fill="none" stroke="{INK}" stroke-width="2.6"/>')
            m=pt((u+uu)/2,v),pt((u+uu)/2,v+hh); S.append(f'<path d="M{m[0][0]} {m[0][1]}L{m[1][0]} {m[1][1]}" stroke="#e9dfc9" stroke-width="2.4"/>')
            if f<fl-1:
                e=.09/win; a,bb=pt(u-e,v+hh),pt(uu+e,v+hh); a2,b2=pt(u-e,v+hh*.62),pt(uu+e,v+hh*.62)
                for k in range(7):
                    t=k/6; S.append(f'<path d="M{a[0]+(bb[0]-a[0])*t} {a[1]+(bb[1]-a[1])*t}L{a2[0]+(b2[0]-a2[0])*t} {a2[1]+(b2[1]-a2[1])*t}" stroke="{INK}" stroke-width="1.5"/>')
                ink([a2,b2],3);ink([a,bb],4)
house(-30,170,40,150,640,560,"#dcc095",3,3); house(170,300,120,190,560,515,"#c98f6f",3,3); house(300,400,205,245,515,485,"#e3d3ae",3,3); house(400,470,235,262,485,468,"#b9a58c",2,3)
house(560,650,262,215,468,490,"#d8bf98",2,3); house(650,790,190,130,490,540,"#c7a27e",3,3); house(1210,1530,90,10,600,680,"#d9c49c",3,4)
S.append('<g filter="url(#wash)">'); fill([(-40,560),(400,478),(560,470),(900,520),(1540,620),(1560,900),(900,920),(-40,900)],"#cdbfa6",1); S.append('</g>')
# ---------- multitud: cada quien distinto
SK=["#8d5a3b","#a8704b","#c18a62","#7a4a30","#d3a27c","#b57c55"]; CL=["#5e6672","#7a5a45","#8a8b78","#4b4a55","#a08a6c","#6d7a6c","#8c6a6a","#d9cfb9","#59708a"]
def head(x,y,s,det):
    sk=random.choice(SK);cl=random.choice(CL);t=random.choice(["fedora","fedora","paja","gorra","nada","mujer","mujer","nino","panuelo","calvo"]);w=s*random.uniform(.36,.46);h=s*random.uniform(.48,.58);tilt=random.uniform(-.06,.1)
    if t=="nino": y+=s*.35; 
    lw=max(1.4,s*.045)
    b=[(x-s*.85,y+s*1.6),(x-s*.8,y+s*.95),(x-s*.4,y+s*.66),(x,y+s*.6),(x+s*.4,y+s*.66),(x+s*.8,y+s*.95),(x+s*.85,y+s*1.6)]
    if t=="paja": b=[(x-s*1.05,y+s*1.6),(x-s*.7,y+s*.85),(x-s*.2,y+s*.58),(x+s*.2,y+s*.58),(x+s*.7,y+s*.85),(x+s*1.05,y+s*1.6)]; cl="#8b6b4d"
    shape(b,cl,lw*1.3)
    if t in("fedora","calvo"): fill([(x-s*.14,y+s*.58),(x+s*.14,y+s*.58),(x,y+s*.95)],"#efe6d2"); ink([(x,y+s*.62),(x+s*.02,y+s*.95)],s*.09,random.choice(["#8c2f28","#2e3a4a","#3c3c35"]))
    if t=="paja":
        ink([(x-s*.5,y+s*1.02),(x,y+s*1.14),(x+s*.5,y+s*1.02)],lw*1.4,"#e0cda4")
    if t in("mujer","panuelo"): fill([(x-w*1.25,y+h*.9),(x-w*1.35,y-h*.3),(x-w*.6,y-h*1.2),(x+w*.6,y-h*1.2),(x+w*1.35,y-h*.3),(x+w*1.25,y+h*.9)],random.choice(["#2a1c18","#4a2e20","#1f1a1c"]) if t=="mujer" else random.choice(["#b8a27a","#7d8fa0","#a86f5f"])); 
    f=[(x-w,y-h*.2),(x-w*.85,y+h*.45),(x-w*.3,y+h*.98),(x+w*.3,y+h*.98),(x+w*.85,y+h*.45),(x+w,y-h*.2),(x+w*.6,y-h*.95),(x-w*.6,y-h*.95)]
    shape(f,sk,lw); fill([(x+w*.25,y-h*.5),(x+w*.95,y-h*.2),(x+w*.8,y+h*.45),(x+w*.3,y+h*.95)],"#4a2a20",.22)
    ey=y-h*.02;mx=w*.12
    for q in(-1,1):
        ex=x+mx+q*w*.42; ink([(ex-w*.24,ey-h*.24-random.uniform(0,.08)*h),(ex,ey-h*.34),(ex+w*.24,ey-h*.24)],lw*1.2,a=.5,b=.5); S.append(f'<ellipse cx="{ex:.1f}" cy="{ey:.1f}" rx="{w*.13:.1f}" ry="{h*.1:.1f}" fill="{INK}"/>')
    ink([(x+mx,ey),(x+mx+w*.14,ey+h*.3),(x+mx-w*.05,ey+h*.34)],lw)
    m=random.choice(["grito","serio","sonrisa","grito"]); my=y+h*.62
    if m=="grito": S.append(f'<ellipse cx="{x+mx:.1f}" cy="{my:.1f}" rx="{w*.25:.1f}" ry="{h*.16:.1f}" fill="#4a1512"/><path d="M{x+mx-w*.18:.1f} {my-h*.08:.1f}h{w*.36:.1f}" stroke="#f3e9d8" stroke-width="{h*.06:.1f}"/>')
    elif m=="sonrisa": ink([(x+mx-w*.32,my-h*.05),(x+mx,my+h*.08),(x+mx+w*.32,my-h*.07)],lw*1.2)
    else: ink([(x+mx-w*.27,my),(x+mx+w*.27,my+1)],lw*1.2)
    if t in("fedora","paja","calvo") and random.random()<.5: ink([(x+mx-w*.4,my-h*.12),(x+mx,my-h*.24),(x+mx+w*.4,my-h*.12)],lw*2.6,random.choice([INK,"#8b8178"]),a=.4,b=.4)
    if t=="fedora":
        c=random.choice(["#4e443f","#7d6a55","#5c6670","#2f2a2b"]); shape([(x-w*.95,y-h*.75),(x-w*.85,y-h*1.6),(x-w*.2,y-h*1.72),(x+w*.1,y-h*1.6),(x+w*.8,y-h*1.62),(x+w*.95,y-h*.75)],c,lw); ink([(x-w*.95,y-h*.86),(x,y-h*.78),(x+w*.95,y-h*.86)],lw*3,"#1f1716"); shape([(x-w*1.7,y-h*.66),(x-w*.8,y-h*.85),(x+w*.8,y-h*.85),(x+w*1.7,y-h*.7),(x+w*.7,y-h*.52),(x-w*.7,y-h*.5)],c,lw)
    if t=="paja": shape([(x-w*.8,y-h*.7),(x-w*.6,y-h*1.6),(x+w*.6,y-h*1.6),(x+w*.8,y-h*.7)],"#d9bd82",lw); ink([(x-w*.8,y-h*.86),(x,y-h*.8),(x+w*.8,y-h*.86)],lw*2.4,INK); shape([(x-w*2,y-h*.55),(x-w*.8,y-h*.85),(x+w*.8,y-h*.85),(x+w*2,y-h*.55),(x+w*.7,y-h*.48),(x-w*.7,y-h*.48)],"#e2c88f",lw)
    if t=="gorra": shape([(x-w*1.15,y-h*.55),(x-w,y-h*1.2),(x,y-h*1.42),(x+w*1.05,y-h*1.15),(x+w*1.1,y-h*.55),(x,y-h*.7)],random.choice(["#6f6a5e","#4d5a63","#7c5b48"]),lw); ink([(x-w*.9,y-h*.52),(x,y-h*.42),(x+w*1.35,y-h*.5)],lw*2.6)
    if t in("nada","nino","mujer"): fill([(x-w*1.04,y-h*.2),(x-w*1.08,y-h*.9),(x-w*.3,y-h*1.32),(x+w*.6,y-h*1.22),(x+w*1.08,y-h*.6),(x+w*1.02,y-h*.15),(x+w*.7,y-h*.62),(x-w*.2,y-h*.7)],random.choice(["#221714","#3a241b"]))
    if t=="calvo": 
        for q in(-1,1): fill([(x+q*w*.95,y-h*.5),(x+q*w*1.12,y-h*.1),(x+q*w*.98,y+h*.2)],"#cfc8bd")
    if t=="panuelo": ink([(x-w*.98,y-h*.3),(x,y-h*.92),(x+w*.98,y-h*.3)],lw*1.6)
def arm(x,y,s):
    sk=random.choice(SK);c=random.choice(CL); ink([(x,y+s*1.2),(x+s*.12,y+s*.4),(x+s*.05,y-s*.2)],s*.36+4,INK,a=.9,b=.9); ink([(x,y+s*1.2),(x+s*.12,y+s*.4),(x+s*.05,y-s*.2)],s*.36,c,a=.9,b=.9); shape([(x-s*.16,y-s*.15),(x-s*.17,y-s*.45),(x+s*.05,y-s*.55),(x+s*.27,y-s*.42),(x+s*.24,y-s*.12)],sk,2.4)
def flag(x,y,h,s,k):
    ink([(x,y),(x+4,y-h/2),(x+7,y-h)],max(3,s*.05),"#5a3b28",a=.9,b=.9); a=[(x+7,y-h),(x+s*.5,y-h-s*.12),(x+s*1.05,y-h+s*.06),(x+s*1.5,y-h-s*.05),(x+s*1.42,y-h+s*.4),(x+s*1.48,y-h+s*.72),(x+s,y-h+s*.8),(x+s*.5,y-h+s*.66),(x+8,y-h+s*.78)]
    G('<g filter="url(#wash)">');fill(a,"#c4271f");fill([(x+s*.45,y-h-s*.08),(x+s*.72,y-h),(x+s*.72,y-h+s*.74),(x+s*.45,y-h+s*.66)],"#7d120f",.4);G('</g>'); ink(a+[a[0]],max(2,s*.04))
for x in range(395,600,17): S.append(f'<ellipse cx="{x+random.uniform(-4,4):.0f}" cy="{500+random.uniform(-10,8):.0f}" rx="8" ry="10" fill="{random.choice(["#5f5048","#8a7462","#4b4648","#b09372"])}" opacity=".85"/>')
flag(330,560,150,70,0);flag(560,560,140,60,1)
for row,(y,s,x0,x1,st) in enumerate([(530,24,270,740,36),(566,32,170,760,48),(615,44,60,790,66),(680,60,-10,800,92),(765,82,30,800,136),(872,106,-10,760,180)]):
    x=x0+random.uniform(0,20)
    while x<x1:
        if random.random()<.22 and row<5: arm(x+st*.5,y-s*.7,s)
        head(x+random.uniform(-5,5),y+random.uniform(-s*.16,s*.16),s*random.uniform(.92,1.1),row); x+=st*random.uniform(.9,1.12)
    if row==2: flag(150,640,260,130,2)
    if row==3: flag(610,700,250,115,3)
G('<!--FIG-->')
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'gaitan_figura.py')).read())
flt='''<filter id="wash" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="4" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" result="s"/><feTurbulence type="fractalNoise" baseFrequency=".011 .016" numOctaves="5" seed="12" result="m"/><feColorMatrix in="m" type="matrix" values="0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .9  .85 0 0 0 -.36" result="l"/><feComposite in="l" in2="s" operator="in" result="ll"/><feMerge><feMergeNode in="s"/><feMergeNode in="ll"/></feMerge></filter>
<filter id="fw" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".014 .02" numOctaves="4" seed="21" result="m"/><feColorMatrix in="m" type="matrix" values="0 0 0 0 1  0 0 0 0 .93  0 0 0 0 .82  .42 0 0 0 -.2" result="l"/><feComposite in="l" in2="SourceGraphic" operator="in" result="ll"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="ll"/></feMerge></filter><filter id="haze" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="45"/></filter><filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="7"/><feColorMatrix type="matrix" values="0 0 0 0 .35  0 0 0 0 .27  0 0 0 0 .2  0 0 0 .55 -.2"/></filter><filter id="soft"><feGaussianBlur stdDeviation="9"/></filter><filter id="soft4"><feGaussianBlur stdDeviation="4"/></filter>'''
open('gaitan.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs>{flt}</defs><rect width="{W}" height="{H}" fill="#fbf8f1"/>{"".join(S)}<rect width="{W}" height="{H}" filter="url(#grain)" opacity=".28" style="mix-blend-mode:multiply"/></svg>')
