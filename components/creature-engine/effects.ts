import {
  BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, LatheGeometry, Mesh, RingGeometry, ShaderMaterial, SphereGeometry, Vector2, Color, type IUniform, type Vector3,
} from "three";

import { COMMON } from "./fire";

/**
 * Efectos de los poderes. Todos usan mezcla normal: la aditiva desaparece sobre
 * una interfaz blanca. Los colores van saturados para leerse en claro y oscuro.
 */
type Uniforms = Record<string, IUniform>;
const palette = (): Uniforms => ({
  uTime: { value: 0 }, uAlpha: { value: 0 }, uHeat: { value: 0 }, uHue: { value: 0 }, uWhite: { value: 0 }, uDissolve: { value: 0 },
  uCore: { value: new Color("#ffdf55") }, uMid: { value: new Color("#ff9a14") }, uTip: { value: new Color("#f03a08") }, uRim: { value: new Color("#ff6a0a") },
  uCenter: { value: null }, uMass: { value: null },
});
const shader = (uniforms: Uniforms, vertex: string, fragment: string) =>
  new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `varying vec3 vP;varying vec2 vUv;varying vec3 vN;varying vec3 vV;uniform float uTime;void main(){vUv=uv;vec3 p=position;${vertex}vP=p;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(p,1.);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec3 vP;varying vec2 vUv;varying vec3 vN;varying vec3 vV;uniform float uAlpha${uniforms.uHit ? ",uHit" : ""};${COMMON}void main(){vec3 c;float a;${fragment}gl_FragColor=vec4(c,a*uAlpha);if(gl_FragColor.a<.01)discard;\n#include <colorspace_fragment>\n}`,
  });

