import { Color, DoubleSide, FrontSide, MeshBasicMaterial, MeshStandardMaterial, Vector2, Vector4, type IUniform } from "three";

import type { PetPalette, PetPattern } from "@/lib/creature/lineage";
import { ORB } from "../face";
import { COMMON, CRUST } from "../fire";

export interface PetUniforms extends Record<string, IUniform> {
  uTime: IUniform<number>;
  /** 1 encendida, 0 en reposo. */
  uLife: IUniform<number>;
  uHeat: IUniform<number>;
  uWhite: IUniform<number>;
  uDissolve: IUniform<number>;
  uPattern: IUniform<number>;
  uScales: IUniform<number>;
  /** Etapa de evolución 0–4. La evolución es geometría; esto solo dora cuernos y garras de los mayores. */
  uStage: IUniform<number>;
  /** Melena, plumaje y crestas: cuánto se erizan (en metros) y si se sacuden. */
  uPuff: IUniform<number>;
  uShake: IUniform<number>;
  /** Reactivación: por dónde vuelve la luz y cuánto se nota el recorrido. */
  uFlow: IUniform<Vector4>;
  uSpread: IUniform<number>;
}

const TINTS = ["main", "light", "accent", "deep", "glow", "horn", "hornTip", "web", "iris"] as const satisfies readonly (keyof PetPalette)[];
const uniformOf = (tint: string) => `u${tint[0].toUpperCase()}${tint.slice(1)}`;

export const petUniforms = (): PetUniforms => ({
  uTime: { value: 0 }, uLife: { value: 1 }, uHeat: { value: 0 }, uWhite: { value: 0 }, uDissolve: { value: 0 }, uPattern: { value: 0 }, uScales: { value: 0 }, uStage: { value: 0 }, uPuff: { value: 0 }, uShake: { value: 0 }, uFlow: { value: new Vector4() }, uSpread: { value: 0 },
  ...Object.fromEntries(TINTS.map((tint) => [uniformOf(tint), { value: new Color() }])),
});

export function paintPet(uniforms: PetUniforms, palette: PetPalette, pattern: PetPattern, scales = 0) {
  for (const tint of TINTS) (uniforms[uniformOf(tint)].value as Color).set(palette[tint]);
  uniforms.uPattern.value = pattern;
  uniforms.uScales.value = scales;
}

const PET = /* glsl */ `
uniform float uTime,uLife,uHeat,uWhite,uDissolve,uPattern,uScales,uStage,uSpread;uniform vec4 uFlow;
varying vec3 vRest;
/* Vida en este punto: durante la reactivación la luz recorre el cuerpo; el resto del tiempo es pareja. */
float life(){float k=clamp(.5+dot(vRest-vec3(0.,.6,0.),uFlow.xyz)+uFlow.w*(length(vRest-vec3(0.,.6,.1))*.95-.5),0.,1.);return mix(uLife,smoothstep(0.,.35,uLife*1.35-k),uSpread);}
uniform vec3 uMain,uLight,uAccent,uDeep,uGlow,uHorn,uHornTip,uWeb,uIris;
${COMMON.replace(/^uniform.*$/m, "")}
/* En reposo conserva sus colores: solo bajan un poco, como al caer la tarde. */
vec3 rest(vec3 c){float l=dot(c,vec3(.3,.55,.15));return mix(mix(vec3(l),c,.84)*vec3(.86,.83,.88),c,life());}
float crisp(float v){return smoothstep(.38,.62,v);}
`;

export type PetSurface = "skin" | "horn" | "claw" | "nose" | "tongue" | "web" | "shank" | "beak" | "gold";

