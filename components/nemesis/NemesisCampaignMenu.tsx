"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import NemesisHologram from "./NemesisHologram";
import styles from "./NemesisCampaignMenu.module.css";

function HeroProjection() {
  return (
    <Canvas
      dpr={[1, 1.3]}
      camera={{ position: [0, 0.86, 4.25], fov: 25, near: 0.1, far: 20 }}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[-2.8, 4.2, 3.5]} intensity={1.15} color="#d2e4e7" />
      <pointLight position={[1.4, 1.2, 1.5]} intensity={1.1} color="#4ec9e5" distance={5} />
      <Suspense fallback={null}>
        <NemesisHologram position={[0, 0, 0]} rotationY={0.08} emotion="neutral" />
      </Suspense>
    </Canvas>
  );
}

export default function NemesisCampaignMenu() {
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
    <main className={styles.screen}>
      <div className={styles.backdrop} aria-hidden="true">
        <div className={styles.backdropGrid} />
        <div className={styles.backdropBeam} />
        <div className={styles.backdropStructure} />
      </div>

      <div className={styles.heroStage} aria-hidden="true">
        <div className={styles.heroHalo} />
        <div className={styles.heroCanvas}><HeroProjection /></div>
        <div className={styles.heroFloor} />
        <div className={styles.heroReadout}>
          <span>PROYECCIÓN</span><strong>N-07</strong><i /><span>EN ESPERA</span>
        </div>
      </div>

      <header className={styles.header}>
        <Link href="/aprender" className={styles.brand} aria-label="Volver a PeakScore">
          <span className={styles.brandMark}>P</span>
          <span className={styles.brandText}>PEAKSCORE <i /> PROYECTO NEMESIS</span>
        </Link>
        <div className={styles.security}>
          <span className={styles.securityDot} />
          <span>ARCHIVO RESTRINGIDO</span><i /><strong>SECTOR 07</strong>
        </div>
      </header>

      <section className={styles.copy}>
        <div className={styles.eyebrow}>
          <span className={styles.eyebrowLine} />
          <span>PROTOCOLO DE EVALUACIÓN HUMANA</span>
          <span className={styles.eyebrowCode}>N.º 001</span>
        </div>
        <h1 className={styles.title}>NEMESIS</h1>
        <div className={styles.subtitle}>LA HUMANIDAD ESTÁ A PRUEBA.</div>
        <p className={styles.description}>
          No he venido a enseñarte lo que debes pensar.
          <br />
          He venido a descubrir si realmente sabes hacerlo.
        </p>

        <div className={styles.menuDivider}>
          <span />SELECCIONA TU ACCESO<span />
        </div>
        <nav className={styles.menu} aria-label="Menú de Nemesis">
          <Link href="/aprender/sala-ia/laboratorio" className={styles.primaryAction}>
            <span className={styles.actionIndex}>01</span>
            <span className={styles.actionText}>
              <strong>INICIAR PROTOCOLO</strong>
              <small>ACCEDER AL LABORATORIO</small>
            </span>
            <span className={styles.actionArrow} aria-hidden="true">↗</span>
          </Link>
          <Link href="/aprender" className={styles.secondaryAction}>
            <span className={styles.actionIndex}>02</span>
            <span>REGRESAR A PEAKSCORE</span>
            <span className={styles.secondaryArrow} aria-hidden="true">←</span>
          </Link>
        </nav>

        <div className={styles.footerMeta}>
          <div><span>OBJETIVO DEL PROTOCOLO</span><strong>500 <i>/</i> 500</strong></div>
          <div><span>ESTADO DE LA CAMPAÑA</span><strong>PRIMER ACCESO</strong></div>
          <div><span>IDENTIDAD DEL SISTEMA</span><strong>NEMESIS // N-07</strong></div>
        </div>
      </section>

      <div className={styles.sideIndex} aria-hidden="true">
        <span>PEAKSCORE INTELLIGENCE DIVISION</span><i /><span>27° 00' // SYSTEM ARCHIVE</span>
      </div>
      <div className={styles.bottomBar} aria-hidden="true">
        <span>SIMULACIÓN NARRATIVA</span><span className={styles.bottomBarLine} />
        <span>NO EXISTE UNA RESPUESTA PREDETERMINADA</span>
        <span className={styles.bottomVersion}>PS // 07.01</span>
      </div>
    </main>
  );
}
