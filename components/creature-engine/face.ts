import { MeshBasicMaterial, Vector2, type IUniform } from "three";

import { clamp, mix } from "./sdf";

/**
 * Sistema facial. Ojos, párpados, pupilas, cejas, mejillas y boca son formas
 * matemáticas dibujadas sobre la curvatura de la cara: cada rasgo tiene su
 * propio control continuo y cualquier expresión se funde con la siguiente.
 */
export interface FaceState {
  /** Párpado superior: 0 cerrado, 1 abierto. */
  open: number;
  /** Párpado inferior: 1 = arco de alegría. */
  joy: number;
  smile: number;
  mouth: number;
  wide: number;
  brow: number;
  /** Inclinación de las cejas: negativo = preocupación, positivo = determinación. */
  tilt: number;
  blush: number;
  size: number;
  wink: number;
  /** Media sonrisa hacia un lado. */
  smirk: number;
}

const base: FaceState = { open: 1, joy: 0, smile: 0.6, mouth: 0, wide: 1, brow: 0, tilt: 0, blush: 0.5, size: 1, wink: 0, smirk: 0 };
export const EXPRESSIONS = {
  neutral: base,
  happy: { ...base, smile: 1, mouth: 0.55, brow: 0.4, blush: 0.8, size: 1.03 },
  curious: { ...base, smile: 0.25, wide: 0.7, brow: 0.9, blush: 0.5, size: 1.1, smirk: 0.3 },
  surprised: { ...base, smile: 0, mouth: 0.8, wide: 0.55, brow: 1.2, blush: 0.4, size: 1.18 },
  excited: { ...base, joy: 1, smile: 1, mouth: 1, wide: 1.15, brow: 0.8, blush: 1 },
  asleep: { ...base, open: 0, smile: 0.35, blush: 0.6, wide: 0.7 },
  focused: { ...base, open: 0.66, smile: 0.1, wide: 0.7, tilt: 0.7, brow: -0.2, blush: 0.2 },
  sad: { ...base, open: 0.78, smile: -0.85, wide: 0.8, brow: 0.2, tilt: -1, blush: 0.2 },
  proud: { ...base, open: 0.6, smile: 1, wide: 1.1, brow: 0.6, blush: 0.8, smirk: 0.35 },
  scared: { ...base, smile: -0.5, mouth: 0.6, wide: 0.9, brow: 0.9, tilt: -0.9, blush: 0.1, size: 1.12 },
  mischievous: { ...base, open: 0.7, smile: 0.9, wide: 1.05, tilt: 0.8, brow: 0.1, blush: 0.5, smirk: 1 },
  determined: { ...base, open: 0.82, smile: 0.7, mouth: 0.35, tilt: 1, brow: -0.1, blush: 0.3 },
  content: { ...base, joy: 1, smile: 0.85, blush: 1 },
  wink: { ...base, smile: 1, mouth: 0.4, brow: 0.4, blush: 0.9, wink: 1 },
  effort: { ...base, open: 0.25, smile: -0.2, mouth: 0.3, wide: 1.1, tilt: 1, blush: 0.6 },
} as const satisfies Record<string, FaceState>;
export type Expression = keyof typeof EXPRESSIONS;

const KEYS = Object.keys(base) as (keyof FaceState)[];

