"use client";

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import Link from "next/link";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import styles from "./NemesisRoboticRoom.module.css";
import NemesisHologram from "./NemesisHologram";

function createFloorTexture() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#26343b";
  ctx.fillRect(0, 0, 1024, 1024);

  for (let y = 0; y < 1024; y += 128) {
    for (let x = 0; x < 1024; x += 128) {
      ctx.fillStyle = (x / 128 + y / 128) % 2 === 0 ? "#303d44" : "#27353d";
      ctx.fillRect(x + 3, y + 3, 122, 122);
      ctx.strokeStyle = "rgba(127,157,171,.12)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 5, y + 5, 118, 118);
      ctx.strokeStyle = "rgba(3,9,13,.55)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 15);
      ctx.lineTo(x + 116, y + 15);
      ctx.stroke();
    }
  }

  for (let i = 0; i < 90; i += 1) {
    const x = (i * 139) % 1024;
    const y = (i * 227) % 1024;
    ctx.strokeStyle = i % 3 === 0 ? "rgba(176,194,199,.12)" : "rgba(0,0,0,.16)";
    ctx.lineWidth = i % 4 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 18 + (i % 41), y + ((i % 5) - 2));
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = 4;
  return texture;
}


function Metal({ color = "#26343e", roughness = 0.48, metalness = 0.72 }: {
  color?: string;
  roughness?: number;
  metalness?: number;
}) {
  return <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />;
}

function LightStrip({ position, rotation = [0, 0, 0], length = 1.8, color = "#55c9ed" }: {
  position: [number, number, number];
  rotation?: [number, number, number];
  length?: number;
  color?: string;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <boxGeometry args={[length + 0.16, 0.09, 0.16]} />
        <meshStandardMaterial color="#111a20" metalness={0.8} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.048, 0]}>
        <boxGeometry args={[length, 0.018, 0.075]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <pointLight color={color} intensity={1.25} distance={3.4} decay={2} />
    </group>
  );
}

function ServerRack({ position, rotation = 0, variant = 0 }: {
  position: [number, number, number];
  rotation?: number;
  variant?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <RoundedBox args={[1.28, 3.55, 0.94]} radius={0.055} smoothness={3} position={[0, 1.82, 0]}>
        <Metal color="#121b22" roughness={0.38} metalness={0.82} />
      </RoundedBox>
      <mesh position={[0, 1.82, 0.48]}>
        <planeGeometry args={[1.12, 3.34]} />
        <meshStandardMaterial color="#0b141b" roughness={0.58} metalness={0.5} />
      </mesh>
      <mesh position={[0, 3.56, 0.49]}>
        <boxGeometry args={[1.2, 0.055, 0.06]} />
        <Metal color="#52616a" roughness={0.35} />
      </mesh>
      {Array.from({ length: 7 }, (_, index) => {
        const y = 0.48 + index * 0.46;
        return (
          <group key={index} position={[0, y, 0.535]}>
            <mesh>
              <boxGeometry args={[1.02, 0.37, 0.055]} />
              <meshStandardMaterial color={index % 2 === 0 ? "#26343d" : "#1c2932"} roughness={0.43} metalness={0.68} />
            </mesh>
            <mesh position={[-0.36, 0, 0.032]}>
              <boxGeometry args={[0.23, 0.055, 0.012]} />
              <meshBasicMaterial color="#0a1116" />
            </mesh>
            {Array.from({ length: 5 }, (_, led) => (
              <mesh key={led} position={[0.19 + led * 0.078, 0.095, 0.036]}>
                <sphereGeometry args={[0.018, 8, 8]} />
                <meshBasicMaterial color={
                  (led + index + variant) % 6 === 0 ? "#e5b16b" :
                  (led + index) % 3 === 0 ? "#56c9e8" : "#4a8e83"
                } toneMapped={false} />
              </mesh>
            ))}
            <mesh position={[0.32, -0.095, 0.034]}>
              <boxGeometry args={[0.21, 0.025, 0.012]} />
              <meshBasicMaterial color="#526a75" />
            </mesh>
          </group>
        );
      })}
      {Array.from({ length: 12 }, (_, index) => (
        <mesh key={index} position={[-0.54, 0.42 + index * 0.24, 0.542]}>
          <boxGeometry args={[0.025, 0.12, 0.012]} />
          <meshBasicMaterial color="#65757d" />
        </mesh>
      ))}
      <mesh position={[0, 0.1, 0.49]}>
        <boxGeometry args={[0.92, 0.08, 0.035]} />
        <Metal color="#65727a" roughness={0.36} />
      </mesh>
      <mesh position={[0.55, 1.83, 0]}>
        <boxGeometry args={[0.035, 3.6, 0.99]} />
        <Metal color="#394750" roughness={0.34} />
      </mesh>
      <mesh position={[-0.55, 1.83, 0]}>
        <boxGeometry args={[0.035, 3.6, 0.99]} />
        <Metal color="#394750" roughness={0.34} />
      </mesh>
      <mesh position={[0, 3.66, 0]}>
        <boxGeometry args={[1.34, 0.12, 1.02]} />
        <Metal color="#44525b" roughness={0.38} />
      </mesh>
    </group>
  );
}

