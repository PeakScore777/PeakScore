import { Color, MeshStandardMaterial, Vector3, type IUniform } from "three";

import type { FireColors } from "@/lib/streak/tiers";

export interface FireUniforms extends Record<string, IUniform> {
  uTime: IUniform<number>;
  uWind: IUniform<Vector3>;
  uHeat: IUniform<number>;
  uHue: IUniform<number>;
  uWhite: IUniform<number>;
  uDissolve: IUniform<number>;
  uCenter: IUniform<Vector3>;
  uMass: IUniform<Vector3>;
  uCore: IUniform<Color>;
  uMid: IUniform<Color>;
  uTip: IUniform<Color>;
  uRim: IUniform<Color>;
}

export const fireUniforms = (): FireUniforms => ({
  uTime: { value: 0 }, uWind: { value: new Vector3() }, uHeat: { value: 0 }, uHue: { value: 0 }, uWhite: { value: 0 }, uDissolve: { value: 0 },
  uCenter: { value: new Vector3() }, uMass: { value: new Vector3(1, 1, 1) },
  uCore: { value: new Color() }, uMid: { value: new Color() }, uTip: { value: new Color() }, uRim: { value: new Color() },
});

export const FLAME_COLORS: Record<string, FireColors> = {
  mint: { core: "#e2ff8a", mid: "#4fd873", tip: "#0b9d66", rim: "#1fb56a" },
  ocean: { core: "#b4f4ff", mid: "#38b4f5", tip: "#1660c9", rim: "#1f86e0" },
  gum: { core: "#ffd3dc", mid: "#ff76a4", tip: "#d92a72", rim: "#ee4a8a" },
  night: { core: "#ffb347", mid: "#6a4054", tip: "#241823", rim: "#ff7a2a" },
  gold: { core: "#ffe680", mid: "#f0b01c", tip: "#a86104", rim: "#c98412" },
  rainbow: { core: "#ffe45c", mid: "#ff8a3d", tip: "#f23a6b", rim: "#ff5a4a" },
  team: { core: "#ffe04a", mid: "#ffc414", tip: "#e0342b", rim: "#f08a14" },
};

export function paintFire(uniforms: FireUniforms, colors: FireColors) {
  uniforms.uCore.value.set(colors.core);
  uniforms.uMid.value.set(colors.mid);
  uniforms.uTip.value.set(colors.tip);
  uniforms.uRim.value.set(colors.rim);
}

export const COMMON = /* glsl */ `
uniform float uTime,uHeat,uHue,uWhite,uDissolve;uniform vec3 uCore,uMid,uTip,uRim,uCenter,uMass;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vnoise(p)*.6+vnoise(p*2.1+3.)*.28+vnoise(p*4.3+9.)*.12;}
vec3 spin(vec3 c,float a){vec3 k=vec3(.57735);float s=sin(a),o=cos(a);return c*o+cross(k,c)*s+k*dot(k,c)*(1.-o);}
`;
export const CRUST = /* glsl */ `
vec2 cells(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;
for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z);
vec3 o=vec3(h31(i+g),h31(i+g+17.),h31(i+g+41.));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
`;

/**
 * Piel de fuego. No responde a la luz como un sólido: el color sale de la
 * temperatura (centro claro, contorno y puntas más fríos) y de corrientes que
 * suben. La luz del estudio solo aporta un matiz, para no parecer arcilla.
 */
