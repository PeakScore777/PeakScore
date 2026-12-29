"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export type NemesisEmotion = "neutral" | "angry" | "sad" | "remorseful";

type NemesisHologramProps = {
  position?: [number, number, number];
  rotationY?: number;
  emotion?: NemesisEmotion;
  speaking?: boolean;
};

const TORSO_PROFILE = [
  new THREE.Vector2(0.14, 0.0),
  new THREE.Vector2(0.23, 0.08),
  new THREE.Vector2(0.27, 0.24),
  new THREE.Vector2(0.31, 0.43),
  new THREE.Vector2(0.39, 0.68),
  new THREE.Vector2(0.43, 0.86),
  new THREE.Vector2(0.38, 1.02),
  new THREE.Vector2(0.25, 1.12),
  new THREE.Vector2(0.16, 1.16),
];

const PELVIS_PROFILE = [
  new THREE.Vector2(0.12, 0),
  new THREE.Vector2(0.22, 0.05),
  new THREE.Vector2(0.29, 0.17),
  new THREE.Vector2(0.31, 0.28),
  new THREE.Vector2(0.25, 0.38),
];

const VERTEX_SHADER = [
  "varying vec3 vNormal;",
  "varying vec3 vViewDirection;",
  "varying vec3 vWorldPosition;",
  "varying vec2 vUv;",
  "void main() {",
  "  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);",
  "  vec4 worldPosition = modelMatrix * vec4(position, 1.0);",
  "  vNormal = normalize(normalMatrix * normal);",
  "  vViewDirection = normalize(-mvPosition.xyz);",
  "  vWorldPosition = worldPosition.xyz;",
  "  vUv = uv;",
  "  gl_Position = projectionMatrix * mvPosition;",
  "}",
].join("\n");

const FRAGMENT_SHADER = [
  "uniform float uTime;",
  "uniform vec3 uColor;",
  "uniform float uIntensity;",
  "varying vec3 vNormal;",
  "varying vec3 vViewDirection;",
  "varying vec3 vWorldPosition;",
  "varying vec2 vUv;",
  "void main() {",
  "  vec3 normal = normalize(vNormal);",
  "  vec3 viewDirection = normalize(vViewDirection);",
  "  float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 2.0);",
  "  float scanWave = 0.5 + 0.5 * sin(vWorldPosition.y * 92.0 - uTime * 4.4);",
  "  float scanLine = smoothstep(0.965, 1.0, scanWave);",
  "  float signal = 0.96 + 0.04 * sin(uTime * 2.1 + vWorldPosition.y * 7.0);",
  "  float edge = 0.32 + fresnel * 1.35;",
  "  vec3 color = uColor * edge * signal + uColor * scanLine * 0.24;",
  "  float alpha = 0.19 + fresnel * 0.35 + scanLine * 0.055;",
  "  gl_FragColor = vec4(color * uIntensity, alpha);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

function HologramEmitter() {
  const outerRing = useRef<THREE.Mesh>(null);
  const innerRing = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    if (outerRing.current) {
      outerRing.current.rotation.z = time * 0.08;
      const pulse = 1 + Math.sin(time * 1.4) * 0.018;
      outerRing.current.scale.setScalar(pulse);
    }
    if (innerRing.current) innerRing.current.rotation.z = -time * 0.13;
  });

  return (
    <group>
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.36, 0.64, 64]} />
        <meshBasicMaterial color="#42c9ec" transparent opacity={0.32} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={outerRing} position={[0, 0.052, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.58, 0.012, 8, 96]} />
        <meshBasicMaterial color="#55d7f4" transparent opacity={0.9} toneMapped={false} />
      </mesh>
      <mesh ref={innerRing} position={[0, 0.055, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.39, 0.006, 6, 72]} />
        <meshBasicMaterial color="#d3a66e" transparent opacity={0.72} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 0.55, 0]} color="#35c7ee" intensity={0.85} distance={3.6} decay={2} />
    </group>
  );
}