function Cable({ points, radius = 0.035, color = "#080e13" }: {
  points: [number, number, number][];
  radius?: number;
  color?: string;
}) {
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point))),
    [points],
  );
  return (
    <mesh castShadow receiveShadow>
      <tubeGeometry args={[curve, 48, radius, 8, false]} />
      <meshStandardMaterial color={color} roughness={0.7} metalness={0.34} />
    </mesh>
  );
}

function CoolantVessel({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.9, 0]}>
        <cylinderGeometry args={[0.56, 0.56, 3.4, 48, 1, true]} />
        <meshPhysicalMaterial color="#75c5dc" transparent opacity={0.12} roughness={0.12} metalness={0.12} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.19, 0]}>
        <cylinderGeometry args={[0.64, 0.7, 0.34, 48]} />
        <Metal color="#34434c" roughness={0.34} />
      </mesh>
      <mesh position={[0, 3.6, 0]}>
        <cylinderGeometry args={[0.7, 0.64, 0.32, 48]} />
        <Metal color="#394951" roughness={0.32} />
      </mesh>
      {[0.5, 3.25].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <torusGeometry args={[0.59, 0.035, 8, 48]} />
          <meshStandardMaterial color="#65c7e4" emissive="#1c8db7" emissiveIntensity={0.55} metalness={0.65} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 1.92, 0]}>
        <cylinderGeometry args={[0.26, 0.26, 2.6, 24]} />
        <meshStandardMaterial color="#1a9dc1" emissive="#087ca2" emissiveIntensity={0.85} transparent opacity={0.35} />
      </mesh>
      <pointLight position={[0, 1.8, 0]} color="#36bce9" intensity={0.65} distance={3.2} />
    </group>
  );
}

