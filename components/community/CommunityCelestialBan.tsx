"use client";
import { useEffect, useRef } from "react";
import Image from "next/image";
import "./CommunityCelestialBan.css";
type Restriction = { restriction_type: "ban" | "kick"; reason: string; issued_at: string };
type Props = { restriction: Restriction };
const TRUMPET_AUDIO = "/community/ban/audio/apocalypse-trumpet.mp3";
export default function CommunityCelestialBan({ restriction }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const issuedAt = new Date(restriction.issued_at);
  const issuedLabel = Number.isNaN(issuedAt.getTime()) ? "Fecha no disponible" : issuedAt.toLocaleString("es-CO", { dateStyle: "long", timeStyle: "short" });
  useEffect(() => {
    const sharedAudio = (window as Window & { __psCommunityBanAudio?: HTMLAudioElement }).__psCommunityBanAudio;
    const audio = sharedAudio ?? audioRef.current;
    if (!audio) return;
    audioRef.current = audio;
    audio.volume = 0.72;
    if (audio.paused) {
      void audio.play().catch(() => undefined);
    }
    return () => { audio.pause(); audio.currentTime = 0; };
  }, []);
  return <main className="ps-keruv-ban" aria-labelledby="ps-keruv-ban-title">
    <Image src="/community/ban/backgrounds/heavenly-sky.png" alt="" fill priority unoptimized sizes="100vw" className="ps-keruv-ban__sky" />
    <div className="ps-keruv-ban__atmosphere" aria-hidden="true" />
    <div className="ps-keruv-ban__keruv-field" aria-hidden="true">{[0,1,2,3,4].map(item => <div key={item} className={"ps-keruv-ban__sprite ps-keruv-ban__sprite--"+item} />)}</div>
    <audio ref={audioRef} src={TRUMPET_AUDIO} preload="auto" autoPlay />
    <section className="ps-keruv-ban__panel">
      
      <span className="ps-keruv-ban__eyebrow">PEAKSCORE COMMUNITY · SENTENCIA DE MODERACIÓN</span>
      <h1 id="ps-keruv-ban-title">{restriction.restriction_type === "ban" ? "Tu acceso ha sido sellado" : "Has sido expulsado de la comunidad"}</h1>
      <p className="ps-keruv-ban__description">{restriction.restriction_type === "ban" ? "KÉRUV ha registrado un bloqueo permanente para esta cuenta. El acceso solo podrá ser restituido por el administrador de PeakScore." : "Tu acceso a PeakScore Community ha sido retirado. Solo el administrador de PeakScore puede restaurarlo."}</p>
      <div className="ps-keruv-ban__details">
        <div><span>MEDIDA</span><strong>{restriction.restriction_type === "ban" ? "Baneo permanente" : "Expulsión"}</strong></div>
        <div><span>FECHA</span><strong>{issuedLabel}</strong></div>
        <div className="ps-keruv-ban__reason"><span>MOTIVO REGISTRADO</span><strong>{restriction.reason}</strong></div>
      </div>
      <p className="ps-keruv-ban__note">Esta medida afecta únicamente tu acceso a PeakScore Community. Tu cuenta y tus avances fuera de la comunidad permanecen intactos.</p>
      
      
      <span className="ps-keruv-ban__signature">KÉRUV · GUARDIÁN DEL UMBRAL</span>
    </section>
  </main>;
}