function HologramParticles({ material }: { material: THREE.PointsMaterial }) {
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(176 * 3);
    for (let i = 0; i < 176; i += 1) {
      const band = i % 22;
      const row = Math.floor(i / 22);
      const angle = band * 0.285 + row * 0.19;
      const radius = 0.31 + (row % 4) * 0.09;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 0.2 + row * 0.135;
      positions[i * 3 + 2] = Math.sin(angle) * radius * 0.56;
    }
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return result;
  }, []);

  useFrame((_, delta) => {
    if (points.current) points.current.rotation.y += delta * 0.018;
  });

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points ref={points} geometry={geometry}>
      <primitive object={material} attach="material" />
    </points>
  );
}

export default function NemesisHologram({
  position = [-3.8, 0, -2.9],
  rotationY = 0.76,
  emotion = "neutral",
  speaking = false,
}: NemesisHologramProps) {
  const model = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const mouth = useRef<THREE.Group>(null);

  const hologramMaterial = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color("#45cbed") },
      uIntensity: { value: 1.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  }), []);

  const particleMaterial = useMemo(() => new THREE.PointsMaterial({
    color: "#7de7ff",
    size: 0.026,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  }), []);

  const mouthCurve = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.078, 2.385, 0.205),
    new THREE.Vector3(-0.035, 2.374, 0.224),
    new THREE.Vector3(0.035, 2.374, 0.224),
    new THREE.Vector3(0.078, 2.385, 0.205),
  ]), []);

  const emotionColor = useMemo(() => {
    if (emotion === "angry") return new THREE.Color("#ff493f");
    if (emotion === "sad") return new THREE.Color("#549bc4");
    if (emotion === "remorseful") return new THREE.Color("#86aebb");
    return new THREE.Color("#45cbed");
  }, [emotion]);

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime;

    hologramMaterial.uniforms.uTime.value = time;
    const currentColor = hologramMaterial.uniforms.uColor.value as THREE.Color;
    currentColor.lerp(emotionColor, 1 - Math.exp(-delta * 1.8));
    hologramMaterial.uniforms.uIntensity.value = emotion === "angry" ? 1.28 : emotion === "sad" ? 0.72 : 1.0;

    if (model.current) {
      model.current.position.y = Math.sin(time * 1.15) * 0.018;
    }
    if (torso.current) {
      const breath = Math.sin(time * 1.25) * 0.009;
      torso.current.scale.y = 1 + breath;
    }
    if (head.current) {
      head.current.rotation.y = Math.sin(time * 0.38) * 0.065;
      head.current.rotation.x = Math.sin(time * 0.57) * 0.018 + (emotion === "sad" ? 0.075 : 0);
      head.current.rotation.z = Math.sin(time * 0.29) * 0.012;
    }
    if (leftArm.current) {
      leftArm.current.rotation.z = 0.075 + Math.sin(time * 0.7) * 0.018;
      leftArm.current.rotation.x = Math.sin(time * 0.48) * 0.018;
    }
    if (rightArm.current) {
      rightArm.current.rotation.z = -0.075 - Math.sin(time * 0.66 + 0.8) * 0.018;
      rightArm.current.rotation.x = -Math.sin(time * 0.45) * 0.016;
    }
    if (mouth.current) {
      const opening = speaking ? 1 + Math.abs(Math.sin(time * 11.5)) * 0.85 : 1;
      mouth.current.scale.y = opening;
    }
  });

  useEffect(() => () => {
    hologramMaterial.dispose();
    particleMaterial.dispose();
  }, [hologramMaterial, particleMaterial]);

  const eyeColor = emotion === "angry" ? "#ff6a50" : "#ffc16b";
  const facialAccent = emotion === "angry" ? "#ff6a50" : "#8eeaff";

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <HologramEmitter />
      <group ref={model} position={[0, 0.07, 0]}>
        <HologramParticles material={particleMaterial} />

        {/* Legs: smooth capsules with distinct knee and ankle transitions. */}
        {[-0.19, 0.19].map((x) => (
          <group key={x} position={[x, 0.99, 0]}>
            <mesh position={[0, -0.28, 0]} material={hologramMaterial}>
              <capsuleGeometry args={[0.112, 0.45, 8, 20]} />
            </mesh>
            <mesh position={[0, -0.49, 0]}>
              <sphereGeometry args={[0.105, 20, 16]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
            <mesh position={[0, -0.72, 0]}>
              <capsuleGeometry args={[0.078, 0.39, 8, 18]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
            <mesh position={[0, -0.91, 0.105]} scale={[0.105, 0.065, 0.2]}>
              <sphereGeometry args={[1, 24, 16]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
            <mesh position={[0, -0.99, 0.25]} scale={[0.04, 0.018, 0.025]}>
              <sphereGeometry args={[1, 16, 12]} />
              <meshBasicMaterial color="#7de7ff" transparent opacity={0.75} toneMapped={false} />
            </mesh>
          </group>
        ))}

        {/* Pelvis and torso are lathed anatomical volumes rather than stacked boxes. */}
        <group ref={torso}>
          <mesh position={[0, 0.77, 0]} material={hologramMaterial}>
            <latheGeometry args={[PELVIS_PROFILE, 40]} />
          </mesh>
          <mesh position={[0, 1.02, 0]} material={hologramMaterial}>
            <latheGeometry args={[TORSO_PROFILE, 48]} />
          </mesh>
          <mesh position={[0, 1.73, 0.015]} scale={[0.405, 0.285, 0.235]}>
            <sphereGeometry args={[1, 32, 24]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>
          <mesh position={[0, 1.42, 0.015]} scale={[0.285, 0.27, 0.19]}>
            <sphereGeometry args={[1, 28, 20]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>
        </group>

        {/* Neck, collar and shoulder structure. */}
        <mesh position={[0, 2.18, 0]}>
          <cylinderGeometry args={[0.105, 0.12, 0.26, 24, 1]} />
          <primitive object={hologramMaterial} attach="material" />
        </mesh>
        <mesh position={[0, 2.29, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.14, 0.018, 8, 32]} />
          <meshBasicMaterial color="#6bdcf7" transparent opacity={0.85} toneMapped={false} />
        </mesh>

        {/* Arms are separate articulated groups to support future gesture clips. */}
        <group ref={leftArm} position={[-0.42, 1.94, 0]}>
          <mesh scale={[1.12, 1, 1]}>
            <sphereGeometry args={[0.155, 24, 18]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>
          <mesh position={[-0.025, -0.27, 0]}>
            <capsuleGeometry args={[0.105, 0.42, 8, 18]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>
          <group position={[-0.045, -0.52, 0]}>
            <mesh>
              <sphereGeometry args={[0.092, 20, 16]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
            <mesh position={[-0.012, -0.235, 0]}>
              <capsuleGeometry args={[0.082, 0.36, 8, 18]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
            <mesh position={[-0.012, -0.48, 0.025]} scale={[0.085, 0.12, 0.055]}>
              <sphereGeometry args={[1, 20, 16]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
            {[-0.052, -0.017, 0.018, 0.051].map((finger, index) => (
              <mesh key={index} position={[finger, -0.615, 0.055]} rotation={[0.08, 0, (index - 1.5) * 0.035]}>
                <capsuleGeometry args={[0.014, 0.095, 5, 10]} />
                <primitive object={hologramMaterial} attach="material" />
              </mesh>
            ))}
            <mesh position={[0.09, -0.52, 0.055]} rotation={[0, 0, -0.65]}>
              <capsuleGeometry args={[0.018, 0.095, 5, 10]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
          </group>
        </group>

        <group ref={rightArm} position={[0.42, 1.94, 0]}>
          <mesh scale={[1.12, 1, 1]}>
            <sphereGeometry args={[0.155, 24, 18]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>
          <mesh position={[0.025, -0.27, 0]}>
            <capsuleGeometry args={[0.105, 0.42, 8, 18]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>
          <group position={[0.045, -0.52, 0]}>
            <mesh>
              <sphereGeometry args={[0.092, 20, 16]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
            <mesh position={[0.012, -0.235, 0]}>
              <capsuleGeometry args={[0.082, 0.36, 8, 18]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
            <mesh position={[0.012, -0.48, 0.025]} scale={[0.085, 0.12, 0.055]}>
              <sphereGeometry args={[1, 20, 16]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
            {[-0.051, -0.018, 0.018, 0.052].map((finger, index) => (
              <mesh key={index} position={[finger, -0.615, 0.055]} rotation={[0.08, 0, (index - 1.5) * -0.035]}>
                <capsuleGeometry args={[0.014, 0.095, 5, 10]} />
                <primitive object={hologramMaterial} attach="material" />
              </mesh>
            ))}
            <mesh position={[-0.09, -0.52, 0.055]} rotation={[0, 0, 0.65]}>
              <capsuleGeometry args={[0.018, 0.095, 5, 10]} />
              <primitive object={hologramMaterial} attach="material" />
            </mesh>
          </group>
        </group>

        {/* Face: smooth cranial volume, jaw, cheek structure and readable amber eyes. */}
        <group ref={head}>
          <mesh position={[0, 2.55, 0]} scale={[0.252, 0.34, 0.218]}>
            <sphereGeometry args={[1, 40, 32]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>
          <mesh position={[0, 2.34, 0.065]} scale={[0.205, 0.145, 0.17]}>
            <sphereGeometry args={[1, 32, 24]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>

          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position={[side * 0.242, 2.53, 0]} scale={[0.052, 0.105, 0.07]}>
                <sphereGeometry args={[1, 20, 16]} />
                <primitive object={hologramMaterial} attach="material" />
              </mesh>
              <mesh position={[side * 0.095, 2.595, 0.185]} scale={[0.066, 0.039, 0.026]}>
                <sphereGeometry args={[1, 24, 16]} />
                <meshBasicMaterial color="#09212c" transparent opacity={0.9} />
              </mesh>
              <mesh position={[side * 0.095, 2.595, 0.207]} scale={[0.043, 0.026, 0.018]}>
                <sphereGeometry args={[1, 24, 16]} />
                <meshBasicMaterial color={eyeColor} toneMapped={false} />
              </mesh>
              <mesh position={[side * 0.095, 2.595, 0.221]} scale={[0.012, 0.021, 0.008]}>
                <sphereGeometry args={[1, 16, 12]} />
                <meshBasicMaterial color="#111923" toneMapped={false} />
              </mesh>
              <mesh position={[side * 0.095, 2.67, 0.169]} rotation={[0, 0, side * -0.11]} scale={[0.075, 0.022, 0.025]}>
                <capsuleGeometry args={[0.018, 0.08, 5, 12]} />
                <meshBasicMaterial color={facialAccent} transparent opacity={0.88} toneMapped={false} />
              </mesh>
            </group>
          ))}

          <mesh position={[0, 2.50, 0.208]} scale={[0.035, 0.09, 0.045]}>
            <sphereGeometry args={[1, 20, 16]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>
          <mesh position={[0, 2.445, 0.229]} scale={[0.048, 0.026, 0.036]}>
            <sphereGeometry args={[1, 20, 16]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>
          <group ref={mouth}>
            <mesh>
              <tubeGeometry args={[mouthCurve, 20, 0.008, 8, false]} />
              <meshBasicMaterial color="#a8efff" transparent opacity={0.9} toneMapped={false} />
            </mesh>
          </group>
          <mesh position={[0, 2.78, -0.025]} scale={[0.17, 0.065, 0.17]}>
            <sphereGeometry args={[1, 28, 18]} />
            <primitive object={hologramMaterial} attach="material" />
          </mesh>
        </group>

        {/* Thin luminous traces make the projection read as a designed AI signal. */}
        <mesh position={[-0.27, 1.68, 0.225]} rotation={[0, 0, 0.15]}>
          <capsuleGeometry args={[0.008, 0.42, 4, 8]} />
          <meshBasicMaterial color="#68dff8" transparent opacity={0.72} toneMapped={false} />
        </mesh>
        <mesh position={[0.27, 1.68, 0.225]} rotation={[0, 0, -0.15]}>
          <capsuleGeometry args={[0.008, 0.42, 4, 8]} />
          <meshBasicMaterial color="#68dff8" transparent opacity={0.72} toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.32, 0.25]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.15, 0.006, 5, 32]} />
          <meshBasicMaterial color="#70e2fa" transparent opacity={0.8} toneMapped={false} />
        </mesh>
      </group>
      <pointLight position={[0, 1.8, 0.25]} color={emotion === "angry" ? "#ff453b" : "#43c9ed"} intensity={emotion === "angry" ? 1.5 : 0.82} distance={3.2} decay={2} />
    </group>
  );
}