function WallBoard() {
  return (
    <group position={[0, 4.15, -6.68]}>
      <RoundedBox args={[9.25, 3.82, 0.42]} radius={0.13} smoothness={5} castShadow receiveShadow>
        <meshStandardMaterial color="#34434a" roughness={0.42} metalness={0.78} />
      </RoundedBox>
      <RoundedBox args={[8.94, 3.5, 0.11]} radius={0.085} smoothness={4} position={[0, 0, 0.24]}>
        <meshPhysicalMaterial color="#080f14" roughness={0.3} metalness={0.28} clearcoat={0.72} clearcoatRoughness={0.24} />
      </RoundedBox>
      {[-4.43, 4.43].map((x) => (
        <group key={x} position={[x, 0, 0.31]}>
          {[-1.55, 1.55].map((y) => (
            <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.035, 0.035, 0.025, 12]} />
              <meshStandardMaterial color="#91a1a7" metalness={0.85} roughness={0.28} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 1.84, 0.18]}>
        <boxGeometry args={[8.8, 0.035, 0.075]} />
        <meshStandardMaterial color="#566a72" metalness={0.82} roughness={0.36} />
      </mesh>
      <mesh position={[0, -1.84, 0.18]}>
        <boxGeometry args={[8.8, 0.035, 0.075]} />
        <meshStandardMaterial color="#566a72" metalness={0.82} roughness={0.36} />
      </mesh>
    </group>
  );
}


function ProjectionTable() {
  return (
    <group position={[0, 0, 0]} scale={[0.72, 0.85, 0.72]}>
      <RoundedBox args={[4.95, 0.24, 3.86]} radius={0.13} smoothness={5} position={[0, 0.15, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#18242b" roughness={0.42} metalness={0.82} />
      </RoundedBox>
      <mesh position={[0, 0.285, 0]}>
        <boxGeometry args={[4.62, 0.025, 3.55]} />
        <meshStandardMaterial color="#56636a" metalness={0.86} roughness={0.32} />
      </mesh>
      {[-2.15, 2.15].flatMap((x) =>
        [-1.58, 1.58].map((z) => (
          <group key={String(x) + "-" + String(z)} position={[x, 0.73, z]}>
            <RoundedBox args={[0.32, 0.96, 0.32]} radius={0.055} smoothness={3} castShadow receiveShadow>
              <meshStandardMaterial color="#536169" roughness={0.34} metalness={0.84} />
            </RoundedBox>
            <mesh position={[0, 0, z > 0 ? 0.166 : -0.166]}>
              <boxGeometry args={[0.075, 0.72, 0.012]} />
              <meshBasicMaterial color="#43c9e9" toneMapped={false} />
            </mesh>
          </group>
        )),
      )}
      <RoundedBox args={[5.15, 0.42, 3.98]} radius={0.11} smoothness={4} position={[0, 1.13, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#26343c" roughness={0.4} metalness={0.82} />
      </RoundedBox>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 2.594, 1.13, 0]} rotation={[0, side * Math.PI / 2, 0]}>
          <mesh position={[0, 0, 0.018]}>
            <boxGeometry args={[2.72, 0.245, 0.025]} />
            <meshStandardMaterial color="#111b22" roughness={0.56} metalness={0.68} />
          </mesh>
          {Array.from({ length: 13 }, (_, index) => (
            <mesh key={index} position={[-1.18 + index * 0.197, 0, 0.04]}>
              <boxGeometry args={[0.075, 0.14, 0.018]} />
              <meshStandardMaterial color="#718087" roughness={0.42} metalness={0.75} />
            </mesh>
          ))}
          <mesh position={[0, -0.155, 0.045]}>
            <boxGeometry args={[2.7, 0.018, 0.025]} />
            <meshBasicMaterial color="#4abbdc" toneMapped={false} />
          </mesh>
        </group>
      ))}
      <RoundedBox args={[5.72, 0.24, 4.5]} radius={0.16} smoothness={6} position={[0, 1.47, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#77858a" roughness={0.31} metalness={0.88} />
      </RoundedBox>
      <RoundedBox args={[5.39, 0.055, 4.17]} radius={0.105} smoothness={5} position={[0, 1.615, 0]}>
        <meshPhysicalMaterial color="#101a20" roughness={0.23} metalness={0.34} clearcoat={0.9} clearcoatRoughness={0.18} />
      </RoundedBox>
      <mesh position={[0, 1.603, 2.105]}>
        <boxGeometry args={[4.72, 0.012, 0.025]} />
        <meshBasicMaterial color="#52cbea" toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.603, -2.105]}>
        <boxGeometry args={[4.72, 0.012, 0.025]} />
        <meshBasicMaterial color="#52cbea" toneMapped={false} />
      </mesh>
      {[-2.68, 2.68].map((x) => (
        <mesh key={x} position={[x, 1.603, 0]}>
          <boxGeometry args={[0.025, 0.012, 3.7]} />
          <meshBasicMaterial color="#52cbea" toneMapped={false} />
        </mesh>
      ))}
      {[-1.98, -0.68, 0.68, 1.98].map((x, index) => (
        <group key={x} position={[x, 1.13, 2.02]}>
          <mesh>
            <boxGeometry args={[0.48, 0.095, 0.018]} />
            <meshStandardMaterial color="#101a20" roughness={0.3} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0, 0.012]}>
            <boxGeometry args={[0.24, 0.018, 0.008]} />
            <meshBasicMaterial color={index === 2 ? "#d6a466" : "#4ac7e6"} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 0.82, 0]} color="#49b9d8" intensity={0.85} distance={5.6} decay={2} />
      <pointLight position={[0, 1.3, 2.1]} color="#d09a62" intensity={0.28} distance={3.4} decay={2} />
    </group>
  );
}


