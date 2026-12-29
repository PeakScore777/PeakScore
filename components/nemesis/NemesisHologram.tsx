"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

export type NemesisEmotion = "neutral" | "angry" | "sad" | "remorseful";

type NemesisHologramProps = {
  position?: [number, number, number];
  rotationY?: number;
  emotion?: NemesisEmotion;
  speaking?: boolean;
  walking?: boolean;
};

/**
 * CC0 rigged character and motion pack.
 * The source is a complete clothed human mesh with a humanoid skeleton,
 * not procedural body primitives. See docs/NEMESIS_SALA_ROBOTICA_IMPLEMENTACION.md.
 */
const NEMESIS_MODEL_URL =
  "https://cdn.mint.gg/moving-free/v1/b0ozcj0es94hisfh/mint-animated-realistic-female-character.glb";

type SharedHologramUniforms = {
  uNemesisTime: { value: number };
  uNemesisColor: { value: THREE.Color };
  uNemesisEnergy: { value: number };
};

function createHologramMaterial(
  source: THREE.MeshStandardMaterial,
  uniformsRef: MutableRefObject<SharedHologramUniforms | null>,
) {
  const material = source.clone();
  // A single coherent hard-light palette replaces skin/clothing textures visually.
  material.color.set("#72d9ef");
  material.emissive.set("#087e9e");
  material.emissiveIntensity = 1.18;
  material.metalness = 0.28;
  material.roughness = 0.2;
  material.transparent = true;
  material.opacity = 0.58;
  material.depthWrite = false;
  material.side = THREE.DoubleSide;
  material.blending = THREE.NormalBlending;
  material.toneMapped = true;

  material.onBeforeCompile = (shader) => {
    const sharedUniforms = uniformsRef.current;
    if (sharedUniforms) {
      shader.uniforms.uNemesisTime = sharedUniforms.uNemesisTime;
      shader.uniforms.uNemesisColor = sharedUniforms.uNemesisColor;
      shader.uniforms.uNemesisEnergy = sharedUniforms.uNemesisEnergy;
    }

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec3 vNemesisViewPosition;",
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\nvNemesisViewPosition = -mvPosition.xyz;",
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      [
        "#include <common>",
        "varying vec3 vNemesisViewPosition;",
        "uniform float uNemesisTime;",
        "uniform vec3 uNemesisColor;",
        "uniform float uNemesisEnergy;",
      ].join("\n"),
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      [
        "float nemesisFacing = abs(dot(normalize(normal), normalize(vNemesisViewPosition)));",
        "float nemesisFresnel = pow(1.0 - clamp(nemesisFacing, 0.0, 1.0), 2.35);",
        "float nemesisScan = smoothstep(0.965, 1.0, 0.5 + 0.5 * sin(gl_FragCoord.y * 0.92 - uNemesisTime * 3.7));",
        "float nemesisGridX = smoothstep(0.982, 1.0, 0.5 + 0.5 * sin(vNemesisViewPosition.x * 58.0));",
        "float nemesisGridY = smoothstep(0.986, 1.0, 0.5 + 0.5 * sin(vNemesisViewPosition.y * 64.0));",
        "float nemesisCircuit = max(nemesisGridX, nemesisGridY) * 0.12;",
        "float nemesisSignal = 0.94 + 0.06 * sin(uNemesisTime * 1.65 + gl_FragCoord.y * 0.011);",
        "float nemesisEnergy = 0.34 + nemesisFresnel * 1.08 + nemesisScan * 0.16 + nemesisCircuit;",
        "outgoingLight = uNemesisColor * nemesisEnergy * uNemesisEnergy;",
        "outgoingLight += vec3(0.36, 0.88, 1.0) * (nemesisFresnel * 0.22 + nemesisScan * 0.16);",
        "outgoingLight *= nemesisSignal;",
        "diffuseColor.a = clamp(0.31 + nemesisFresnel * 0.34 + nemesisScan * 0.075 + nemesisCircuit * 0.45, 0.0, 0.78);",
        "#include <opaque_fragment>",
      ].join("\n"),
    );

  };

  material.customProgramCacheKey = () => "peakscore-nemesis-hologram-v3";
  material.needsUpdate = true;
  return material;
}

function ProjectionEmitter() {
  const outerRing = useRef<THREE.Mesh>(null);
  const innerRing = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    if (outerRing.current) {
      outerRing.current.rotation.z = time * 0.075;
      outerRing.current.scale.setScalar(1 + Math.sin(time * 1.25) * 0.012);
    }
    if (innerRing.current) innerRing.current.rotation.z = -time * 0.11;
  });

  return (
    <group>
      <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.62, 64]} />
        <meshBasicMaterial color="#47c9e8" transparent opacity={0.22} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={outerRing} position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.56, 0.009, 8, 96]} />
        <meshBasicMaterial color="#63dff5" transparent opacity={0.72} toneMapped={false} />
      </mesh>
      <mesh ref={innerRing} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.38, 0.005, 6, 72]} />
        <meshBasicMaterial color="#d5aa75" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 0.58, 0]} color="#39c7e8" intensity={0.7} distance={3.2} decay={2} />
    </group>
  );
}

