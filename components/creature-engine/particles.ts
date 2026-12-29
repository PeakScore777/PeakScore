import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, MeshStandardMaterial, Object3D, PlaneGeometry, Points, ShaderMaterial } from "three";

import type { Vec } from "./sdf";

export interface Burst {
  at: Vec;
  count: number;
  colors: readonly string[];
  /** Velocidad inicial, apertura vertical y dispersión del origen. */
  speed: number;
  up?: number;
  spread?: number;
  gravity?: number;
  life?: number;
  size?: number;
  /** Se dirige hacia `at` en vez de alejarse. */
  gather?: boolean;
}

const MAX_GLOW = 320;
const MAX_PAPER = 130;

/** Reserva fija de partículas: nunca crea objetos nuevos mientras se anima. */
export class Particles {
  readonly root = new Group();
  enabled = true;
  /** 0–1: los equipos lentos emiten menos. */
  density = 1;
  private readonly p = new Float32Array(MAX_GLOW * 3);
  private readonly v = new Float32Array(MAX_GLOW * 3);
  private readonly c = new Float32Array(MAX_GLOW * 3);
  private readonly s = new Float32Array(MAX_GLOW * 2);
  private readonly life = new Float32Array(MAX_GLOW * 3);
  private cursor = 0;
  private readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly paper: InstancedMesh<PlaneGeometry, MeshStandardMaterial>;
  private readonly flakes = Array.from({ length: MAX_PAPER }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, r: 0, w: 0, life: 0 }));
  private paperCursor = 0;
  private readonly dummy = new Object3D();
  private readonly tint = new Color();

  constructor() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(this.p, 3).setUsage(DynamicDrawUsage));
    geometry.setAttribute("tint", new BufferAttribute(this.c, 3).setUsage(DynamicDrawUsage));
    geometry.setAttribute("shape", new BufferAttribute(this.s, 2).setUsage(DynamicDrawUsage));
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uScale: { value: 600 } },
      vertexShader: "attribute vec3 tint;attribute vec2 shape;varying vec4 vC;uniform float uScale;void main(){vC=vec4(tint,shape.y);vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=shape.x*uScale/-m.z;gl_Position=projectionMatrix*m;}",
      fragmentShader: "varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d);a=a*a*.38+smoothstep(.52,.36,d)*.85;a=min(a,1.);vec3 c=mix(vC.rgb,min(vC.rgb*1.15+.12,vec3(1.)),smoothstep(.3,.0,d));gl_FragColor=vec4(c,a*vC.a);if(gl_FragColor.a<.01)discard;\n#include <colorspace_fragment>\n}",
    });
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.paper = new InstancedMesh(new PlaneGeometry(0.05, 0.075), new MeshStandardMaterial({ side: 2, roughness: 0.5 }), MAX_PAPER);
    this.paper.frustumCulled = false;
    for (let i = 0; i < MAX_PAPER; i += 1) this.paper.setColorAt(i, this.tint.set("#fff"));
    this.root.add(this.points, this.paper);
    this.update(0);
  }

  setScale(height: number) {
    this.points.material.uniforms.uScale.value = height;
  }

  burst({ at, count, colors, speed, up = 0, spread = 0.1, gravity = 0, life = 1, size = 0.05, gather = false }: Burst) {
    if (!this.enabled) return;
    const total = Math.ceil(count * this.density);
    for (let n = 0; n < total; n += 1) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_GLOW;
      const theta = Math.random() * Math.PI * 2, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z);
      const dx = Math.cos(theta) * r, dy = z, dz = Math.sin(theta) * r, power = speed * (0.45 + Math.random() * 0.75);
      const seconds = life * (0.6 + Math.random() * 0.7);
      const from = gather ? speed * seconds : spread * Math.random();
      this.p.set([at[0] + dx * from, at[1] + dy * from, at[2] + dz * from], i * 3);
      this.v.set(gather ? [-dx * speed, -dy * speed, -dz * speed] : [dx * power, dy * power + up, dz * power], i * 3);
      this.tint.set(colors[n % colors.length]);
      this.c.set([this.tint.r, this.tint.g, this.tint.b], i * 3);
      this.s[i * 2] = size * (0.5 + Math.random());
      this.life.set([seconds, seconds, gravity], i * 3);
    }
  }

  confetti(at: Vec, count: number, colors: readonly string[], speed = 2.6) {
    if (!this.enabled) return;
    for (let n = 0; n < count * this.density; n += 1) {
      const i = this.paperCursor;
      this.paperCursor = (this.paperCursor + 1) % MAX_PAPER;
      const a = Math.random() * Math.PI * 2, power = speed * (0.3 + Math.random() * 0.7);
      Object.assign(this.flakes[i], { x: at[0], y: at[1], z: at[2], vx: Math.cos(a) * power * 0.55, vy: power * (0.8 + Math.random() * 0.6), vz: Math.sin(a) * power * 0.4, r: Math.random() * 6, w: (Math.random() - 0.5) * 14, life: 2.6 + Math.random() });
      this.paper.setColorAt(i, this.tint.set(colors[n % colors.length]));
    }
    if (this.paper.instanceColor) this.paper.instanceColor.needsUpdate = true;
  }

  update(dt: number) {
    for (let i = 0; i < MAX_GLOW; i += 1) {
      const left = (this.life[i * 3] = Math.max(0, this.life[i * 3] - dt));
      const share = this.life[i * 3 + 1] ? left / this.life[i * 3 + 1] : 0;
      this.s[i * 2 + 1] = share > 0 ? Math.min(1, share * 2.4) * Math.min(1, (1 - share) * 9 + 0.15) : 0;
      if (share === 0) continue;
      this.v[i * 3 + 1] -= this.life[i * 3 + 2] * dt;
      const drag = Math.exp(-dt * 0.9);
      for (let axis = 0; axis < 3; axis += 1) {
        this.v[i * 3 + axis] *= drag;
        this.p[i * 3 + axis] += this.v[i * 3 + axis] * dt;
      }
    }
    for (const name of ["position", "tint", "shape"]) this.points.geometry.getAttribute(name).needsUpdate = true;
    let any = false;
    this.flakes.forEach((f, i) => {
      if (f.life > 0) {
        any = true;
        f.life -= dt;
        f.vy = Math.max(f.vy - 4.4 * dt, -0.9);
        f.vx *= 1 - dt * 1.1;
        f.vz *= 1 - dt * 1.1;
        f.x += (f.vx + Math.sin(f.life * 5 + i) * 0.25) * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;
        f.r += f.w * dt;
      }
      this.dummy.position.set(f.x, f.y, f.z);
      this.dummy.rotation.set(f.r, f.r * 0.7, f.r * 0.4);
      this.dummy.scale.setScalar(f.life > 0 ? Math.min(1, f.life * 2) : 0);
      this.dummy.updateMatrix();
      this.paper.setMatrixAt(i, this.dummy.matrix);
    });
    this.paper.visible = any;
    this.paper.instanceMatrix.needsUpdate = true;
  }

  clear() {
    this.life.fill(0);
    this.flakes.forEach((flake) => { flake.life = 0; });
    this.update(0);
  }

  dispose() {
    this.points.geometry.dispose();
    this.points.material.dispose();
    this.paper.geometry.dispose();
    this.paper.material.dispose();
    this.paper.dispose();
  }
}