export const ORB = /* glsl */ `
float edge(float d){return 1.-smoothstep(-fwidth(d),fwidth(d),d);}
/* Ojo compartido por toda la familia: esclerótica, iris ámbar, pupila y dos brillos. q va de -1 a 1. */
vec4 orb(vec2 q,float side,float open,float joy,vec2 gaze,float tilt,vec3 iris,float white,float slit){
  vec3 ink=vec3(.13,.05,.035);
  // Arco de alegría: el párpado inferior termina de subir.
  float arc=abs(q.y-(.34-.95*q.x*q.x))-.15*(1.-.35*q.x*q.x);arc=max(arc,abs(q.x)-.94);
  float shut=abs(q.y-(-.26+.42*q.x*q.x))-.1;shut=max(shut,abs(q.x)-.92);
  if(joy>.86)return vec4(ink,edge(arc*.14));
  if(open<.13)return vec4(ink,edge(shut*.14));
  float top=mix(-1.05,1.3,open)-.22*q.x*q.x*(1.-open)+side*q.x*tilt*.34*step(0.,tilt),low=mix(-1.4,.5-.95*q.x*q.x,joy);
  float ball=length(q)-1.;float body=max(max(ball,q.y-top),low-q.y);
  vec2 g=q-gaze*vec2(.2,.16)+vec2(side*.07,.02);
  float d=length(g),R=mix(.94,.8,white);
  vec3 col=mix(vec3(1.,.985,.95),vec3(.93,.8,.68),smoothstep(.1,1.05,q.y*.6+length(q)*.5));
  // Iris: aro oscuro, corona ámbar que se ilumina abajo.
  vec3 ring=mix(iris*.62,iris,smoothstep(.5,-.5,g.y));ring=mix(ring,min(iris*1.35+.12,vec3(1.)),smoothstep(.3,-.8,g.y)*smoothstep(.45,.7,d));
  ring=mix(ring,iris*.38,smoothstep(R-.15,R-.03,d));
  col=mix(col,ring,edge((d-R)*.14));
  float pupil=mix(length(g*vec2(1.,.94))-.55*mix(1.12,1.,white),length(g*vec2(1.75,.92))-.62,slit);
  col=mix(col,vec3(.035,.014,.018),edge(pupil*.14));
  // Reflejo del suelo cálido dentro de la pupila y dos ventanas de luz.
  col+=iris*.34*smoothstep(.45,.0,length(g-vec2(0.,-.42)))*edge(pupil*.14);
  float hi=length((g-vec2(-.24,.34))*vec2(1.,.88))-.27,h2=length(g-vec2(.3,-.26))-.115;
  col=mix(col,vec3(1.),max(edge(hi*.13),edge(h2*.13)*.92));
  col=mix(col,vec3(.62,.26,.05),smoothstep(-.1,-.02,ball)*.85);
  float lash=1.-smoothstep(.0,.22,top-q.y);
  col=mix(col,ink,lash*(1.-smoothstep(.93,1.,open)));
  return vec4(col,edge(body*.13));}
`;

/** Centro y radios de cada ojo sobre la cara, en unidades de la masa. */
const EYE = { x: 0.325, y: 0.06, rx: 0.17, ry: 0.205 };

const FACE = /* glsl */ `
varying vec2 vFace;
uniform vec2 uGaze,uOpen,uJoy;uniform float uSmile,uMouth,uWide,uBrow,uTilt,uBlush,uSize,uSmirk;
float seg(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r;}
vec4 over(vec4 a,vec4 b){float o=b.a+a.a*(1.-b.a);return vec4((b.rgb*b.a+a.rgb*a.a*(1.-b.a))/max(o,1e-4),o);}
vec4 face(){
  vec2 p=facePoint(vFace);
  vec4 o=vec4(0.);
  for(int i=0;i<2;i++){float s=i==0?-1.:1.;
    float b=length((p-vec2(s*.56,-.235))*vec2(1.,1.35));
    o=over(o,vec4(1.,.28,.12,smoothstep(.17,.02,b)*.55*uBlush));
    o=over(o,orb((p-vec2(s*EYE_AT.x,EYE_AT.y))/(EYE_R*uSize),s,i==0?uOpen.x:uOpen.y,i==0?uJoy.x:uJoy.y,uGaze,uTilt,vec3(1.,.5,.05),1.,0.));
    vec2 bc=vec2(s*(EYE_AT.x+.01),EYE_AT.y+EYE_R.y*uSize+.062+uBrow*.045);
    float t=uTilt*.055;
    float bd=seg(p,bc+vec2(-s*.075,-t),bc+vec2(s*.08,t*.6-.012),.026);bd+=pow(abs(p.x-bc.x)/.1,2.)*.018*(1.-abs(uTilt));
    o=over(o,vec4(.86,.3,.03,edge(bd)));}
  float w=.13*uWide*(.8+.35*max(uSmile,0.));vec2 m=p-vec2(uSmirk*.02,-.255);
  float x=m.x/w;float lift=uSmile*.055*(x*x-.45)+uSmirk*.03*x;
  vec3 ink=vec3(.2,.055,.035);
  if(uMouth<.06){float d=max(abs(m.y-lift)-.0145,abs(x)-1.);d=min(d,length(vec2((abs(x)-1.)*w,m.y-(uSmile*.055*.55+uSmirk*.03*sign(x))))-.0145);o=over(o,vec4(ink,edge(d)));}
  else{float h=(.055+uMouth*.165);float roof=lift*.75+(uSmile<.2?h*.42*sqrt(max(0.,1.-x*x)):0.);
    float bowl=roof-(uSmile<.2?h*1.05:h)*sqrt(max(0.,1.-x*x));
    float d=max(max(m.y-roof,bowl-m.y),(abs(x)-1.)*w);
    if(uSmile<.2){float hh=min(h*.72,w*1.12);d=(length(vec2(x*1.12,(m.y+h*.3)/hh))-1.)*min(w,hh);}
    vec3 col=mix(vec3(.42,.07,.05),vec3(.25,.03,.035),smoothstep(-.02,-.12,m.y));
    float tongue=length((m-vec2(0.,-h*.86))/vec2(w*.6,h*.4))-1.;
    col=mix(col,vec3(1.,.42,.3),edge(tongue*.05));
    o=over(o,vec4(ink,edge(d-.013)));o=over(o,vec4(col,edge(d)));}
  return o;}
`;