function HologramParticles() {
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(112 * 3);
    for (let i = 0; i < 112; i += 1) {
      const band = i % 16;
      const row = Math.floor(i / 16);
      const angle = band * (Math.PI * 2 / 16) + row * 0.21;
      const radius = 0.27 + (row % 3) * 0.075;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 0.14 + row * 0.24;
      positions[i * 3 + 2] = Math.sin(angle) * radius * 0.58;
    }
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return result;
  }, []);
  const material = useMemo(() => new THREE.PointsMaterial({
    color: "#75e4f8",
    size: 0.018,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  }), []);

  useFrame((_, delta) => {
    if (points.current) points.current.rotation.y += delta * 0.014;
  });

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  return <points ref={points} geometry={geometry} material={material} />;
}

function RealHumanoid({
  emotion,
  speaking,
  walking,
}: {
  emotion: NemesisEmotion;
  speaking: boolean;
  walking: boolean;
}) {
  const gltf = useGLTF(NEMESIS_MODEL_URL);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const modelRef = useRef<THREE.Group>(null);
  const hologramUniformsRef = useRef<SharedHologramUniforms | null>(null);
  if (hologramUniformsRef.current === null) {
    hologramUniformsRef.current = {
      uNemesisTime: { value: 0 },
      uNemesisColor: { value: new THREE.Color("#4ccfea") },
      uNemesisEnergy: { value: 0.9 },
    };
  }
  const targetColor = useMemo(() => {
    if (emotion === "angry") return new THREE.Color("#ff453c");
    if (emotion === "sad") return new THREE.Color("#649fbd");
    if (emotion === "remorseful") return new THREE.Color("#92b7c5");
    return new THREE.Color("#4ccfea");
  }, [emotion]);
  const currentColor = useRef(new THREE.Color("#4ccfea"));

  const model = useMemo(() => {
    const scene = SkeletonUtils.clone(gltf.scene) as THREE.Group;
    const bounds = new THREE.Box3().setFromObject(scene);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const targetHeight = 1.69;
    const scale = targetHeight / Math.max(size.y, 0.001);

    scene.scale.setScalar(scale);
    scene.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);

    const materials: THREE.MeshStandardMaterial[] = [];
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;

      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = true;

      const sourceMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const hologramMaterials = sourceMaterials.map((sourceMaterial) => {
        if (sourceMaterial instanceof THREE.MeshStandardMaterial) {
          const hologramMaterial = createHologramMaterial(sourceMaterial, hologramUniformsRef);
          materials.push(hologramMaterial);
          return hologramMaterial;
        }
        return sourceMaterial.clone();
      });
      mesh.material = Array.isArray(mesh.material) ? hologramMaterials : hologramMaterials[0];
    });

    return { scene, materials };
  }, [gltf.scene]);

  useEffect(() => () => {
    model.materials.forEach((material) => material.dispose());
  }, [model]);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(model.scene);
    mixerRef.current = mixer;
    const preferredClip = walking ? "walk" : "idle-subtle";
    const clip =
      gltf.animations.find((animation) => animation.name === preferredClip) ??
      gltf.animations.find((animation) => /idle/i.test(animation.name)) ??
      gltf.animations[0];

    if (clip) {
      const action = mixer.clipAction(clip);
      action.reset();
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.fadeIn(0.35).play();
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(model.scene);
      mixerRef.current = null;
    };
  }, [gltf.animations, model.scene, walking]);

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime;
    mixerRef.current?.update(delta);
    currentColor.current.lerp(targetColor, 1 - Math.exp(-delta * 2.2));

    const sharedUniforms = hologramUniformsRef.current;
    if (sharedUniforms) {
      sharedUniforms.uNemesisTime.value = time;
      sharedUniforms.uNemesisColor.value.copy(currentColor.current);
      const emotionalEnergy = emotion === "angry" ? 1.35 : emotion === "sad" ? 0.68 : 0.9;
      sharedUniforms.uNemesisEnergy.value =
        emotionalEnergy + (speaking ? Math.sin(time * 4.4) * 0.045 : 0);
    }

    if (modelRef.current) {
      const angerTension = emotion === "angry" ? -0.012 : 0;
      const speakingMotion = speaking ? Math.sin(time * 2.6) * 0.006 : 0;
      modelRef.current.rotation.z = angerTension + speakingMotion;
      modelRef.current.position.y = (emotion === "sad" ? -0.018 : 0) + Math.sin(time * 1.1) * 0.008;
    }
  });

  return (
    <group ref={modelRef}>
      <primitive object={model.scene} />
    </group>
  );
}

export default function NemesisHologram({
  position = [-3.8, 0, -2.9],
  rotationY = 0.76,
  emotion = "neutral",
  speaking = false,
  walking = false,
}: NemesisHologramProps) {
  const lightColor = emotion === "angry" ? "#ff453c" : emotion === "sad" ? "#599ab9" : "#48cce9";

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <ProjectionEmitter />
      <RealHumanoid emotion={emotion} speaking={speaking} walking={walking} />
      <HologramParticles />
      <pointLight
        position={[0, 1.15, 0.25]}
        color={lightColor}
        intensity={emotion === "angry" ? 1.25 : 0.62}
        distance={3.1}
        decay={2}
      />
    </group>
  );
}

useGLTF.preload(NEMESIS_MODEL_URL);
