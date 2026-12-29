import {
  BufferAttribute, BufferGeometry, CanvasTexture, Group, IcosahedronGeometry, InstancedMesh, LineBasicMaterial, LineSegments, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, Object3D, PlaneGeometry, SRGBColorSpace, Vector3,
} from "three";

import type { Vec } from "./sdf";

export const paintedTexture = (size: number, paint: (ctx: CanvasRenderingContext2D, size: number) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) paint(ctx, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/** Abanico de rayos que gira detrás de la recompensa. */
export class Rays {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly texture: CanvasTexture;
  constructor(size: number, beams = 14) {
    this.texture = paintedTexture(512, (ctx, s) => {
      ctx.translate(s / 2, s / 2);
      for (let i = 0; i < beams; i += 1) {
        const a = (i / beams) * Math.PI * 2, w = (Math.PI / beams) * (i % 2 ? 0.42 : 0.66);
        const g = ctx.createRadialGradient(0, 0, 10, 0, 0, s / 2);
        g.addColorStop(0, "rgba(255,255,255,.95)");
        g.addColorStop(0.45, "rgba(255,255,255,.32)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, s / 2, a - w, a + w);
        ctx.fill();
      }
    });
    this.mesh = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: this.texture, transparent: true, opacity: 0, depthWrite: false }));
    this.mesh.renderOrder = -8;
  }
  dispose() {
    this.texture.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const SHARDS = 46;

/** Bloque de hielo tallado. Se agrieta con cada golpe y al tercero estalla. */
export class IceBlock {
  readonly root = new Group();
  private readonly block: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  private readonly cracks: LineSegments<BufferGeometry, LineBasicMaterial>;
  private readonly shards: InstancedMesh<IcosahedronGeometry, MeshPhysicalMaterial>;
  private readonly pieces = Array.from({ length: SHARDS }, () => ({ p: new Vector3(), v: new Vector3(), r: new Vector3(), w: new Vector3(), s: 0 }));
  private readonly dummy = new Object3D();
  private flying = 0;
  private shake = 0;
  hits = 0;

  constructor() {
    const geometry = new IcosahedronGeometry(1, 1);
    const position = geometry.getAttribute("position") as BufferAttribute;
    // Mismo desplazamiento para vértices coincidentes: facetas irregulares sin huecos.
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      const k = 1 + Math.sin(x * 7.1 + y * 3.7 + z * 5.3) * 0.07;
      const px = Math.sign(x) * Math.pow(Math.abs(x), 0.82) * k, pz = Math.sign(z) * Math.pow(Math.abs(z), 0.82) * k;
      position.setXYZ(i, px, Math.sign(y) * Math.pow(Math.abs(y), 0.86) * k, pz);
    }
    geometry.computeVertexNormals();
    this.block = new Mesh(geometry, new MeshPhysicalMaterial({ color: "#d3eefc", roughness: 0.08, metalness: 0, transparent: true, opacity: 0.4, clearcoat: 1, clearcoatRoughness: 0.05, emissive: "#5cb4ea", emissiveIntensity: 0.28, flatShading: true, depthWrite: false, envMapIntensity: 0.9 }));
    this.block.renderOrder = 3;
    const lines: number[] = [];
    for (let branch = 0; branch < 15; branch += 1) {
      const p = new Vector3(Math.sin(branch * 2.4), Math.cos(branch * 1.7) * 0.8, 1.1 + Math.sin(branch) * 0.4).normalize();
      for (let step = 0; step < 5; step += 1) {
        const q = p.clone().add(new Vector3(Math.sin(branch * 9 + step * 5), Math.cos(branch * 5 + step * 3), Math.sin(branch + step * 7)).multiplyScalar(0.23)).normalize();
        lines.push(p.x, p.y, p.z, q.x, q.y, q.z);
        p.copy(q);
      }
    }
    const crackGeometry = new BufferGeometry();
    crackGeometry.setAttribute("position", new BufferAttribute(new Float32Array(lines), 3));
    crackGeometry.setDrawRange(0, 0);
    this.cracks = new LineSegments(crackGeometry, new LineBasicMaterial({ color: "#3f93cc", transparent: true, opacity: 0.95 }));
    this.cracks.scale.setScalar(1.03);
    this.cracks.renderOrder = 4;
    this.shards = new InstancedMesh(new IcosahedronGeometry(0.095, 0), new MeshPhysicalMaterial({ color: "#8fd8ff", roughness: 0.05, transparent: true, opacity: 0.78, envMapIntensity: 0.7, clearcoat: 1, flatShading: true, emissive: "#1f8fe6", emissiveIntensity: 0.55 }), SHARDS);
    this.shards.frustumCulled = false;
    this.shards.visible = false;
    this.root.add(this.block, this.cracks, this.shards);
  }

  /** Ajusta el bloque al tamaño de la mascota. */
  fit(height: number, half: number) {
    for (const part of [this.block, this.cracks]) {
      part.scale.set(half * 1.14, height * 0.56, half * 1.02);
      part.position.y = height * 0.53;
    }
    this.cracks.scale.multiplyScalar(1.025);
  }

  reset() {
    this.hits = 0;
    this.flying = 0;
    this.block.visible = this.cracks.visible = true;
    this.shards.visible = false;
    this.cracks.geometry.setDrawRange(0, 0);
  }

  hide() {
    this.block.visible = this.cracks.visible = this.shards.visible = false;
    this.flying = 0;
  }

  hit() {
    this.hits += 1;
    this.shake = 1;
    this.cracks.geometry.setDrawRange(0, Math.min(3, this.hits) * 50);
  }

  shatter() {
    const { scale, position } = this.block;
    this.block.visible = this.cracks.visible = false;
    this.shards.visible = true;
    this.flying = 2.4;
    this.pieces.forEach((piece, i) => {
      const a = i * 2.399, y = 1 - (2 * (i + 0.5)) / SHARDS, r = Math.sqrt(1 - y * y);
      const d: Vec = [Math.cos(a) * r, y, Math.sin(a) * r];
      piece.p.set(d[0] * scale.x, d[1] * scale.y + position.y, d[2] * scale.z);
      piece.v.set(d[0] * (1.6 + Math.random() * 1.8), d[1] * 1.6 + 1.6 + Math.random() * 1.4, d[2] * (1.4 + Math.random() * 1.6));
      piece.w.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
      piece.r.set(Math.random() * 6, Math.random() * 6, 0);
      piece.s = 0.6 + Math.random() * 1.3;
    });
  }

  update(dt: number, time: number) {
    this.shake = Math.max(0, this.shake - dt * 3.2);
    this.root.rotation.z = Math.sin(time * 70) * 0.03 * this.shake;
    this.root.position.x = Math.sin(time * 90) * 0.025 * this.shake;
    this.block.material.emissiveIntensity = 0.28 + Math.sin(time * 1.4) * 0.06 + this.shake * 0.7;
    if (this.flying <= 0) return;
    this.flying -= dt;
    if (this.flying <= 0) this.hide();
    this.pieces.forEach((piece, i) => {
      piece.v.y -= 7.5 * dt;
      piece.p.addScaledVector(piece.v, dt);
      if (piece.p.y < 0.05 && Math.hypot(piece.p.x, piece.p.z) < 1.2 && piece.v.y < 0) {
        piece.p.y = 0.05;
        piece.v.set(piece.v.x * 0.6, -piece.v.y * 0.32, piece.v.z * 0.6);
        piece.w.multiplyScalar(0.6);
      }
      piece.r.addScaledVector(piece.w, dt);
      this.dummy.position.copy(piece.p);
      this.dummy.rotation.set(piece.r.x, piece.r.y, piece.r.z);
      this.dummy.scale.setScalar(piece.s * Math.min(1, Math.max(0, this.flying * 1.4)));
      this.dummy.updateMatrix();
      this.shards.setMatrixAt(i, this.dummy.matrix);
    });
    this.shards.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const part of [this.block, this.cracks, this.shards]) {
      part.geometry.dispose();
      part.material.dispose();
    }
    this.shards.dispose();
  }
}