abstract class Effect {
  readonly root = new Group();
  readonly uniforms = palette();
  protected mesh!: Mesh<BufferGeometry, ShaderMaterial>;
  protected build(geometry: BufferGeometry, material: ShaderMaterial) {
    this.mesh = new Mesh(geometry, material);
    this.mesh.renderOrder = 6;
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    this.root.visible = false;
  }
  show(time: number, alpha: number) {
    this.root.visible = alpha > 0.01;
    this.uniforms.uTime.value = time;
    this.uniforms.uAlpha.value = alpha;
  }
  hide() {
    this.root.visible = false;
  }
  dispose() {
    this.root.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Núcleo incandescente con lenguas que se desprenden. */
export class Fireball extends Effect {
  constructor() {
    super();
    this.build(new IcosahedronGeometry(1, 5), shader(this.uniforms,
      "float w=sin(p.x*5.+uTime*9.)*sin(p.y*6.-uTime*11.)*sin(p.z*5.+uTime*7.);p*=1.+w*.16;",
      `float f=max(0.,dot(vN,vV));float n=fbm(vP*2.6-vec3(0.,uTime*2.2,0.));float cold=clamp(1.-f*1.15+(n-.5)*.9,0.,1.);
       c=mix(uCore,uMid,smoothstep(.1,.5,cold));c=mix(c,uTip,smoothstep(.5,.95,cold));c=mix(c,vec3(1.,.97,.72),smoothstep(.82,1.,f)*.5);a=smoothstep(.02,.3,f+(n-.45)*.5);`));
  }
  place(at: Vector3, size: number) {
    this.root.position.copy(at);
    this.root.scale.setScalar(Math.max(0.001, size));
  }
}

/** Esfera de energía: borde definido, celdas que laten y onda al recibir un toque. */
export class Shield extends Effect {
  constructor() {
    super();
    this.uniforms.uHit = { value: 0 };
    this.build(new SphereGeometry(1, 48, 32), shader(this.uniforms, "",
      `float f=1.-abs(dot(vN,vV));vec2 h=vec2(vUv.x*24.,vUv.y*14.);h.x+=step(1.,mod(floor(h.y),2.))*.5;vec2 g=abs(fract(h)-.5);
       float hex=smoothstep(.40,.48,max(g.x*1.1+g.y*.5,g.y));float wave=smoothstep(.12,.0,abs(vP.y-(fract(uTime*.55)*2.6-1.3)));
       c=mix(uMid,uTip,smoothstep(.5,1.,f));c=mix(c,uCore,wave*.7+uHit*.5);a=clamp(pow(f,2.2)*.95+hex*(.12+wave*.45+uHit*.4)+.07,0.,.92);`));
  }
}

/** Remolino de llamas que gira sobre su eje. */
export class Tornado extends Effect {
  constructor() {
    super();
    const geometry = new CylinderGeometry(1, 0.62, 1, 48, 24, true);
    geometry.translate(0, 0.5, 0);
    this.build(geometry, shader(this.uniforms,
      "p.xz*=.55+.75*p.y*p.y+.12*sin(p.y*14.-uTime*9.);p.x+=sin(uTime*4.+p.y*5.)*.1*p.y;p.z+=cos(uTime*3.4+p.y*4.)*.1*p.y;",
      `float s=vUv.x*6.283;float n=fbm(vec3(cos(s+uTime*7.+vUv.y*5.)*1.6,vUv.y*4.-uTime*1.4,sin(s+uTime*7.+vUv.y*5.)*1.6));
       float band=smoothstep(.36,.66,n+sin(s*2.+vUv.y*13.+uTime*12.)*.13);c=mix(uTip,uMid,smoothstep(.35,.6,n));c=mix(c,uCore,smoothstep(.58,.8,n));
       a=band*smoothstep(0.,.08,vUv.y)*(1.-smoothstep(.72,1.,vUv.y))*smoothstep(.02,.45,abs(dot(vN,vV)))*.9;`));
  }
}

/** Llamarada en cono que sale de la boca. */
export class Breath extends Effect {
  constructor() {
    super();
    const geometry = new ConeGeometry(0.62, 1.9, 40, 30, true);
    // La punta queda en el origen y el cono avanza hacia +Z.
    geometry.translate(0, -0.95, 0);
    geometry.rotateX(-Math.PI / 2);
    this.build(geometry, shader(this.uniforms,
      "float k=1.-uv.y;p.xy*=1.+sin(uTime*18.+p.z*9.)*.09*k;p.y+=k*k*.22+sin(uTime*13.+p.z*6.)*.05*k;",
      `float k=1.-vUv.y;float n=fbm(vec3(vP.xy*4.,vP.z*2.4-uTime*7.));float cold=clamp(k*.9+(n-.5)*.9,0.,1.);
       c=mix(vec3(1.,.97,.75),uCore,smoothstep(0.,.18,cold));c=mix(c,uMid,smoothstep(.15,.5,cold));c=mix(c,uTip,smoothstep(.5,1.,cold));a=(1.-smoothstep(.5,1.02,k+(n-.45)*.85))*.92;`));
  }
}

/** Estelas de velocidad: cintas horizontales que se estiran detrás del cuerpo. */
export class Streaks extends Effect {
  constructor() {
    super();
    const rows = 13, position = new Float32Array(rows * 12), uv = new Float32Array(rows * 8), normal = new Float32Array(rows * 12), index: number[] = [];
    for (let i = 0; i < rows; i += 1) {
      const y = 0.1 + (i / rows) * 1.35, half = 0.012 + ((i * 7) % 5) * 0.008, long = 0.8 + ((i * 5) % 7) * 0.16, z = (((i * 3) % 5) - 2) * 0.14;
      position.set([0, y - half, z, 0, y + half, z, -long, y - half * 0.2, z, -long, y + half * 0.2, z], i * 12);
      uv.set([0, i / rows, 0, i / rows, 1, i / rows, 1, i / rows], i * 8);
      normal.set([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], i * 12);
      index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(position, 3));
    geometry.setAttribute("normal", new BufferAttribute(normal, 3));
    geometry.setAttribute("uv", new BufferAttribute(uv, 2));
    geometry.setIndex(index);
    this.build(geometry, shader(this.uniforms, "",
      "float n=vnoise(vec3(vUv.x*6.+uTime*16.,vUv.y*40.,0.));c=mix(uCore,uTip,smoothstep(0.,.8,vUv.x+n*.2));a=(1.-vUv.x)*(.45+n*.55);"));
  }
}

/** Onda que se abre: disco de rayos para la explosión solar y anillos para rugidos y aullidos. */
export class Wave extends Effect {
  constructor(rays: boolean) {
    super();
    const geometry = new RingGeometry(0.02, 1, 72, 12);
    const material = shader(this.uniforms, "", rays
      ? `float r=length(vP.xy),a0=atan(vP.y,vP.x);float beam=pow(.5+.5*sin(a0*14.+sin(a0*5.)*2.+uTime*1.5),2.);float n=fbm(vec3(vP.xy*5.,uTime*1.4));
         c=mix(vec3(1.,.98,.8),uCore,smoothstep(.0,.35,r));c=mix(c,uMid,smoothstep(.3,.7,r+n*.2));c=mix(c,uTip,smoothstep(.65,1.,r));a=(1.-smoothstep(.35+beam*.5,.5+beam*.5,r+(n-.5)*.2))*.95;`
      : `float r=length(vP.xy);float k=fract(r*3.2-uTime*1.9);float band=smoothstep(.0,.18,k)*(1.-smoothstep(.22,.5,k));c=mix(uCore,uTip,r);a=band*(1.-smoothstep(.55,1.,r))*smoothstep(.12,.3,r);`);
    this.build(geometry, material);
  }
}

/** Hoja de fuego: núcleo claro y filo que se deshilacha. */
export class Blade extends Effect {
  constructor() {
    super();
    const geometry = new ConeGeometry(0.13, 1.05, 24, 20, true);
    geometry.translate(0, 0.6, 0);
    geometry.scale(1, 1, 0.34);
    this.build(geometry, shader(this.uniforms,
      "float k=clamp(p.y/1.1,0.,1.);p.x+=sin(uTime*14.+p.y*9.)*.03*k;p.xz*=1.+sin(uTime*19.+p.y*17.)*.08;",
      `float f=abs(dot(vN,vV));float n=fbm(vec3(vP.x*7.,vP.y*3.-uTime*3.,1.));float k=vP.y/1.12;c=mix(uTip,uMid,smoothstep(.2,.75,f+(n-.5)*.4));c=mix(c,uCore,smoothstep(.55,.95,f)*(1.-k*.55));c=mix(c,vec3(1.,.98,.85),smoothstep(.9,1.,f)*.5*(1.-k));a=smoothstep(.0,.25,f+(n-.4)*.4)*.97;`));
  }
}

/** Llamitas con ojos: gotas de fuego que saltan alrededor. */
export class Minis extends Effect {
  private readonly copies: Mesh[] = [];
  constructor(count: number) {
    super();
    const profile = Array.from({ length: 18 }, (_, i) => { const t = i / 17; return new Vector2(Math.sin(Math.PI * t ** 0.72) * 0.5 * (1 - t * 0.35) + 0.001, t * 1.25); });
    const material = shader(this.uniforms, "float k=clamp(p.y/1.25,0.,1.);p.x+=sin(uTime*5.)*.12*k*k;",
      `float f=max(0.,dot(vN,vV));c=mix(uCore,uMid,smoothstep(.2,.85,vP.y+(1.-f)*.35));c=mix(c,uTip,smoothstep(.7,1.2,vP.y));
       if(vP.z>0.){vec2 e=vec2(abs(vP.x)-.17,vP.y-.46);float eye=smoothstep(1.,.85,length(e/vec2(.075,.11)));c=mix(c,vec3(.12,.05,.03),eye);c=mix(c,vec3(1.),smoothstep(1.,.6,length((e-vec2(-.015,.04))/vec2(.03,.04))));
       float m=smoothstep(.014,.004,abs(vP.y-.3-vP.x*vP.x*3.))*step(abs(vP.x),.09);c=mix(c,vec3(.3,.08,.04),m);}a=1.;`);
    this.build(new LatheGeometry(profile, 28), material);
    this.copies.push(this.mesh);
    for (let i = 1; i < count; i += 1) {
      const copy = new Mesh(this.mesh.geometry, material);
      copy.renderOrder = 6;
      copy.frustumCulled = false;
      this.root.add(copy);
      this.copies.push(copy);
    }
  }
  pose(place: (i: number, mesh: Mesh) => void) {
    this.copies.forEach((mesh, i) => place(i, mesh));
  }
}

/** Fuegos sueltos que orbitan: comparten forma con la bola de fuego. */
export class Wisps extends Effect {
  private readonly copies: Mesh[] = [];
  constructor(count: number) {
    super();
    const material = shader(this.uniforms, "p.x+=sin(uTime*7.+p.y*6.)*.12*max(0.,p.y);p.y*=1.+.5*max(0.,p.y);",
      `float f=max(0.,dot(vN,vV));float n=fbm(vP*3.-vec3(0.,uTime*2.4,0.));c=mix(uTip,uMid,smoothstep(.15,.5,f+n*.2));c=mix(c,uCore,smoothstep(.45,.75,f));c=mix(c,vec3(1.,.98,.85),smoothstep(.8,1.,f));a=smoothstep(.04,.35,f+(n-.5)*.4);`);
    this.build(new SphereGeometry(1, 20, 16), material);
    this.copies.push(this.mesh);
    for (let i = 1; i < count; i += 1) {
      const copy = new Mesh(this.mesh.geometry, material);
      copy.renderOrder = 6;
      copy.frustumCulled = false;
      this.root.add(copy);
      this.copies.push(copy);
    }
  }
  pose(place: (i: number, mesh: Mesh) => void) {
    this.copies.forEach((mesh, i) => place(i, mesh));
  }
}