export function fireSkin(uniforms: FireUniforms, crust: boolean): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.36, metalness: 0, envMapIntensity: 0.55 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 heat;uniform float uTime;uniform vec3 uWind;varying vec2 vHeat;varying vec3 vP;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vHeat=heat;vP=position;float k=heat.y*heat.y;
        transformed.x+=k*(sin(uTime*2.9+position.y*5.)*.06+sin(uTime*4.7+position.y*9.)*.022)+k*uWind.x;
        transformed.z+=k*sin(uTime*2.4+position.y*6.+1.7)*.04+k*uWind.z;
        transformed.y+=k*(sin(uTime*3.8)*.03+uWind.y);
        // El contorno respira: ondas mínimas que suben por toda la masa.
        transformed+=normal*(sin(position.y*13.-uTime*3.4+position.x*5.)*.0045+sin(position.y*21.-uTime*5.1+position.z*9.)*.0025)*smoothstep(.12,.4,position.y);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vHeat;varying vec3 vP;${COMMON}${crust ? CRUST : ""}`)
      .replace("#include <opaque_fragment>", /* glsl */ `
        float ndv=clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.);
        float light=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.3333));
        vec3 q=(vP-uCenter)/uMass;
        float limb=smoothstep(1.03,1.2,length(q))*(1.-smoothstep(.02,.12,vHeat.y))*(1.-smoothstep(-.36,-.14,q.y));
        // Corrientes: ruido estirado en vertical que asciende.
        float flow=fbm(vec3(vP.x*5.5+sin(vP.y*6.-uTime)*.25,vP.y*2.6-uTime*.85,vP.z*5.5));
        float cool=pow(1.-ndv,1.6)*.5+smoothstep(.1,1.25,q.y)*.42+limb*.3+(flow-.5)*.2-uHeat*.25;
        cool=clamp(cool,0.,1.);
        vec3 fire=mix(uCore,uMid,smoothstep(.12,.62,cool));
        fire=mix(fire,uTip,smoothstep(.66,1.12,cool+vHeat.y*.35));
        float tip=clamp(vHeat.y+(flow-.5)*.5*smoothstep(0.,.3,vHeat.y),0.,1.);
        fire=mix(fire,mix(uMid,uTip,smoothstep(.25,.85,tip)),smoothstep(.08,.6,tip));
        // Hebras claras que dejan ver el núcleo.
        float strand=smoothstep(.09,.0,abs(flow-.52))*smoothstep(.2,.75,ndv)*smoothstep(.15,.6,vHeat.y);
        fire=mix(fire,min(uCore*1.1+.04,vec3(1.)),strand*.22);
        ${crust ? /* glsl */ `
        vec2 cell=cells(vP*13.);float plate=smoothstep(.02,.1,cell.y-cell.x);
        float zone=smoothstep(.35,.75,limb+(vnoise(vP*7.)-.5)*.35);
        vec3 lava=mix(vec3(.92,.12,.0),vec3(1.,.52,.06),.5+.5*sin(uTime*2.2+vP.y*16.));
        fire=mix(fire,mix(lava,vec3(.13,.085,.08)*(.75+cell.x*.7)*(.55+light*.6),plate),zone);` : ""}
        fire=spin(fire,uHue);
        // Volumen de figura de estudio: la sombra vira a rojo cálido, la luz satura y un barniz suave dibuja el brillo.
        float form=smoothstep(.12,.92,light)*mix(.55,1.,vHeat.x);
        vec3 shade=fire*vec3(.93,.6,.42);
        outgoingLight=mix(shade,fire*1.04,form);
        // Corazón de la llama: gota más clara sobre la frente.
        vec2 seed=vec2(q.x*2.4,(q.y-.5)*1.5);float drop=length(vec2(seed.x*(1.+max(0.,seed.y)*1.6),seed.y))-.52;
        outgoingLight=mix(outgoingLight,mix(uCore,vec3(1.,1.,.86),.5),(1.-smoothstep(-.12,.1,drop))*step(0.,q.z)*.42*(1.-vHeat.y));
        vec3 gloss=reflectedLight.directSpecular+reflectedLight.indirectSpecular*.55;
        outgoingLight+=min(gloss,vec3(.5))*vec3(1.,.95,.82)*.75;
        outgoingLight+=uRim*pow(1.-ndv,3.)*.22;
        outgoingLight+=uHeat*fire*.35;
        outgoingLight=mix(outgoingLight,vec3(1.,.88,.42),uWhite);
        if(uDissolve>0.){float d=fbm(vP*9.)+(.5-abs(q.y)*.2)*.2;if(d<uDissolve*1.15)discard;outgoingLight=mix(outgoingLight,vec3(1.,.85,.35),smoothstep(.12,.0,d-uDissolve*1.15));}
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `creature-skin-${crust}`;
  return material;
}