export class Face {
  readonly material: MeshBasicMaterial;
  private readonly uniforms: Record<string, IUniform> = {
    uGaze: { value: new Vector2() }, uOpen: { value: new Vector2(1, 1) }, uJoy: { value: new Vector2() },
    uSmile: { value: 0 }, uMouth: { value: 0 }, uWide: { value: 1 }, uBrow: { value: 0 }, uTilt: { value: 0 }, uBlush: { value: 0 }, uSize: { value: 1 }, uSmirk: { value: 0 }, uFade: { value: 1 },
  };
  private state: FaceState = { ...base };
  private target: FaceState = base;
  private readonly look = { x: 0, y: 0 };

  constructor(limits: { half: number; top: number; bottom: number }) {
    this.material = new MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const f = (n: number) => n.toFixed(4);
    const space = `#define EYE_AT vec2(${f(EYE.x)},${f(EYE.y)})\n#define EYE_R vec2(${f(EYE.rx)},${f(EYE.ry)})\nvec2 facePoint(vec2 h){return vec2((h.x*2.-1.)*${f(limits.half)},mix(${f(limits.bottom)},${f(limits.top)},h.y)*.93);}`;
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nattribute vec2 heat;varying vec2 vFace;uniform vec2 uOpen,uJoy;uniform float uSize;\n${space}`).replace("#include <begin_vertex>", `#include <begin_vertex>
        vFace=heat;float bulge=0.;vec2 fp=facePoint(heat);
        // Los ojos tienen volumen: la malla se abomba bajo cada uno y se aplana al cerrarlos.
        for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec2 q=(fp-vec2(s*EYE_AT.x,EYE_AT.y))/(EYE_R*uSize);
          bulge+=sqrt(max(0.,1.-dot(q,q)))*(i==0?uOpen.x*(1.-uJoy.x):uOpen.y*(1.-uJoy.y));}
        transformed+=normal*(.009+.045*bulge);`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${space}\nuniform float uFade;${ORB}${FACE}`)
        .replace("#include <opaque_fragment>", "vec4 f=face();outgoingLight=f.rgb;diffuseColor.a=f.a*uFade;if(diffuseColor.a<.004)discard;\n#include <opaque_fragment>");
    };
    this.material.customProgramCacheKey = () => "creature-face";
    this.apply(0);
  }

  set(expression: Expression) {
    this.target = EXPRESSIONS[expression];
  }

  snap() {
    this.state = { ...this.target };
    this.look.x = this.look.y = 0;
    this.apply(0);
  }

  fade(value: number) {
    this.uniforms.uFade.value = value;
  }

  update(dt: number, lookX: number, lookY: number, blink: number) {
    const k = 1 - Math.exp(-dt * 15);
    for (const key of KEYS) this.state[key] = mix(this.state[key], this.target[key], k);
    this.look.x = mix(this.look.x, clamp(lookX, -1, 1), k);
    this.look.y = mix(this.look.y, clamp(lookY, -1, 1), k);
    this.apply(blink);
  }

  dispose() {
    this.material.dispose();
  }

  private apply(blink: number) {
    const { uniforms: u, state: s } = this;
    const open = s.open * (1 - blink);
    (u.uOpen.value as Vector2).set(open, open);
    (u.uJoy.value as Vector2).set(s.joy, Math.max(s.joy, s.wink));
    (u.uGaze.value as Vector2).set(this.look.x, this.look.y);
    u.uSmile.value = s.smile;
    u.uMouth.value = s.mouth;
    u.uWide.value = s.wide;
    u.uBrow.value = s.brow;
    u.uTilt.value = s.tilt;
    u.uBlush.value = s.blush;
    u.uSize.value = s.size;
    u.uSmirk.value = s.smirk;
  }
}