function Console({ position, rotation = 0, width = 2.2 }: {
  position: [number, number, number];
  rotation?: number;
  width?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <RoundedBox args={[width, 0.82, 0.88]} radius={0.075} smoothness={3} position={[0, 0.62, 0]}>
        <Metal color="#202d35" roughness={0.43} metalness={0.75} />
      </RoundedBox>
      <mesh position={[0, 1.05, -0.12]} rotation={[-0.22, 0, 0]}>
        <boxGeometry args={[width * 0.78, 0.045, 0.52]} />
        <meshStandardMaterial color="#0c202b" emissive="#0c4c63" emissiveIntensity={0.38} roughness={0.24} metalness={0.35} />
      </mesh>
      <mesh position={[0, 1.08, -0.12]} rotation={[-0.22, 0, 0]}>
        <planeGeometry args={[width * 0.7, 0.38]} />
        <meshBasicMaterial color="#0b2632" toneMapped={false} />
      </mesh>
      {Array.from({ length: 7 }, (_, index) => (
        <mesh key={index} position={[-width * 0.32 + index * (width * 0.106), 1.08, 0.24]}>
          <boxGeometry args={[0.11, 0.018, 0.2]} />
          <meshBasicMaterial color={index % 3 === 0 ? "#d3a064" : "#4bb9d9"} toneMapped={false} />
        </mesh>
      ))}
      {[-0.72, 0.72].map((x) => (
        <mesh key={x} position={[x * width / 1.44, 0.13, 0]}>
          <boxGeometry args={[0.09, 0.24, 0.72]} />
          <Metal color="#111a20" />
        </mesh>
      ))}
    </group>
  );
}