const BASE: Record<PetSurface, string> = {
  skin: /* glsl */ `
    float lightZone=crisp(vA.y),accentZone=smoothstep(.2,.8,vB.x);
    vec3 col=mix(uMain,uDeep,vB.y*(1.-lightZone));
    vec2 cell=vec2(0.);
    if(uScales>.01||uPattern>.5)cell=cells(vP*vec3(15.,17.,15.));
    float seam=1.-smoothstep(.02,.16,cell.y-cell.x);
    float hide=(1.-lightZone)*(1.-accentZone);
    // Escamas: placas suaves de borde más oscuro y centro más claro.
    col=mix(col,uDeep,seam*uScales*hide*.55);col=mix(col,mix(uMain,uLight,.35),(1.-smoothstep(.0,.45,cell.x))*uScales*hide*.35);
    if(uPattern>1.5&&uPattern<2.5){float s=sin(vP.z*26.+vP.x*vP.x*30.+(vnoise(vP*5.)-.5)*3.5);col=mix(col,uDeep,smoothstep(.45,.6,s)*hide*smoothstep(-.1,.25,vN.y+.25));}
    if(uPattern>2.5&&uPattern<3.5){float f=h31(floor(vP*9.+vnoise(vP*4.)*1.5));col=mix(col,mix(uDeep,uLight,f),hide*.5);}
    col=mix(col,mix(uLight,uDeep,vB.y*.38),lightZone);
    col=mix(col,uAccent,accentZone);
    float crack=uPattern>.5&&uPattern<1.5?seam*hide*smoothstep(.42,.62,vnoise(vP*4.3+2.)):0.;
    float star=uPattern>3.5?smoothstep(.13,.02,cells(vP*21.).x)*step(.72,h31(floor(vP*21.)))*hide:0.;
    float lit=max(smoothstep(.36,.64,vC.x),max(crack,star));
    col=mix(col,uGlow,lit*.92);ember=lit*uGlow;
    col=mix(col,vec3(.33,.05,.06),crisp(vC.y));rough=.42;`,
  horn: "vec3 col=mix(uHorn,uHornTip,smoothstep(.1,1.,vB.x));col*=1.-vB.y*.55;col=mix(col,vec3(.98,.78,.34)*(.8+.3*vB.x),smoothstep(1.5,3.5,uStage)*smoothstep(.2,.9,vB.x)*.8);rough=mix(.3,.2,smoothstep(1.5,3.5,uStage));",
  claw: "vec3 col=mix(uHornTip,vec3(1.,.96,.88),.55);col=mix(col,vec3(.98,.78,.34),smoothstep(2.5,4.,uStage)*.6);rough=.28;",
  beak: "vec3 col=mix(uHorn,uHornTip,vB.x);col=mix(col,vec3(.33,.05,.06),crisp(vC.y));rough=.26;",
  gold: "vec3 col=mix(vec3(.7,.33,.03),vec3(1.,.7,.16),smoothstep(-.7,.7,vN.y)*.75+.25*vB.x);rough=.16;",
  nose: "vec3 col=vec3(.13,.07,.075);rough=.2;",
  tongue: "vec3 col=vec3(.98,.42,.4);rough=.4;",
  shank: "vec3 col=uHorn*(.92+.08*sin(vP.y*150.));rough=.4;",
  web: /* glsl */ `
    float t=vA.y;vec3 col=mix(uWeb,uGlow,smoothstep(.45,1.05,t+(vnoise(vP*7.)-.5)*.3)*.75);
    float vein=smoothstep(.07,.0,abs(sin(vB.x*9.+vnoise(vP*6.)*2.))*.5)*.25;col=mix(col,uDeep,vein*(1.-t)+smoothstep(.86,1.,vB.x)*.4);ember=uGlow*.16*t;rough=.5;`,
};

