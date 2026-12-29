import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, type CanvasTexture } from "three";

import { paintedTexture } from "./scenery";

/** Sombra de contacto y un resplandor discreto. Sin pedestal: la criatura vive sobre la propia página. */
export class Ground {
  readonly root = new Group();
  private readonly shadow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly glow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly textures: CanvasTexture[];
  private dark = false;

  constructor(private readonly radius = 1) {
    const soft = paintedTexture(128, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, "rgba(255,255,255,.95)");
      g.addColorStop(0.35, "rgba(255,255,255,.6)");
      g.addColorStop(0.7, "rgba(255,255,255,.16)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
    this.textures = [soft];
    const plane = (color: string, order: number) => {
      const mesh = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ map: soft, color, transparent: true, depthWrite: false }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.002 * order;
      mesh.renderOrder = order - 4;
      this.root.add(mesh);
      return mesh;
    };
    this.glow = plane("#ff9a2a", 1);
    this.shadow = plane("#2a1408", 2);
    this.update(0, 0, 0, 0);
  }

  setTheme(dark: boolean) {
    this.dark = dark;
    this.shadow.material.color.set(dark ? "#000000" : "#2a1408");
  }
  tint(color: string) {
    this.glow.material.color.set(color);
  }

  /** `height`: cuánto se ha separado del suelo. Más alto, sombra más amplia y tenue. */
  update(x: number, height: number, energy: number, time: number) {
    const lift = Math.min(1, Math.max(0, height) / 1.3), r = this.radius;
    this.shadow.position.x = x;
    this.shadow.scale.set(r * (0.72 + lift * 0.3), r * (0.36 + lift * 0.14), 1);
    this.shadow.material.opacity = (this.dark ? 0.7 : 0.34) * (1 - lift * 0.68);
    this.glow.position.x = x * 0.6;
    this.glow.scale.set(r * (1.35 + energy * 0.3), r * (0.75 + energy * 0.2), 1);
    this.glow.material.opacity = (this.dark ? 0.09 : 0.17) + Math.sin(time * 2.1) * 0.02 + energy * (this.dark ? 0.1 : 0.22);
  }

  dispose() {
    this.textures.forEach((texture) => texture.dispose());
    for (const mesh of [this.shadow, this.glow]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