function CeilingAssembly() {
  return (
    <group>
      <mesh position={[0, 7.55, -0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.15, 0.2, 12, 96]} />
        <meshStandardMaterial color="#293943" metalness={0.88} roughness={0.3} />
      </mesh>
      <mesh position={[0, 7.55, -0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.62, 0.055, 8, 96]} />
        <meshBasicMaterial color="#dba66b" toneMapped={false} />
      </mesh>
      <mesh position={[0, 7.48, -0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.84, 0.04, 8, 96]} />
        <meshBasicMaterial color="#5bc9e8" toneMapped={false} />
      </mesh>
      <mesh position={[0, 7.82, 0]}>
        <cylinderGeometry args={[3.9, 3.9, 0.22, 48]} />
        <Metal color="#121d24" roughness={0.38} />
      </mesh>
      {Array.from({ length: 16 }, (_, index) => {
        const angle = (index / 16) * Math.PI * 2;
        return (
          <group key={index} position={[Math.cos(angle) * 4.35, 7.23, Math.sin(angle) * 4.35]}>
            <mesh>
              <boxGeometry args={[0.78, 0.32, 0.62]} />
              <Metal color="#33434c" />
            </mesh>
            <mesh position={[0, -0.18, 0]}>
              <boxGeometry args={[0.54, 0.025, 0.38]} />
              <meshBasicMaterial color={index % 4 === 0 ? "#d39a5a" : "#4ab9d8"} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
      <LightStrip position={[-4.4, 7.12, -2.2]} length={2.1} />
      <LightStrip position={[4.4, 7.12, -2.2]} length={2.1} color="#dca66e" />
      <LightStrip position={[-4.4, 7.12, 3.5]} length={1.5} color="#dca66e" />
      <LightStrip position={[4.4, 7.12, 3.5]} length={1.5} />
    </group>
  );
}

function RoomShell({ floorTexture }: { floorTexture: THREE.CanvasTexture | null }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 0]} receiveShadow>
        <planeGeometry args={[18, 15]} />
        <meshStandardMaterial map={floorTexture ?? undefined} color={floorTexture ? "#ffffff" : "#1b2931"} roughness={0.5} metalness={0.62} />
      </mesh>
      <mesh position={[0, 3.75, -7.42]} receiveShadow>
        <boxGeometry args={[18, 7.7, 0.3]} />
        <Metal color="#2b3941" roughness={0.54} metalness={0.7} />
      </mesh>
      <mesh position={[-9.05, 3.75, 0]} receiveShadow>
        <boxGeometry args={[0.3, 7.7, 15]} />
        <Metal color="#25333b" roughness={0.54} metalness={0.72} />
      </mesh>
      <mesh position={[9.05, 3.75, 0]} receiveShadow>
        <boxGeometry args={[0.3, 7.7, 15]} />
        <Metal color="#131e26" roughness={0.54} metalness={0.72} />
      </mesh>
      <mesh position={[0, 7.72, 0]} receiveShadow>
        <boxGeometry args={[18, 0.34, 15]} />
        <Metal color="#202d34" roughness={0.48} metalness={0.78} />
      </mesh>
      {[-8.82, 8.82].map((x) => (
        <group key={x} position={[x, 3.8, 0]}>
          {Array.from({ length: 7 }, (_, index) => (
            <mesh key={index} position={[0, 0, -6.2 + index * 2.05]}>
              <boxGeometry args={[0.07, 7.35, 0.1]} />
              <Metal color="#4b5a61" roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[-(x < 0 ? -0.19 : 0.19), 0, 0]}>
            <boxGeometry args={[0.12, 7.6, 15]} />
            <Metal color="#26343c" />
          </mesh>
        </group>
      ))}
      {Array.from({ length: 8 }, (_, index) => (
        <mesh key={index} position={[-7 + index * 2, 7.5, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.11, 0.11, 14.4, 12]} />
          <Metal color={index % 2 === 0 ? "#35444d" : "#1b2932"} />
        </mesh>
      ))}
      {Array.from({ length: 12 }, (_, index) => (
        <mesh key={index} position={[0, 0.015, -6.6 + index * 1.18]}>
          <boxGeometry args={[17.1, 0.025, 0.045]} />
          <meshBasicMaterial color="#42525a" />
        </mesh>
      ))}
      {[-8.2, 8.2].map((x) => (
        <mesh key={x} position={[x, 0.035, 0]}>
          <boxGeometry args={[0.075, 0.04, 14.2]} />
          <meshBasicMaterial color="#d29a56" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function FloorGrate({ position, size = [2.2, 1.2] }: {
  position: [number, number, number];
  size?: [number, number];
}) {
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[size[0], 0.025, size[1]]} />
        <meshStandardMaterial color="#080f14" roughness={0.72} metalness={0.7} />
      </mesh>
      {Array.from({ length: 12 }, (_, index) => (
        <mesh key={index} position={[-size[0] / 2 + 0.1 + index * ((size[0] - 0.2) / 11), 0.018, 0]}>
          <boxGeometry args={[0.025, 0.012, size[1] - 0.16]} />
          <Metal color="#53616a" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function DustParticles() {
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i += 1) {
      positions[i * 3] = ((i * 37) % 1700) / 100 - 8.5;
      positions[i * 3 + 1] = ((i * 71) % 690) / 100 + 0.25;
      positions[i * 3 + 2] = ((i * 113) % 1400) / 100 - 7;
    }
    const value = new THREE.BufferGeometry();
    value.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return value;
  }, []);

  useFrame((_, delta) => {
    if (points.current) points.current.rotation.y += delta * 0.003;
  });

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial color="#9dd9e7" size={0.022} transparent opacity={0.32} sizeAttenuation depthWrite={false} />
    </points>
  );
}

function RearWallModules() {
  return (
    <group>
      {[-6.35, 6.35].map((x, sideIndex) => (
        <group key={x} position={[x, 3.8, -7.17]}>
          <RoundedBox args={[2.05, 5.95, 0.18]} radius={0.08} smoothness={3}>
            <meshStandardMaterial color="#26353d" roughness={0.48} metalness={0.76} />
          </RoundedBox>
          <mesh position={[0, 0, 0.105]}>
            <boxGeometry args={[1.78, 5.62, 0.035]} />
            <meshStandardMaterial color="#17252d" roughness={0.55} metalness={0.56} />
          </mesh>
          {[-2.35, -0.8, 0.8, 2.35].map((y) => (
            <mesh key={y} position={[0, y, 0.13]}>
              <boxGeometry args={[1.52, 0.035, 0.025]} />
              <meshStandardMaterial color="#596970" roughness={0.42} metalness={0.82} />
            </mesh>
          ))}
          <mesh position={[sideIndex === 0 ? 0.78 : -0.78, 0, 0.145]}>
            <boxGeometry args={[0.035, 4.8, 0.025]} />
            <meshBasicMaterial color={sideIndex === 0 ? "#4ac6e4" : "#c89a64"} toneMapped={false} />
          </mesh>
          {Array.from({ length: 6 }, (_, index) => (
            <mesh key={index} position={[-0.48 + (index % 3) * 0.42, -1.8 + Math.floor(index / 3) * 0.32, 0.15]}>
              <boxGeometry args={[0.18, 0.12, 0.022]} />
              <meshStandardMaterial color="#34464e" roughness={0.42} metalness={0.7} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function RoomScene({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const floorTexture = useMemo(() => createFloorTexture(), []);
  useEffect(() => () => {
    floorTexture?.dispose();
  }, [floorTexture]);

  return (
    <>
      <color attach="background" args={["#071017"]} />
      <fog attach="fog" args={["#0a151c", 17, 34]} />
      <ambientLight intensity={0.54} />
      <hemisphereLight args={["#c6e1e8", "#17232a", 0.78]} />
      <directionalLight
        position={[-5, 10, 5]}
        intensity={2.65}
        color="#d8e8ec"
        castShadow={shadowsEnabled}
        shadow-mapSize-width={shadowsEnabled ? 1024 : 512}
        shadow-mapSize-height={shadowsEnabled ? 1024 : 512}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
        shadow-bias={-0.00018}
        shadow-normalBias={0.025}
      />
      <pointLight position={[-7.3, 4.4, -3.6]} color="#65c9df" intensity={3.1} distance={10} decay={2} />
      <pointLight position={[7.3, 4.1, -3.2]} color="#dca66f" intensity={2.25} distance={9} decay={2} />
      <pointLight position={[0, 6.8, -5.7]} color="#a7d8e5" intensity={2.4} distance={11} decay={2} />
      <pointLight position={[-5.2, 5.2, 3.8]} color="#9acbd9" intensity={1.7} distance={8} decay={2} />
      <pointLight position={[5.2, 5.2, 3.8]} color="#d6ad7b" intensity={1.35} distance={8} decay={2} />
      <RoomShell floorTexture={floorTexture} />
      <CeilingAssembly />
      <WallBoard />
      <RearWallModules />
      <ProjectionTable />
      <Suspense fallback={null}>
        <NemesisHologram position={[2.55, 0, 1.05]} rotationY={0.72} emotion="neutral" />
      </Suspense>

      <ServerRack position={[-8.15, 0, -5.4]} rotation={Math.PI / 2} variant={0} />
      <ServerRack position={[-8.15, 0, -1.45]} rotation={Math.PI / 2} variant={1} />
      <ServerRack position={[-8.15, 0, 2.5]} rotation={Math.PI / 2} variant={2} />
      <ServerRack position={[8.15, 0, -5.4]} rotation={-Math.PI / 2} variant={1} />
      <ServerRack position={[8.15, 0, -1.45]} rotation={-Math.PI / 2} variant={2} />
      <ServerRack position={[8.15, 0, 2.5]} rotation={-Math.PI / 2} variant={0} />

      <CoolantVessel position={[-6.25, 0, -5.55]} />
      <CoolantVessel position={[6.25, 0, -5.55]} />
      <Console position={[-5.65, 0, 1.75]} rotation={Math.PI / 2} width={2.2} />
      <Console position={[5.65, 0, 1.75]} rotation={-Math.PI / 2} width={2.2} />
      <Console position={[-4.35, 0, -4.65]} rotation={0} width={1.7} />
      <Console position={[4.35, 0, -4.65]} rotation={0} width={1.7} />

      <FloorGrate position={[-5.2, 0.01, 5.3]} size={[2.4, 1.2]} />
      <FloorGrate position={[5.2, 0.01, 5.3]} size={[2.4, 1.2]} />
      <FloorGrate position={[-7.3, 0.01, 0.2]} size={[1.1, 2.6]} />
      <FloorGrate position={[7.3, 0.01, 0.2]} size={[1.1, 2.6]} />

      <Cable points={[[-8.7, 6.85, 5.7], [-7.4, 6.7, 4.4], [-6.8, 5.9, 3.5], [-6.8, 4.7, 1.5]]} radius={0.075} />
      <Cable points={[[8.7, 6.85, 5.7], [7.4, 6.7, 4.4], [6.8, 5.9, 3.5], [6.8, 4.7, 1.5]]} radius={0.075} />
      <Cable points={[[-8.6, 6.9, -4.4], [-7.8, 6.3, -4.2], [-7.1, 5.9, -3.3]]} radius={0.11} color="#161e25" />
      <Cable points={[[8.6, 6.9, -4.4], [7.8, 6.3, -4.2], [7.1, 5.9, -3.3]]} radius={0.11} color="#161e25" />
      <Cable points={[[-7.7, 0.12, 5.9], [-6.5, 0.18, 5.2], [-4.5, 0.18, 4.2], [-3.4, 0.18, 2.9]]} radius={0.055} />
      <Cable points={[[7.7, 0.12, 5.9], [6.5, 0.18, 5.2], [4.5, 0.18, 4.2], [3.4, 0.18, 2.9]]} radius={0.055} color="#111a20" />

      <DustParticles />
      <OrbitControls
        makeDefault
        target={[0, 2.1, -0.7]}
        enableDamping
        dampingFactor={0.065}
        rotateSpeed={0.48}
        zoomSpeed={0.65}
        panSpeed={0.48}
        minDistance={7.2}
        maxDistance={18}
        minPolarAngle={0.78}
        maxPolarAngle={1.62}
        maxAzimuthAngle={1.15}
        minAzimuthAngle={-1.15}
        autoRotate
        autoRotateSpeed={0.16}
        enablePan
      />
    </>
  );
}

class RoomErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error("[nemesis-room] 3D room failed to initialize", error);
  }

  render() {
    if (this.state.failed) {
      return (
        <div className={styles.fallback}>
          <strong>No se pudo iniciar la sala 3D.</strong>
          <span>Comprueba que el navegador tenga WebGL habilitado y vuelve a intentarlo.</span>
        </div>
      );
    }
    return this.props.children;
  }
}

function getRoomGraphicsProfile() {
  if (typeof navigator === "undefined") {
    return { shadows: false, maxDpr: 1 };
  }
  const hardware = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const cores = hardware.hardwareConcurrency || 4;
  const memory = hardware.deviceMemory ?? (cores <= 4 ? 4 : 8);
  const lowPower = cores <= 4 || memory <= 4 || hardware.connection?.saveData === true;
  const highPower = cores >= 8 && memory >= 8 && !lowPower;
  return { shadows: !lowPower, maxDpr: highPower ? 1.35 : 1 };
}

export default function NemesisRoboticRoom() {
  const graphics = getRoomGraphicsProfile();
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousOverscroll = document.documentElement.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overscrollBehavior = previousOverscroll;
    };
  }, []);

  return (
    <main className={styles.room}>
      <div className={styles.viewport}>
        <RoomErrorBoundary>
          <Canvas
            shadows={graphics.shadows}
            dpr={[1, graphics.maxDpr]}
            camera={{ position: [10.5, 6.8, 11.5], fov: 43, near: 0.1, far: 60 }}
            gl={{
              antialias: true,
              alpha: false,
              powerPreference: "high-performance",
            }}
            onCreated={({ gl }) => {
              gl.outputColorSpace = THREE.SRGBColorSpace;
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = 1.12;
              gl.shadowMap.enabled = graphics.shadows;
              gl.shadowMap.type = THREE.PCFSoftShadowMap;
            }}
          >
            <Suspense fallback={null}>
              <RoomScene shadowsEnabled={graphics.shadows} />
            </Suspense>
          </Canvas>
        </RoomErrorBoundary>
      </div>

      <div className={styles.identity} aria-hidden="true">
        <span className={styles.liveDot} />
        <span>LABORATORIO DE IA</span>
        <i />
        <span>SECTOR 07</span>
      </div>

      <Link href="/aprender/sala-ia" className={styles.exit}>
        <span aria-hidden="true">←</span>
        <span>Volver al menú</span>
      </Link>

      <div className={styles.hint} aria-hidden="true">
        <span>ARRASTRA PARA EXPLORAR</span>
        <span className={styles.hintDivider} />
        <span>RUEDA PARA ACERCAR</span>
      </div>
    </main>
  );
}
