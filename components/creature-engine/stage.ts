import {
  AmbientLight, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, NoToneMapping, PCFShadowMap, PlaneGeometry, PMREMGenerator,
  PointLight, SRGBColorSpace, Scene, SphereGeometry, WebGLRenderer, type WebGLRenderTarget, BackSide,
} from "three";

/** Estudio neutro propio: genera los reflejos sin descargar ningún HDR. */
function studioEnvironment(renderer: WebGLRenderer): WebGLRenderTarget {
  const scene = new Scene();
  const shell = new Mesh(new SphereGeometry(10, 16, 12), new MeshBasicMaterial({ color: "#b9b4ae", side: BackSide }));
  scene.add(shell);
  const softbox = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const panel = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  };
  softbox("#ffffff", 5, 5, 3, -4, 6, 5);
  softbox("#fff3e0", 3, 2, 6, 7, 2, 3);
  softbox("#ffd2a0", 2.4, 7, 2.5, 0, 1.5, -8);
  softbox("#ffffff", 3, 1.2, 5, -7, 1, 1);
  softbox("#8f8a86", 1, 12, 12, 0, -7, 0);
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.03);
  generator.dispose();
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    (node.material as MeshBasicMaterial).dispose();
  });
  return target;
}

/** Iluminaciones del estudio de fotos. La primera es la de la página. */
export const LIGHTS = {
  estudio: { name: "Estudio", key: "#ffffff", power: 1.45, sky: "#ffffff", fill: 0.85, rim: "#ffe3c4", edge: 0.8, reflections: 0.42 },
  atardecer: { name: "Atardecer", key: "#ffd9a0", power: 1.7, sky: "#ffc9a0", fill: 0.6, rim: "#ff7a3a", edge: 1.8, reflections: 0.36 },
  noche: { name: "Noche", key: "#a9c4ff", power: 0.85, sky: "#6f86c9", fill: 0.45, rim: "#6aa0ff", edge: 2.2, reflections: 0.22 },
} as const;
export type LightId = keyof typeof LIGHTS;

export interface Stage {
  setLight: (id: LightId) => void;
  renderer: WebGLRenderer;
  scene: Scene;
  key: DirectionalLight;
  /** Luz cálida que sale de la propia criatura. */
  fire: PointLight;
  /** Tras recuperar un contexto WebGL perdido hay que regenerar los reflejos. */
  rebuildEnvironment: () => void;
  dispose: () => void;
}

export function createStage(canvas: HTMLCanvasElement, options: { shadows: boolean; keep?: boolean }): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: options.keep });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = options.shadows;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  let target = studioEnvironment(renderer);
  scene.environment = target.texture;
  scene.environmentIntensity = 0.42;
  const ambient = new AmbientLight("#ffffff", 0.22), sky = new HemisphereLight("#ffffff", "#cbbdb2", 0.85);
  scene.add(ambient, sky);
  const key = new DirectionalLight("#ffffff", 1.45);
  key.position.set(-2.2, 4.6, 4);
  key.castShadow = options.shadows;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 2.6, bottom: -1.2, near: 1, far: 11 });
  const rim = new DirectionalLight("#ffe3c4", 0.8);
  rim.position.set(2.6, 2.4, -3.4);
  const fire = new PointLight("#ff9a3c", 0.35, 5, 1.8);
  fire.position.set(0, 1.4, 0.9);
  scene.add(key, key.target, rim, fire);
  return {
    renderer, scene, key, fire,
    setLight: (id) => {
      const light = LIGHTS[id];
      key.color.set(light.key);
      key.intensity = light.power;
      sky.color.set(light.sky);
      sky.intensity = light.fill;
      rim.color.set(light.rim);
      rim.intensity = light.edge;
      scene.environmentIntensity = light.reflections;
    },
    rebuildEnvironment: () => {
      target = studioEnvironment(renderer);
      scene.environment = target.texture;
    },
    dispose: () => {
      target.dispose();
      key.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
