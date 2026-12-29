import * as THREE from "three";

/** The projector's light: ring on the surface, beam, gathering sparks and the light she casts on the room. */
export class EmitterFx {
  readonly group = new THREE.Group();
  readonly light: THREE.PointLight;
  readonly fill: THREE.PointLight;
  private readonly ring: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly beam: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  private readonly sparks: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly u = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color("#3fd0ee") },
    uOn: { value: 0 },
    /** 0: idle motes, 1: light being gathered to build the body */
    uGather: { value: 0 },
    uPx: { value: 1 },
  };

  constructor(particles: number) {
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
    this.ring = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        ...add,
        uniforms: this.u,
        vertexShader: "varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: /* glsl */ `varying vec2 vP; uniform float uTime, uOn, uGather; uniform vec3 uColor;
          float ln(float d, float w){ float a = fwidth(d); return 1.0 - smoothstep(w, w + a * 1.5, abs(d)); }
          void main(){ float r = length(vP), a = atan(vP.y, vP.x);
            float g = exp(-r * r * 3.6) * 0.30;
            g += ln(r - 0.46, 0.004) * 0.9;
            g += ln(r - 0.40, 0.012) * step(0.35, fract(a * 9.549 + uTime * 0.12)) * 0.55;
            g += ln(r - 0.53, 0.002) * step(0.6, fract(a * 1.273 - uTime * 0.05)) * 0.8;
            float wave = fract(uTime * 0.55); g += ln(r - (1.1 - wave * 1.0) , 0.006) * uGather * wave;
            gl_FragColor = vec4(uColor * g * uOn * (1.0 + uGather * 1.4), 1.0); }`,
      }),
    );
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.60, 0.40, 2.0, 40, 1, true).translate(0, 1.0, 0),
      new THREE.ShaderMaterial({
        ...add,
        side: THREE.DoubleSide,
        uniforms: this.u,
        vertexShader: "varying float vH; varying vec3 vN, vV; void main(){ vH = position.y / 2.0; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
        fragmentShader: /* glsl */ `varying float vH; varying vec3 vN, vV; uniform float uTime, uOn, uGather; uniform vec3 uColor;
          void main(){ float f = pow(abs(dot(vN, vV)), 1.6); float s = 0.75 + 0.25 * sin(vH * 90.0 - uTime * 5.0);
            gl_FragColor = vec4(uColor * f * s * pow(1.0 - vH, 1.7) * (0.10 + uGather * 0.42) * uOn, 1.0); }`,
      }),
    );
    const pos = new Float32Array(particles * 3);
    let s = 5;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < pos.length; i += 1) pos[i] = r();
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.sparks = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        ...add,
        uniforms: this.u,
        vertexShader: /* glsl */ `uniform float uTime, uGather, uPx, uOn; varying float vA;
          void main(){ float seed = position.x; float t = fract(position.y + uTime * mix(0.05, 0.34, uGather) * (0.6 + seed));
            float a = position.z * 6.2832 + uTime * mix(0.15, 1.6, uGather) * (seed - 0.3) + t * uGather * 5.0;
            float rad = mix(0.34 + seed * 0.36, mix(2.6, 0.12 + seed * 0.18, smoothstep(0.0, 0.85, t)), uGather);
            float y = mix(t * 1.95, mix(0.05 + seed * 1.8, 0.2 + position.z * 1.5, t), uGather);
            vA = sin(t * 3.1416) * uOn * mix(0.35, 1.0, uGather);
            vec4 mv = modelViewMatrix * vec4(cos(a) * rad, y, sin(a) * rad, 1.0); gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(uPx * (5.0 + seed * 9.0) / -mv.z, 1.0, 9.0); }`,
        fragmentShader: "varying float vA; uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor * 1.5 * vA, 1.0); }",
      }),
    );
    for (const o of [this.ring, this.beam, this.sparks]) {
      o.frustumCulled = false;
      o.renderOrder = 4;
      this.group.add(o);
    }
    this.ring.position.y = 0.012;
    this.light = new THREE.PointLight("#48cce9", 0, 7.5, 1.7);
    this.light.position.set(0, 1.15, 0.55);
    this.fill = new THREE.PointLight("#48cce9", 0, 3.2, 1.6);
    this.fill.position.set(0, 0.25, 0);
    this.group.add(this.light, this.fill);
  }

  place(x: number, y: number, z: number, yaw: number) {
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
  }
  update(time: number, color: THREE.Color, on: number, gather: number, room: number, px: number) {
    this.u.uTime.value = time;
    this.u.uColor.value.copy(color);
    this.u.uOn.value = on;
    this.u.uGather.value = gather;
    this.u.uPx.value = px;
    this.light.color.copy(color);
    this.fill.color.copy(color);
    this.light.intensity = on * room * 7.5 * (1 + gather * 0.8);
    this.fill.intensity = on * room * 3.2 * (1 + gather);
  }
  dispose() {
    for (const o of [this.ring, this.beam, this.sparks]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    this.group.removeFromParent();
  }
}
