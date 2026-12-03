"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AudioLines,
  Camera,
  Check,
  ChevronDown,
  Headphones,
  Info,
  Mic,
  RefreshCw,
  Settings,
  ShieldCheck,
  Volume2,
  Video,
  X,
} from "lucide-react";
import type { Track } from "livekit-client";

export type MeetingMediaTab = "general" | "video" | "audio" | "background" | "stats" | "about";
export type MeetingDisplayPreferences = {
  mirrorLocalVideo: boolean;
  hideOwnView: boolean;
  hideParticipantsWithoutVideo: boolean;
  showActiveSpeaker: boolean;
};
export type MeetingAudioProcessing = {
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
};
export type MeetingCameraQuality = "economy" | "balanced" | "high";
export type MeetingBackgroundOption = {
  id: string;
  label: string;
  detail: string;
  image?: string;
};

type Props = {
  open: boolean;
  activeTab: MeetingMediaTab;
  onTabChange: (tab: MeetingMediaTab) => void;
  onClose: () => void;
  cameraEnabled: boolean;
  microphoneEnabled: boolean;
  isLocalSpeaking: boolean;
  devicesLoading: boolean;
  videoInputs: MediaDeviceInfo[];
  audioInputs: MediaDeviceInfo[];
  audioOutputs: MediaDeviceInfo[];
  activeVideoInput: string;
  activeAudioInput: string;
  activeAudioOutput: string;
  cameraQuality: MeetingCameraQuality;
  audioProcessing: MeetingAudioProcessing;
  backgroundMode: string;
  backgroundBusy: boolean;
  backgroundOptions: MeetingBackgroundOption[];
  canUseCamera: boolean;
  canUseBackgroundEffects: boolean;
  speakerVolume: number;
  displayPreferences: MeetingDisplayPreferences;
  cameraTrack?: Track;
  microphoneTrack?: Track;
  onRefreshDevices: () => void;
  onSelectDevice: (kind: MediaDeviceKind, deviceId: string) => void;
  onCameraQualityChange: (preset: MeetingCameraQuality) => void;
  onAudioProcessingChange: (settings: MeetingAudioProcessing) => void;
  onBackgroundChange: (mode: string) => void;
  onSpeakerVolumeChange: (volume: number) => void;
  onDisplayPreferenceChange: (key: keyof MeetingDisplayPreferences, value: boolean) => void;
};

type StatsSnapshot = {
  rttMs: number | null;
  jitterMs: number | null;
  packetsLost: number | null;
  framesPerSecond: number | null;
  frameWidth: number | null;
  frameHeight: number | null;
  qualityLimit: string | null;
  sampledAt: number | null;
};

const EMPTY_STATS: StatsSnapshot = {
  rttMs: null,
  jitterMs: null,
  packetsLost: null,
  framesPerSecond: null,
  frameWidth: null,
  frameHeight: null,
  qualityLimit: null,
  sampledAt: null,
};

const TABS: Array<{ id: MeetingMediaTab; label: string; icon: typeof Settings }> = [
  { id: "general", label: "General", icon: Settings },
  { id: "video", label: "Vídeo", icon: Video },
  { id: "audio", label: "Audio", icon: Headphones },
  { id: "background", label: "Fondo", icon: Camera },
  { id: "stats", label: "Estadísticas", icon: Activity },
  { id: "about", label: "Acerca de", icon: Info },
];

const QUALITY_OPTIONS: Array<{ id: MeetingCameraQuality; label: string; detail: string }> = [
  { id: "economy", label: "Ahorro", detail: "360p · 15 fps" },
  { id: "balanced", label: "Equilibrada", detail: "540p · 24 fps" },
  { id: "high", label: "Alta", detail: "720p · 30 fps" },
];

function formatMetric(value: number | null, suffix = "") {
  return value === null || !Number.isFinite(value) ? "—" : Math.round(value * 10) / 10 + suffix;
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function PreferenceRow({
  title,
  description,
  checked,
  onChange,
  disabled = false,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={"ps-media-setting-row" + (disabled ? " is-disabled" : "")}>
      <span className="ps-media-setting-copy">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)}/>
    </label>
  );
}

