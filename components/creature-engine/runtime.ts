import type { PerspectiveCamera, WebGLRenderer } from "three";

import type { Stage } from "./stage";

/** Bucle de dibujo compartido: se detiene fuera de pantalla y baja la calidad si el equipo no llega. */
export abstract class Runtime {
  protected readonly renderer: WebGLRenderer;
  protected width = 1;
  protected height = 1;
  /** 0 = máxima, 2 = mínima. */
  protected quality: 0 | 1 | 2;
  protected reduced = false;
  protected clock = 0;
  private frame = 0;
  private last = 0;
  private slow = 0;
  private visible = true;
  private lost = false;
  private disposed = false;

  constructor(protected readonly stage: Stage, protected readonly camera: PerspectiveCamera, private readonly surface: HTMLCanvasElement) {
    this.renderer = stage.renderer;
    const cores = navigator.hardwareConcurrency || 4;
    this.quality = cores <= 4 && matchMedia("(pointer: coarse)").matches ? 1 : 0;
    this.applyQuality();
    document.addEventListener("visibilitychange", this.sync);
    surface.addEventListener("webglcontextlost", this.onLost);
    surface.addEventListener("webglcontextrestored", this.onRestored);
  }

  protected abstract step(dt: number): void;
  protected onResize() {}
  protected onQuality() {}

  start() {
    this.sync();
  }

  resize(width: number, height: number) {
    if (width < 2 || height < 2) return;
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, [2, 1.5, 1][this.quality]));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.onResize();
  }

  setVisible(visible: boolean) {
    this.visible = visible;
    this.sync();
  }

  setReducedMotion(reduced: boolean) {
    this.reduced = reduced;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    document.removeEventListener("visibilitychange", this.sync);
    this.surface.removeEventListener("webglcontextlost", this.onLost);
    this.surface.removeEventListener("webglcontextrestored", this.onRestored);
  }

  private readonly onLost = (event: Event) => {
    // Sin esto el navegador no intenta devolver el contexto.
    event.preventDefault();
    this.lost = true;
    this.sync();
  };
  private readonly onRestored = () => {
    this.lost = false;
    this.stage.rebuildEnvironment();
    this.sync();
  };

  private readonly sync = () => {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (this.disposed || this.lost || !this.visible || document.hidden) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  };

  private applyQuality() {
    this.renderer.shadowMap.enabled = this.quality < 2;
    this.stage.key.castShadow = this.quality < 2;
    this.onQuality();
  }

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    // El primer cuadro puede traer una marca anterior a la de arranque.
    const raw = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    const dt = Math.min(raw, 0.05);
    this.clock += dt * (this.reduced ? 0.3 : 1);
    // Medio segundo largo por debajo de 34 FPS: baja un escalón y no vuelve a subir.
    this.slow = raw > 0.029 && raw < 0.4 ? this.slow + raw : Math.max(0, this.slow - raw * 2);
    if (this.slow > 1.6 && this.quality < 2) {
      this.slow = 0;
      this.quality = (this.quality + 1) as 1 | 2;
      this.applyQuality();
      this.resize(this.width, this.height);
    }
    this.step(dt);
    this.renderer.render(this.stage.scene, this.camera);
  };
}