/** Un solo material para toda la familia: misma luz, mismo barniz y mismas sombras cálidas que la llama. */
export function petMaterial(uniforms: PetUniforms, surface: PetSurface, plush = false): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.42, metalness: 0, envMapIntensity: 0.6, side: surface === "web" ? DoubleSide : FrontSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 zoneA;attribute vec2 zoneB;attribute vec2 zoneC;varying vec2 vA;varying vec2 vB;varying vec2 vC;varying vec3 vP;varying vec3 vN;varying vec3 vRest;uniform float uPuff,uShake,uTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvA=zoneA;vB=zoneB;vC=zoneC;vP=position;vN=normal;vRest=position;${plush ? "transformed+=(uPuff>0.?normal*uPuff:vec3(0.,uPuff*3.2*smoothstep(0.,1.,vB.x),0.))*smoothstep(0.,.5,vB.x+.25)+vec3(sin(uTime*17.+position.y*7.),0.,cos(uTime*17.+position.x*7.))*.03*uShake;" : ""}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vA;varying vec2 vB;varying vec2 vC;varying vec3 vP;varying vec3 vN;vec3 skinColor;vec3 ember;${PET}${CRUST}`)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor=roughness;{float rough=.4;ember=vec3(0.);${BASE[surface]}skinColor=rest(col);roughnessFactor=rough;}`)
      .replace("#include <opaque_fragment>", /* glsl */ `
        float ndv=clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.);
        float light=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.3333));
        float ao=${surface === "web" ? "1." : "vA.x"};
        float form=smoothstep(.1,.92,light)*mix(.45,1.,ao);
        outgoingLight=mix(skinColor*vec3(.8,.58,.56),skinColor*1.05,form);
        outgoingLight+=min(reflectedLight.directSpecular+reflectedLight.indirectSpecular*.5,vec3(.5))*vec3(1.,.96,.88)*.7;
        outgoingLight+=mix(skinColor,vec3(1.,.8,.5),.35)*pow(1.-ndv,3.)*.3*mix(.4,1.,life());
        float pulse=.8+.2*sin(uTime*2.2+vP.z*6.+vP.y*4.);
        outgoingLight+=ember*life()*(.18*pulse+uHeat*.7)+skinColor*uHeat*.18;
        outgoingLight=mix(outgoingLight,vec3(1.,.88,.42),uWhite);
        if(uDissolve>0.){float d=fbm(vP*8.);if(d<uDissolve*1.15)discard;outgoingLight=mix(outgoingLight,vec3(1.,.85,.35),smoothstep(.12,.0,d-uDissolve*1.15));}
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `pet-${surface}-${plush}`;
  return material;
}

export interface GazeUniforms extends Record<string, IUniform> {
  uOpen: IUniform<number>;
  uJoy: IUniform<number>;
  uTilt: IUniform<number>;
  uBrow: IUniform<number>;
  uSize: IUniform<number>;
  uGaze: IUniform<Vector2>;
  uSlit: IUniform<number>;
  /** Guiño del ojo derecho. */
  uWink: IUniform<number>;
  /** 1 si la especie tiene cejas; un ave o una salamandra, no. */
  uBrows: IUniform<number>;
}
export const gazeUniforms = (brows = true): GazeUniforms => ({ uOpen: { value: 1 }, uJoy: { value: 0 }, uTilt: { value: 0 }, uBrow: { value: 0 }, uSize: { value: 1 }, uGaze: { value: new Vector2() }, uSlit: { value: 0 }, uWink: { value: 0 }, uBrows: { value: brows ? 1 : 0 } });

/** Ojos y cejas: el mismo dibujo que la llama base, abombado sobre la cabeza de cada especie. */
export function petEyes(uniforms: PetUniforms, gaze: GazeUniforms): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const at = "vec2 at=vec2(mix(-1.25,1.25,zone.x),mix(-1.2,1.95,zone.y));";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, gaze);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 zoneA;attribute vec2 zoneB;varying vec3 vEye;varying vec3 vRest;uniform float uOpen,uJoy,uSize,uWink;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvEye=vec3(zoneA,zoneB.x);vRest=position;{vec2 zone=zoneA;${at}at/=uSize;transformed+=normal*(.004+.03*sqrt(max(0.,1.-dot(at,at)))*uOpen*(1.-uJoy)*(1.-uWink*step(.5,zoneB.x)));}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vEye;uniform float uOpen,uJoy,uTilt,uBrow,uSize,uSlit,uWink,uBrows;uniform vec2 uGaze;${PET}${ORB}`)
      .replace("#include <opaque_fragment>", /* glsl */ `
        vec2 zone=vEye.xy;${at}float side=vEye.z>.5?1.:-1.;
        vec4 o=orb(at/uSize,side,uOpen*(1.-uWink*step(0.,side)),uJoy,uGaze,uTilt,mix(uIris*.7,uIris,life()),.55,uSlit);
        // Sobre un pelaje oscuro, el párpado cerrado se dibuja claro: si no, los ojos desaparecen.
        float closed=max(step(.86,uJoy),step(uOpen*(1.-uWink*step(0.,side)),.13));
        o.rgb=mix(o.rgb,rest(uLight),closed*smoothstep(.2,.11,dot(uMain,vec3(.3,.55,.15))));
        // Ceja: una pincelada corta que da carácter.
        vec2 b=at-vec2(side*.04,1.42+uBrow*.22);b.y-=side*b.x*uTilt*.42-b.x*b.x*.16*(1.-abs(uTilt));
        float brow=length(b-vec2(clamp(b.x,-.42,.42),0.))-.135*(1.-abs(b.x)*.35);
        float k=edge(brow*.12)*uBrows;vec3 ink=rest(mix(uDeep,vec3(.2,.07,.05),.35));
        o=vec4(mix(ink,o.rgb,o.a),max(o.a,k));
        outgoingLight=mix(o.rgb,vec3(1.,.88,.42),uWhite);diffuseColor.a=o.a*(1.-smoothstep(.05,.5,uDissolve));if(diffuseColor.a<.01)discard;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "pet-eyes";
  return material;
}

/** Piezas blandas que se erizan, se relajan y se sacuden. */
export const isPlush = (part: string) => /^(mane|crest|fur|gill|down)/.test(part);

/** Superficie que corresponde a cada grupo de piezas del modelo. */
export function surfaceOf(part: string): PetSurface {
  const group = part.split("-")[0];
  // Joyas de la etapa imperial: aros, cuentas y diademas. Los aros de cada cola se llaman como su cola.
  if (group === "ring" || group === "plate" || /^tail\d--s4$/.test(part)) return "gold";
  if (group === "horn" || group === "spike") return "horn";
  if (group === "claw" || group === "nose" || group === "tongue" || group === "web" || group === "shank" || group === "beak") return group;
  return "skin";
}