function DeviceSelect({
  label,
  value,
  devices,
  fallback,
  loading,
  onChange,
}: {
  label: string;
  value: string;
  devices: MediaDeviceInfo[];
  fallback: string;
  loading: boolean;
  onChange: (deviceId: string) => void;
}) {
  const selectedDeviceId = devices.some((device) => device.deviceId === value)
    ? value
    : devices.find((device) => device.deviceId === "default")?.deviceId ?? devices[0]?.deviceId ?? "";

  return (
    <label className="ps-media-device-field">
      <span>{label}</span>
      <span className="ps-media-select-wrap">
        <select value={selectedDeviceId} onChange={(event) => onChange(event.target.value)} disabled={loading || devices.length === 0}>
          {devices.length === 0 ? <option value="">{loading ? "Buscando dispositivos…" : fallback}</option> : null}
          {devices.map((device, index) => (
            <option key={device.deviceId || label + index} value={device.deviceId}>
              {device.deviceId === "default" ? "Predeterminado del sistema" : device.label || label + " " + (index + 1)}
            </option>
          ))}
        </select>
        <ChevronDown size={15} aria-hidden="true"/>
      </span>
    </label>
  );
}

export default function MeetingMediaSettingsModal(props: Props) {
  const {
    open,
    activeTab,
    onTabChange,
    onClose,
    cameraEnabled,
    microphoneEnabled,
    isLocalSpeaking,
    devicesLoading,
    videoInputs,
    audioInputs,
    audioOutputs,
    activeVideoInput,
    activeAudioInput,
    activeAudioOutput,
    cameraQuality,
    audioProcessing,
    backgroundMode,
    backgroundBusy,
    backgroundOptions,
    canUseCamera,
    canUseBackgroundEffects,
    speakerVolume,
    displayPreferences,
    cameraTrack,
    microphoneTrack,
    onRefreshDevices,
    onSelectDevice,
    onCameraQualityChange,
    onAudioProcessingChange,
    onBackgroundChange,
    onSpeakerVolumeChange,
    onDisplayPreferenceChange,
  } = props;

  const previewRef = useRef<HTMLVideoElement | null>(null);
  const [speakerTestState, setSpeakerTestState] = useState<"idle" | "playing" | "unavailable">("idle");
  const [microphoneLevel, setMicrophoneLevel] = useState<number | null>(null);
  const [stats, setStats] = useState<StatsSnapshot>(EMPTY_STATS);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState("");

  useEffect(() => {
    if (!open) return;
    const element = previewRef.current;
    if (!element || !cameraTrack || !cameraEnabled) return;
    cameraTrack.attach(element);
    void element.play().catch(() => undefined);
    return () => {
      cameraTrack.detach(element);
      element.srcObject = null;
    };
  }, [open, cameraTrack, cameraEnabled, activeTab]);

  useEffect(() => {
    if (!open || activeTab !== "audio" || !microphoneEnabled || !microphoneTrack) return;
    let cancelled = false;
    let inFlight = false;
    const sampleMicrophone = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const report = await microphoneTrack.getRTCStatsReport();
        let level: number | null = null;
        report?.forEach((entry) => {
          const item = entry as unknown as Record<string, unknown>;
          if (item.type === "media-source" && item.kind === "audio") {
            const value = readNumber(item.audioLevel);
            if (value !== null) level = Math.max(0, Math.min(1, value));
          }
        });
        if (!cancelled) setMicrophoneLevel(level);
      } catch {
        if (!cancelled) setMicrophoneLevel(null);
      } finally {
        inFlight = false;
      }
    };
    void sampleMicrophone();
    const intervalId = window.setInterval(() => void sampleMicrophone(), 450);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [open, activeTab, microphoneEnabled, microphoneTrack]);

  useEffect(() => {
    if (!open || activeTab !== "stats") return;
    let cancelled = false;
    let inFlight = false;

    const collectStats = async () => {
      if (inFlight) return;
      inFlight = true;
      setStatsLoading(true);
      setStatsError("");
      try {
        const reports = await Promise.all([
          cameraTrack?.getRTCStatsReport(),
          microphoneTrack?.getRTCStatsReport(),
        ]);
        if (cancelled) return;

        let rttMs: number | null = null;
        let jitterMs: number | null = null;
        let packetsLost = 0;
        let hasPacketLoss = false;
        let framesPerSecond: number | null = null;
        let frameWidth: number | null = null;
        let frameHeight: number | null = null;
        let qualityLimit: string | null = null;

        for (const report of reports) {
          report?.forEach((entry) => {
            const item = entry as unknown as Record<string, unknown>;
            if (item.type === "remote-inbound-rtp") {
              const rtt = readNumber(item.roundTripTime);
              const jitter = readNumber(item.jitter);
              const lost = readNumber(item.packetsLost);
              if (rtt !== null) rttMs = rtt * 1_000;
              if (jitter !== null) jitterMs = jitter * 1_000;
              if (lost !== null) {
                packetsLost += Math.max(0, lost);
                hasPacketLoss = true;
              }
            }
            if (item.type === "inbound-rtp") {
              const lost = readNumber(item.packetsLost);
              const jitter = readNumber(item.jitter);
              if (lost !== null) {
                packetsLost += Math.max(0, lost);
                hasPacketLoss = true;
              }
              if (jitter !== null) jitterMs = Math.max(jitterMs ?? 0, jitter * 1_000);
            }
            if (item.type === "outbound-rtp" && item.kind === "video") {
              framesPerSecond = readNumber(item.framesPerSecond) ?? framesPerSecond;
              frameWidth = readNumber(item.frameWidth) ?? frameWidth;
              frameHeight = readNumber(item.frameHeight) ?? frameHeight;
              qualityLimit = typeof item.qualityLimitationReason === "string" ? item.qualityLimitationReason : qualityLimit;
            }
          });
        }

        setStats({
          rttMs,
          jitterMs,
          packetsLost: hasPacketLoss ? packetsLost : null,
          framesPerSecond,
          frameWidth,
          frameHeight,
          qualityLimit,
          sampledAt: Date.now(),
        });
      } catch {
        if (!cancelled) setStatsError("El navegador todavía no expone estadísticas para estas pistas.");
      } finally {
        inFlight = false;
        if (!cancelled) setStatsLoading(false);
      }
    };

    void collectStats();
    const intervalId = window.setInterval(() => void collectStats(), 3_000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [open, activeTab, cameraTrack, microphoneTrack]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);

  const runSpeakerTest = useCallback(async () => {
    if (speakerTestState === "playing") return;
    setSpeakerTestState("playing");
    let context: AudioContext | null = null;
    let audio: HTMLAudioElement | null = null;
    let oscillator: OscillatorNode | null = null;
    let stream: MediaStream | null = null;
    try {
      context = new AudioContext();
      await context.resume();
      const destination = context.createMediaStreamDestination();
      const gain = context.createGain();
      gain.gain.value = 0.045 * (speakerVolume / 100);
      oscillator = context.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = 660;
      oscillator.connect(gain);
      gain.connect(destination);
      stream = destination.stream;
      audio = new Audio();
      audio.srcObject = stream;
      const sinkAudio = audio as HTMLAudioElement & { setSinkId?: (deviceId: string) => Promise<void> };
      if (activeAudioOutput && typeof sinkAudio.setSinkId === "function") {
        await sinkAudio.setSinkId(activeAudioOutput);
      }
      oscillator.start();
      await audio.play();
      await new Promise((resolve) => window.setTimeout(resolve, 550));
    } catch {
      setSpeakerTestState("unavailable");
      window.setTimeout(() => setSpeakerTestState("idle"), 2_000);
      return;
    } finally {
      try { oscillator?.stop(); } catch { /* already stopped */ }
      audio?.pause();
      if (audio) audio.srcObject = null;
      stream?.getTracks().forEach((track) => track.stop());
      if (context && context.state !== "closed") void context.close();
    }
    setSpeakerTestState("idle");
  }, [activeAudioOutput, speakerTestState, speakerVolume]);

  const applyAudioPreset = (preset: "voice" | "original") => {
    onAudioProcessingChange(preset === "voice"
      ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      : { echoCancellation: false, noiseSuppression: false, autoGainControl: false });
  };

  const currentMicrophoneLevel = open && activeTab === "audio" && microphoneEnabled ? microphoneLevel : null;

  const cameraPreviewLabel = useMemo(() => {
    if (!cameraEnabled) return "Activa la cámara para ver la previsualización";
    if (!cameraTrack) return "Preparando la cámara…";
    return "Vista previa local";
  }, [cameraEnabled, cameraTrack]);

  if (!open) return null;

  return (
    <div className="ps-media-settings-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="ps-media-settings-modal" role="dialog" aria-modal="true" aria-labelledby="ps-media-settings-title">
        <header className="ps-media-settings-header">
          <div>
            <span className="ps-media-settings-eyebrow">PEAKSCORE MEETINGS</span>
            <h2 id="ps-media-settings-title">Configuración</h2>
          </div>
          <button type="button" className="ps-media-settings-close" onClick={onClose} aria-label="Cerrar configuración"><X size={19}/></button>
        </header>

        <div className="ps-media-settings-body">
          <nav className="ps-media-settings-sidebar" aria-label="Secciones de configuración">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button key={tab.id} type="button" className={activeTab === tab.id ? "is-active" : ""}
                  onClick={() => onTabChange(tab.id)} aria-current={activeTab === tab.id ? "page" : undefined}>
                  <Icon size={17}/><span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <main className="ps-media-settings-content">
            {activeTab === "general" && (
              <section className="ps-media-settings-section">
                <div className="ps-media-section-heading"><h3>General</h3><p>Preferencias de tu experiencia en las reuniones.</p></div>
                <div className="ps-media-settings-card">
                  <div className="ps-media-info-row"><ShieldCheck size={19}/><span><strong>Privacidad de dispositivos</strong><small>PeakScore no activa la cámara ni el micrófono por su cuenta. Tú decides cuándo encenderlos.</small></span></div>
                  <div className="ps-media-info-row"><Activity size={19}/><span><strong>Calidad adaptable</strong><small>La sala utiliza Adaptive Stream y Dynacast de LiveKit para ajustar la recepción de vídeo y evitar trabajo innecesario cuando una vista no está visible.</small></span></div>
                  <div className="ps-media-info-row"><AudioLines size={19}/><span><strong>Audio en tiempo real</strong><small>La cancelación de eco y la supresión de ruido dependen del navegador, el sistema operativo y el micrófono seleccionado.</small></span></div>
                </div>
                <button type="button" className="ps-media-secondary-action" onClick={onRefreshDevices}><RefreshCw size={15}/> Actualizar dispositivos</button>
              </section>
            )}

            {activeTab === "video" && (
              <section className="ps-media-settings-section">
                <div className="ps-media-section-heading"><h3>Vídeo</h3><p>Configura la cámara y cómo se muestra tu imagen.</p></div>
                <div className="ps-media-video-preview">
                  {cameraEnabled && cameraTrack ? (
                    <video ref={previewRef} autoPlay playsInline muted className={displayPreferences.mirrorLocalVideo ? "is-mirrored" : ""}/>
                  ) : (
                    <div className="ps-media-video-placeholder"><Camera size={27}/><strong>{cameraPreviewLabel}</strong><small>La vista previa no enciende tu cámara.</small></div>
                  )}
                  <span className={"ps-media-preview-status" + (cameraEnabled ? " is-on" : "")}><i/>{cameraEnabled ? "Cámara activa" : "Cámara apagada"}</span>
                </div>

                <div className="ps-media-settings-card">
                  <div className="ps-media-info-row"><ShieldCheck size={17}/><span><strong>Cámara apagada al entrar</strong><small>La cámara permanece apagada hasta que la enciendes desde los controles de la reunión.</small></span></div>
                  <DeviceSelect label="Cámara" value={activeVideoInput} devices={videoInputs} fallback="No se encontró cámara" loading={devicesLoading}
                    onChange={(deviceId) => onSelectDevice("videoinput", deviceId)}/>
                  <div className="ps-media-field-divider"/>
                  <div className="ps-media-field-heading"><strong>Calidad de cámara</strong><small>La calidad alta necesita más CPU y ancho de banda.</small></div>
                  <div className="ps-media-quality-grid">
                    {QUALITY_OPTIONS.map((option) => (
                      <button type="button" key={option.id} className={cameraQuality === option.id ? "is-selected" : ""}
                        onClick={() => onCameraQualityChange(option.id)} aria-pressed={cameraQuality === option.id}>
                        <strong>{option.label}</strong><small>{option.detail}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ps-media-settings-card">
                  <div className="ps-media-field-heading"><strong>Preferencias de imagen</strong><small>Los cambios afectan tu vista de la sala, no alteran el vídeo enviado.</small></div>
                  <PreferenceRow title="Reflejar mi vídeo" description="Invierte horizontalmente tu vista previa local." checked={displayPreferences.mirrorLocalVideo}
                    onChange={(value) => onDisplayPreferenceChange("mirrorLocalVideo", value)}/>
                  <PreferenceRow title="Ocultar mi propia vista" description="Quita tu mosaico de la galería; los demás seguirán viéndote." checked={displayPreferences.hideOwnView}
                    onChange={(value) => onDisplayPreferenceChange("hideOwnView", value)}/>
                  <PreferenceRow title="Ocultar participantes sin vídeo" description="Muestra en la galería solo a quienes tengan la cámara encendida." checked={displayPreferences.hideParticipantsWithoutVideo}
                    onChange={(value) => onDisplayPreferenceChange("hideParticipantsWithoutVideo", value)}/>
                  <PreferenceRow title="Resaltar al orador activo" description="Destaca el mosaico mientras LiveKit detecta que alguien habla." checked={displayPreferences.showActiveSpeaker}
                    onChange={(value) => onDisplayPreferenceChange("showActiveSpeaker", value)}/>
                </div>
                <p className="ps-media-settings-footnote">La aceleración de hardware la administra el navegador y Windows; PeakScore no presenta un interruptor por sala que no pueda controlar. La calidad adaptable se ajusta según los datos disponibles de la conexión y el uso de CPU.</p>
              </section>
            )}

            {activeTab === "audio" && (
              <section className="ps-media-settings-section">
                <div className="ps-media-section-heading"><h3>Audio</h3><p>Elige tus dispositivos y afina cómo se procesa tu voz.</p></div>
                <div className="ps-media-settings-card">
                  <div className="ps-media-audio-device-heading"><span><Volume2 size={17}/><strong>Altavoz</strong></span><button type="button" onClick={() => void runSpeakerTest()} disabled={speakerTestState === "playing"}>{speakerTestState === "playing" ? "Reproduciendo…" : "Probar altavoz"}</button></div>
                  <DeviceSelect label="Dispositivo de salida" value={activeAudioOutput} devices={audioOutputs} fallback="Salida predeterminada" loading={devicesLoading}
                    onChange={(deviceId) => onSelectDevice("audiooutput", deviceId)}/>
                  {speakerTestState === "unavailable" && <p className="ps-media-inline-note is-warning">No se pudo reproducir la prueba. Comprueba el volumen y los permisos del navegador.</p>}
                  <label className="ps-media-range-row"><span>Volumen de salida <strong>{speakerVolume}%</strong></span>
                    <input type="range" min="0" max="100" step="1" value={speakerVolume} onChange={(event) => onSpeakerVolumeChange(Number(event.target.value))}/></label>
                  <div className="ps-media-field-divider"/>
                  <div className="ps-media-audio-device-heading"><span><Mic size={17}/><strong>Micrófono</strong></span><span className={"ps-media-mic-state" + (microphoneEnabled ? " is-on" : "")}><i/>{microphoneEnabled ? (isLocalSpeaking ? "Voz detectada" : "Escuchando") : "Apagado"}</span></div>
                  <DeviceSelect label="Dispositivo de entrada" value={activeAudioInput} devices={audioInputs} fallback="Micrófono predeterminado" loading={devicesLoading}
                    onChange={(deviceId) => onSelectDevice("audioinput", deviceId)}/>
                  <div className="ps-media-mic-meter" aria-label={currentMicrophoneLevel === null ? "Nivel de entrada no disponible" : "Nivel de entrada del micrófono"}>
                    <span style={{ width: currentMicrophoneLevel === null ? "0%" : Math.round(currentMicrophoneLevel * 100) + "%" }}/>
                  </div>
                  <p className="ps-media-inline-note">{!microphoneEnabled ? "Activa el micrófono desde los controles de la reunión para probarlo." : isLocalSpeaking ? "Voz detectada en tiempo real." : currentMicrophoneLevel === null ? "El navegador no expone un nivel de entrada para este micrófono." : "Habla con normalidad para comprobar el nivel de entrada."}</p>
                </div>

                <div className="ps-media-settings-card">
                  <div className="ps-media-field-heading"><strong>Perfil de audio</strong><small>Elige el procesamiento más adecuado para la llamada.</small></div>
                  <div className="ps-media-audio-profiles">
                    <button type="button" className={Object.values(audioProcessing).every(Boolean) ? "is-selected" : ""}
                      onClick={() => applyAudioPreset("voice")} aria-pressed={Object.values(audioProcessing).every(Boolean)}>
                      <AudioLines size={17}/><span><strong>Voz clara</strong><small>Recomendado para reuniones.</small></span>
                    </button>
                    <button type="button" className={Object.values(audioProcessing).every((enabled) => !enabled) ? "is-selected" : ""}
                      onClick={() => applyAudioPreset("original")} aria-pressed={Object.values(audioProcessing).every((enabled) => !enabled)}>
                      <Headphones size={17}/><span><strong>Audio original</strong><small>Sin filtros del navegador.</small></span>
                    </button>
                  </div>
                  {!Object.values(audioProcessing).every(Boolean) && (
                    <p className="ps-media-inline-note is-warning">El audio original puede devolver el sonido de los altavoces al micrófono. Usa auriculares.</p>
                  )}
                  <PreferenceRow title="Cancelación de eco" description="Reduce el retorno del sonido reproducido por tus altavoces." checked={audioProcessing.echoCancellation}
                    onChange={(value) => onAudioProcessingChange({ ...audioProcessing, echoCancellation: value })}/>
                  <PreferenceRow title="Supresión de ruido" description="Filtra ruido constante como ventiladores y teclado, cuando el dispositivo lo admite." checked={audioProcessing.noiseSuppression}
                    onChange={(value) => onAudioProcessingChange({ ...audioProcessing, noiseSuppression: value })}/>
                  <PreferenceRow title="Ganancia automática" description="Compensa las variaciones del nivel de entrada de tu voz." checked={audioProcessing.autoGainControl}
                    onChange={(value) => onAudioProcessingChange({ ...audioProcessing, autoGainControl: value })}/>
                </div>
                <p className="ps-media-settings-footnote">La compatibilidad y el resultado de cada filtro dependen de Chrome, Windows y el hardware de audio.</p>
              </section>
            )}

            {activeTab === "background" && (
              <section className="ps-media-settings-section">
                <div className="ps-media-section-heading"><h3>Fondo y efectos</h3><p>Elige un efecto de cámara o uno de tus escenarios personalizados.</p></div>
                {!canUseCamera && <p className="ps-media-inline-note is-warning">Activa la cámara para aplicar un efecto.</p>}
                {!canUseBackgroundEffects && <p className="ps-media-inline-note">Los escenarios de la colección requieren permiso de sala.</p>}
                <div className="ps-media-effect-toggle-row">
                  <span className="ps-media-effect-toggle-copy">
                    <strong>Eliminar mi fondo</strong>
                    <small>Recorte de persona · fondo negro</small>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    className={"ps-media-effect-switch" + (backgroundMode === "cutout" ? " is-on" : "")}
                    aria-checked={backgroundMode === "cutout"}
                    aria-label="Eliminar mi fondo"
                    disabled={backgroundBusy || !canUseCamera}
                    onClick={() => onBackgroundChange(backgroundMode === "cutout" ? "none" : "cutout")}
                  ><span/></button>
                </div>
                {backgroundBusy && <p className="ps-media-inline-note">Preparando el efecto de cámara…</p>}
                <div className="ps-media-effect-options" role="group" aria-label="Otros efectos de cámara">
                  {backgroundOptions.filter((option) => option.id === "none" || option.id === "blur" || option.id === "blur-strong").map((option) => (
                    <button type="button" key={option.id} className={"ps-media-effect-option" + (backgroundMode === option.id ? " is-selected" : "")}
                      onClick={() => onBackgroundChange(option.id)} disabled={backgroundBusy || (!canUseCamera && option.id !== "none")}
                      aria-pressed={backgroundMode === option.id}>
                      <span><strong>{option.label}</strong><small>{option.detail}</small></span>
                      {backgroundMode === option.id && <i><Check size={14}/></i>}
                    </button>
                  ))}
                </div>
                {backgroundOptions.some((option) => option.image) && canUseBackgroundEffects && (
                  <>
                    <div className="ps-media-section-heading"><h3>Tu colección</h3><p>Escenarios personalizados de cámara</p></div>
                    <div className="ps-media-background-grid">
                      {backgroundOptions.filter((option) => option.image).map((option) => (
                        <button type="button" key={option.id} className={backgroundMode === option.id ? "is-selected" : ""}
                          onClick={() => onBackgroundChange(option.id)} disabled={backgroundBusy || !canUseCamera}
                          aria-pressed={backgroundMode === option.id}>
                          <span className="ps-media-background-image" style={{ backgroundImage: "url(" + option.image + ")" }}>
                            {backgroundMode === option.id && <i><Check size={14}/></i>}
                          </span>
                          <strong>{option.label}</strong>
                          <small>{option.detail}</small>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}

            {activeTab === "stats" && (
              <section className="ps-media-settings-section">
                <div className="ps-media-section-heading"><h3>Estadísticas de conexión</h3><p>Mediciones disponibles de las pistas WebRTC de esta reunión.</p></div>
                <div className="ps-media-stats-grid">
                  <div><span>RTT estimado</span><strong>{formatMetric(stats.rttMs, " ms")}</strong><small>Tiempo de ida y vuelta</small></div>
                  <div><span>Jitter</span><strong>{formatMetric(stats.jitterMs, " ms")}</strong><small>Variación entre paquetes</small></div>
                  <div><span>Paquetes perdidos</span><strong>{stats.packetsLost === null ? "—" : String(stats.packetsLost)}</strong><small>Acumulado de informes disponibles</small></div>
                  <div><span>FPS enviados</span><strong>{formatMetric(stats.framesPerSecond, " fps")}</strong><small>{stats.frameWidth && stats.frameHeight ? stats.frameWidth + " × " + stats.frameHeight : "Resolución pendiente"}</small></div>
                </div>
                <div className="ps-media-settings-card">
                  <div className="ps-media-info-row"><Activity size={18}/><span><strong>Limitación de calidad</strong><small>{stats.qualityLimit === "cpu" ? "La codificación está limitada principalmente por CPU." : stats.qualityLimit === "bandwidth" ? "La calidad está limitada por el ancho de banda disponible." : stats.qualityLimit === "none" ? "No se detecta limitación activa en el codificador." : stats.qualityLimit === "other" ? "El codificador informa otra limitación." : "Sin dato disponible en esta pista."}</small></span></div>
                  <div className="ps-media-info-row"><RefreshCw size={18}/><span><strong>Actualización automática</strong><small>{statsLoading ? "Leyendo métricas…" : stats.sampledAt ? "Última lectura: " + new Date(stats.sampledAt).toLocaleTimeString() : "Esperando estadísticas del transporte."}</small></span></div>
                </div>
                {statsError && <p className="ps-media-inline-note is-warning">{statsError}</p>}
                <p className="ps-media-settings-footnote">Los valores aparecen cuando LiveKit y el navegador proporcionan informes válidos. RTT no es una medición completa del retardo de extremo a extremo.</p>
              </section>
            )}

            {activeTab === "about" && (
              <section className="ps-media-settings-section">
                <div className="ps-media-section-heading"><h3>Acerca de Meetings</h3><p>Audio y vídeo en tiempo real de PeakScore.</p></div>
                <div className="ps-media-settings-card">
                  <div className="ps-media-info-row"><ShieldCheck size={19}/><span><strong>Captura local</strong><small>La cámara y el micrófono se capturan mediante los permisos del navegador.</small></span></div>
                  <div className="ps-media-info-row"><Activity size={19}/><span><strong>Transporte en tiempo real</strong><small>La sala utiliza LiveKit/WebRTC con adaptación de recepción de vídeo y capas dinámicas.</small></span></div>
                  <div className="ps-media-info-row"><Info size={19}/><span><strong>Diagnóstico transparente</strong><small>Las estadísticas muestran únicamente datos que el navegador y la conexión exponen.</small></span></div>
                </div>
              </section>
            )}
          </main>
        </div>
      </section>
    </div>
  );
}
