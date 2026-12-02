"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import {
  ConnectionState,
  Room,
  RoomEvent,
  Track,
  VideoPresets,
  type Participant,
} from "livekit-client";
import {
  Camera,
  CameraOff,
  Headphones,
  LoaderCircle,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Radio,
  ShieldCheck,
  Signal,
  Volume2,
} from "lucide-react";

type MeetingChannelType = "voice" | "stage";
type JoinPayload = {
  success: boolean;
  error?: string;
  url?: string;
  token?: string;
  roomName?: string;
  channel?: { id: string; name: string; type: MeetingChannelType };
  permissions?: {
    canSpeak: boolean;
    canUseCamera: boolean;
    canShareScreen: boolean;
    isStageSpeaker: boolean;
  };
  capacity?: { maxParticipants: number };
};
type Props = {
  channelId: string;
  channelType: MeetingChannelType;
  ownDisplayName: string;
  ownAvatarUrl: string | null;
  onOpenOwnProfile: () => void;
};
type PublishedTrack = {
  id: string;
  track: Track;
  source: Track.Source;
  participant: Participant;
  isLocal: boolean;
};

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "PS";
}

function VideoSurface({ track, muted = false }: { track: Track; muted?: boolean }) {
  const elementRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    track.attach(element);
    return () => { track.detach(element); };
  }, [track]);
  return <video ref={elementRef} autoPlay playsInline muted={muted} className="ps-meetings-video-surface"/>;
}

function AudioSurface({ track }: { track: Track }) {
  const elementRef = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    track.attach(element);
    void element.play().catch(() => undefined);
    return () => { track.detach(element); };
  }, [track]);
  return <audio ref={elementRef} autoPlay className="ps-meetings-audio-surface"/>;
}

function participantAvatarUrl(participant: Participant): string | null {
  if (!participant.metadata) return null;
  try {
    const metadata = JSON.parse(participant.metadata) as { avatarUrl?: unknown };
    return typeof metadata.avatarUrl === "string" && metadata.avatarUrl.trim()
      ? metadata.avatarUrl.trim()
      : null;
  } catch {
    return null;
  }
}

function ParticipantAvatar({ name, speaking = false, avatarUrl }: { name: string; speaking?: boolean; avatarUrl?: string | null }) {
  return (
    <div className={"ps-meetings-avatar" + (speaking ? " is-speaking" : "")} aria-label={name}>
      {avatarUrl
        ? <Image src={avatarUrl} alt="" width={80} height={80} unoptimized/>
        : <span>{initials(name)}</span>}
    </div>
  );
}

export default function CommunityMeetingRoom({
  channelId,
  channelType,
  ownDisplayName,
  ownAvatarUrl,
  onOpenOwnProfile,
}: Props) {
  const [room, setRoom] = useState<Room | null>(null);
  const roomRef = useRef<Room | null>(null);
  const [permissions, setPermissions] = useState<JoinPayload["permissions"]>(undefined);
  const [status, setStatus] = useState<"idle" | "connecting" | "connected" | "reconnecting">("idle");
  const [error, setError] = useState("");
  const [, setRoomRevision] = useState(0);
  const [audioUnlocked, setAudioUnlocked] = useState(true);
  const [busyControl, setBusyControl] = useState<"mic" | "camera" | "screen" | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const meetingShellRef = useRef<HTMLElement | null>(null);
  const [sidebarMount, setSidebarMount] = useState<HTMLElement | null>(null);
  const [accountMount, setAccountMount] = useState<HTMLElement | null>(null);

  const mountedRef = useRef(true);
  const connectAttemptRef = useRef(0);
  const connectionInFlightRef = useRef(false);
  const previousChannelIdRef = useRef(channelId);

  useEffect(() => {
    const activeChannelButton = document.querySelector<HTMLButtonElement>(
      ".community-channel-row > .community-nav-active[aria-current='page']",
    );
    const channelRow = activeChannelButton?.closest(".community-channel-row");
    if (!channelRow) return;
    const mount = document.createElement("div");
    mount.className = "ps-meetings-sidebar-presence-mount";
    channelRow.insertAdjacentElement("afterend", mount);
    setSidebarMount(mount);
    return () => mount.remove();
  }, [channelId]);

  useEffect(() => {
    const sidebar = document.querySelector<HTMLElement>(".community-page .community-sidebar");
    if (!sidebar) return;
    const mount = document.createElement("div");
    mount.className = "ps-meetings-account-mount";
    sidebar.appendChild(mount);
    setAccountMount(mount);
    return () => mount.remove();
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      connectAttemptRef.current += 1;
      connectionInFlightRef.current = false;
      const currentRoom = roomRef.current;
      roomRef.current = null;
      if (currentRoom) void currentRoom.disconnect();
    };
  }, []);

  const refreshRoom = useCallback(() => {
    if (mountedRef.current) setRoomRevision((value) => value + 1);
  }, []);

  const connect = useCallback(async () => {
    if (status === "connecting" || roomRef.current || connectionInFlightRef.current) return;
    connectionInFlightRef.current = true;
    const attemptId = ++connectAttemptRef.current;
    const isCurrentAttempt = () =>
      mountedRef.current && connectAttemptRef.current === attemptId;
    let connectingRoom: Room | null = null;
    setStatus("connecting");
    setError("");

    try {
      const response = await fetch("/api/community/meetings/token", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel_id: channelId }),
      });
      const payload = await response.json().catch(() => null) as JoinPayload | null;
      if (!response.ok || !payload?.success || !payload.url || !payload.token || !payload.permissions) {
        throw new Error(payload?.error ?? "No se pudo preparar la conexión.");
      }
      if (!isCurrentAttempt()) return;

      connectingRoom = new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: { resolution: VideoPresets.h720.resolution },
        audioCaptureDefaults: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      roomRef.current = connectingRoom;
      const activeRoom = connectingRoom;
      const handleDisconnected = () => {
        if (roomRef.current !== activeRoom) return;
        roomRef.current = null;
        if (mountedRef.current) {
          setRoom(null);
          setPermissions(undefined);
          setStatus("idle");
          refreshRoom();
        }
      };
      activeRoom
        .on(RoomEvent.TrackSubscribed, refreshRoom)
        .on(RoomEvent.TrackUnsubscribed, refreshRoom)
        .on(RoomEvent.TrackPublished, refreshRoom)
        .on(RoomEvent.TrackUnpublished, refreshRoom)
        .on(RoomEvent.LocalTrackPublished, refreshRoom)
        .on(RoomEvent.LocalTrackUnpublished, refreshRoom)
        .on(RoomEvent.ParticipantConnected, refreshRoom)
        .on(RoomEvent.ParticipantDisconnected, refreshRoom)
        .on(RoomEvent.ActiveSpeakersChanged, refreshRoom)
        .on(RoomEvent.ConnectionQualityChanged, refreshRoom)
        .on(RoomEvent.ConnectionStateChanged, (connectionState) => {
          if (!isCurrentAttempt()) return;
          if (connectionState === ConnectionState.Reconnecting) setStatus("reconnecting");
          else if (connectionState === ConnectionState.Connected) setStatus("connected");
          refreshRoom();
        })
        .on(RoomEvent.Disconnected, handleDisconnected);

      await activeRoom.prepareConnection(payload.url, payload.token);
      if (!isCurrentAttempt() || roomRef.current !== activeRoom) {
        await activeRoom.disconnect().catch(() => undefined);
        return;
      }

      await activeRoom.connect(payload.url, payload.token, { autoSubscribe: true });
      if (!isCurrentAttempt() || roomRef.current !== activeRoom) {
        await activeRoom.disconnect().catch(() => undefined);
        return;
      }

      setRoom(activeRoom);
      setPermissions(payload.permissions);
      setStatus("connected");
      setAudioUnlocked(false);
      refreshRoom();
    } catch (cause) {
      if (connectingRoom) {
        if (roomRef.current === connectingRoom) roomRef.current = null;
        await connectingRoom.disconnect().catch(() => undefined);
      }
      if (isCurrentAttempt()) {
        setStatus("idle");
        setError(cause instanceof Error ? cause.message : "No se pudo conectar a la reunión.");
      }
    } finally {
      if (connectAttemptRef.current === attemptId) {
        connectionInFlightRef.current = false;
      }
    }
  }, [channelId, refreshRoom, status]);

  const disconnect = useCallback(async () => {
    connectAttemptRef.current += 1;
    connectionInFlightRef.current = false;
    const currentRoom = roomRef.current;
    roomRef.current = null;
    setRoom(null);
    setPermissions(undefined);
    setStatus("idle");
    setBusyControl(null);
    if (currentRoom) await currentRoom.disconnect();
  }, []);

  useEffect(() => {
    if (previousChannelIdRef.current === channelId) return;
    previousChannelIdRef.current = channelId;
    void disconnect();
  }, [channelId, disconnect]);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  // Room events bump the refresh state above. Read LiveKit's mutable participant
  // collections directly on each render instead of memoizing against a force-refresh
  // counter that the memo callback does not otherwise consume.
  const participants = room
    ? [room.localParticipant, ...Array.from(room.remoteParticipants.values())]
    : [];

  const publishedTracks: PublishedTrack[] = participants.flatMap((participant) =>
    participant.getTrackPublications().flatMap((publication) => {
      const track = publication.track;
      if (!track) return [];
      return [{
        id: publication.trackSid,
        track,
        source: publication.source,
        participant,
        isLocal: participant.isLocal,
      }];
    }),
  );

  const screenShare = publishedTracks.find((item) => item.source === Track.Source.ScreenShare && item.track.kind === Track.Kind.Video);
  const cameraTracks = publishedTracks.filter((item) => item.source === Track.Source.Camera && item.track.kind === Track.Kind.Video);
  const remoteAudioTracks = publishedTracks.filter((item) => !item.isLocal && item.track.kind === Track.Kind.Audio);

  const toggleMicrophone = useCallback(async () => {
    if (!room || !permissions?.canSpeak || busyControl) return;
    setBusyControl("mic");
    try {
      await room.localParticipant.setMicrophoneEnabled(!room.localParticipant.isMicrophoneEnabled, {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      });
      refreshRoom();
    } catch {
      setError("No se pudo activar el micrófono. Revisa el permiso del navegador y el dispositivo seleccionado.");
    } finally {
      setBusyControl(null);
    }
  }, [room, permissions?.canSpeak, busyControl, refreshRoom]);

  const toggleCamera = useCallback(async () => {
    if (!room || !permissions?.canUseCamera || busyControl) return;
    setBusyControl("camera");
    try {
      await room.localParticipant.setCameraEnabled(!room.localParticipant.isCameraEnabled);
      refreshRoom();
    } catch {
      setError("No se pudo activar la cámara. Revisa el permiso del navegador.");
    } finally {
      setBusyControl(null);
    }
  }, [room, permissions?.canUseCamera, busyControl, refreshRoom]);

  const toggleScreenShare = useCallback(async () => {
    if (!room || !permissions?.canShareScreen || busyControl) return;
    setBusyControl("screen");
    try {
      await room.localParticipant.setScreenShareEnabled(!room.localParticipant.isScreenShareEnabled, { audio: true });
      refreshRoom();
    } catch {
      setError("No se pudo compartir la pantalla. Comprueba los permisos del navegador y vuelve a intentarlo.");
    } finally {
      setBusyControl(null);
    }
  }, [room, permissions?.canShareScreen, busyControl, refreshRoom]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await meetingShellRef.current?.requestFullscreen();
    } catch {
      setError("No se pudo activar pantalla completa en este navegador.");
    }
  }, []);

  const microphoneEnabled = room?.localParticipant.isMicrophoneEnabled ?? false;
  const cameraEnabled = room?.localParticipant.isCameraEnabled ?? false;
  const screenShareEnabled = room?.localParticipant.isScreenShareEnabled ?? false;
  const isStage = channelType === "stage";
  const canSpeak = permissions?.canSpeak === true;

  return (
    <>
    <section ref={meetingShellRef} className={"ps-meetings-room" + (isStage ? " is-stage" : " is-voice")} aria-label={isStage ? "Escenario de reunión" : "Sala de voz"}>
      {error && <p className="ps-meetings-error" role="alert">{error}</p>}

      {status !== "connected" && status !== "reconnecting" ? (
        <div className="ps-meetings-lobby">
          <div className="ps-meetings-lobby-card">
            <div className="ps-meetings-lobby-icon">{isStage ? <Radio size={30}/> : <Headphones size={30}/>}</div>
            <h3>{isStage ? "Entrar al escenario" : "Conectarte a la sala"}</h3>
            <p>{isStage
              ? "Únete como audiencia. Tu micrófono permanecerá cerrado hasta que tengas permiso para hablar."
              : "Entra para escuchar. El micrófono y la cámara empiezan apagados; podrás activarlos cuando quieras."}</p>
            <div className="ps-meetings-lobby-rules">
              <span><ShieldCheck size={14}/> Permisos verificados por PeakScore</span>
              <span><Signal size={14}/> Calidad adaptativa</span>
              {permissions?.canShareScreen && <span><MonitorUp size={14}/> Tu rol puede iniciar una transmisión</span>}
            </div>
            <button type="button" className="ps-meetings-primary" onClick={() => void connect()} disabled={status === "connecting"}>
              {status === "connecting" ? <><LoaderCircle size={17} className="ps-meetings-spinner"/> Conectando…</> : "Entrar a la reunión"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="ps-meetings-content">
            <div className="ps-meetings-stage">
              {screenShare ? (
                <div className="ps-meetings-screen-share">
                  <VideoSurface track={screenShare.track} muted={screenShare.isLocal}/>
                  <span className="ps-meetings-stream-label"><MonitorUp size={13}/> Pantalla de {screenShare.participant.name || "Participante"}</span>
                </div>
              ) : (
                <div className="ps-meetings-participant-grid">
                  {participants.map((participant) => {
                    const cameraTrack = cameraTracks.find((item) => item.participant.identity === participant.identity);
                    return (
                      <article className={"ps-meetings-camera-tile" + (participant.isSpeaking ? " is-speaking" : "")} key={participant.identity}>
                        {cameraTrack ? (
                          <VideoSurface track={cameraTrack.track} muted={cameraTrack.isLocal}/>
                        ) : (
                          <div className="ps-meetings-participant-placeholder">
                            <ParticipantAvatar
                              name={participant.name || participant.identity}
                              speaking={participant.isSpeaking}
                              avatarUrl={participant.isLocal ? ownAvatarUrl : participantAvatarUrl(participant)}
                            />
                          </div>
                        )}
                        <span>{participant.name || participant.identity}{participant.isLocal ? " · Tú" : participant.isSpeaking ? " · Hablando" : ""}</span>
                      </article>
                    );
                  })}
                </div>
              )}
              {cameraTracks.length > 0 && screenShare && (
                <div className="ps-meetings-mini-grid">
                  {cameraTracks.map((item) => (
                    <article className="ps-meetings-mini-tile" key={item.id}>
                      <VideoSurface track={item.track} muted={item.isLocal}/>
                      <span>{item.participant.name || item.participant.identity}</span>
                    </article>
                  ))}
                </div>
              )}
              {!screenShare && participants.length === 0 && (
                <div className="ps-meetings-empty-stage">
                  <div className="ps-meetings-empty-orbit"><Volume2 size={30}/></div>
                  <h3>{isStage ? "Escenario abierto" : "Estás conectado"}</h3>
                  <p>Esperando a los demás participantes.</p>
                </div>
              )}
            </div>


          </div>

          <div className="ps-meetings-controlbar">
            <div className="ps-meetings-controls">
              <div className="ps-meetings-control-group">
                <button type="button" className={"ps-meetings-control" + (microphoneEnabled ? " is-active" : "")}
                  onClick={() => void toggleMicrophone()} disabled={!canSpeak || busyControl !== null}
                  aria-label={microphoneEnabled ? "Silenciar micrófono" : "Activar micrófono"} title={canSpeak ? "Micrófono" : "Necesitas permiso de ponente"}>
                  {busyControl === "mic" ? <LoaderCircle size={19} className="ps-meetings-spinner"/> : microphoneEnabled ? <Mic size={19}/> : <MicOff size={19}/>}
                </button>
                <small>{microphoneEnabled ? "Silenciar" : "Activar audio"}</small>
              </div>

              <div className="ps-meetings-control-group">
                <button type="button" className={"ps-meetings-control" + (cameraEnabled ? " is-active" : "")}
                  onClick={() => void toggleCamera()} disabled={!permissions?.canUseCamera || busyControl !== null}
                  aria-label={cameraEnabled ? "Apagar cámara" : "Encender cámara"} title="Cámara">
                  {busyControl === "camera" ? <LoaderCircle size={19} className="ps-meetings-spinner"/> : cameraEnabled ? <Camera size={19}/> : <CameraOff size={19}/>}
                </button>
                <small>{cameraEnabled ? "Detener video" : "Iniciar video"}</small>
              </div>

              {permissions?.canShareScreen && (
                <div className="ps-meetings-control-group">
                  <button type="button" className={"ps-meetings-control" + (screenShareEnabled ? " is-active is-sharing" : "")}
                    onClick={() => void toggleScreenShare()} disabled={busyControl !== null}
                    aria-label={screenShareEnabled ? "Dejar de compartir pantalla" : "Compartir pantalla"} title="Compartir pantalla">
                    {busyControl === "screen" ? <LoaderCircle size={19} className="ps-meetings-spinner"/> : <MonitorUp size={19}/>}
                  </button>
                  <small>{screenShareEnabled ? "Dejar de compartir" : "Compartir"}</small>
                </div>
              )}

              <div className="ps-meetings-control-group ps-meetings-more-wrap">
                <button type="button" className={"ps-meetings-control" + (moreMenuOpen ? " is-active" : "")}
                  onClick={() => setMoreMenuOpen((open) => !open)}
                  aria-label="Más opciones de reunión" aria-expanded={moreMenuOpen} title="Más opciones">
                  <MoreHorizontal size={20}/>
                </button>
                <small>Más</small>
                {moreMenuOpen && (
                  <div className="ps-meetings-more-menu" role="menu">
                    <button type="button" role="menuitem" onClick={() => { void toggleFullscreen(); setMoreMenuOpen(false); }}>
                      {isFullscreen ? <Minimize2 size={15}/> : <Maximize2 size={15}/>}
                      {isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
                    </button>
                    {!audioUnlocked && (
                      <button type="button" role="menuitem" onClick={() => {
                        void room?.startAudio().then(() => setAudioUnlocked(true)).catch(() => undefined);
                        setMoreMenuOpen(false);
                      }}>
                        <Volume2 size={15}/>Activar audio de la reunión
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="ps-meetings-control-group">
                <button type="button" className="ps-meetings-control ps-meetings-leave" onClick={() => void disconnect()} aria-label="Salir de la reunión" title="Salir de la reunión">
                  <PhoneOff size={19}/>
                </button>
                <small>Salir</small>
              </div>
            </div>

            <div className="ps-meetings-control-extra">
              <span><Signal size={14}/> Calidad adaptativa</span>
            </div>
          </div>
          <div className="ps-meetings-audio-renderers" aria-hidden="true">
            {remoteAudioTracks.map((item) => <AudioSurface key={item.id} track={item.track}/>)}
          </div>
        </>
      )}
    </section>
    {accountMount && createPortal(
      <footer className="ps-meetings-account-dock" aria-label="Tu perfil">
        <button type="button" className="ps-meetings-account-button" onClick={onOpenOwnProfile} aria-label={"Abrir perfil de " + ownDisplayName}>
          <span className="ps-meetings-account-avatar">
            {ownAvatarUrl
              ? <Image src={ownAvatarUrl} alt="" width={40} height={40} unoptimized/>
              : <span>{initials(ownDisplayName)}</span>}
            <i aria-label="Conectado"/>
          </span>
          <span className="ps-meetings-account-copy">
            <strong>{ownDisplayName}</strong>
            <small>{status === "connected" ? "Voz conectada" : status === "reconnecting" ? "Reconectando voz" : status === "connecting" ? "Conectando…" : "Perfil PeakScore"}</small>
          </span>
        </button>
      </footer>,
      accountMount,
    )}
    {sidebarMount && status !== "idle" && createPortal(
      <div className="ps-meetings-sidebar-presence" aria-label="Participantes conectados a este canal">
        <div className="ps-meetings-sidebar-presence-heading">
          <span className={"ps-meetings-sidebar-presence-dot" + (status === "connected" ? " is-connected" : "")}/>
          <span>{status === "connecting" ? "Conectando…" : status === "reconnecting" ? "Reconectando…" : "Voz conectada"}</span>
          <small>{participants.length}</small>
        </div>
        {participants.map((participant) => (
          <div className="ps-meetings-sidebar-participant" key={participant.identity}>
            <ParticipantAvatar
              name={participant.name || participant.identity}
              speaking={participant.isSpeaking}
              avatarUrl={participant.isLocal ? ownAvatarUrl : participantAvatarUrl(participant)}
            />
            <span className="ps-meetings-sidebar-participant-name">
              <strong>{participant.name || "Miembro"}</strong>
              <small>{participant.isLocal ? "Tú" : participant.isSpeaking ? "Hablando" : "Conectado"}</small>
            </span>
            {participant.isSpeaking && <span className="ps-meetings-sidebar-speaking" aria-label="Está hablando"/>}
          </div>
        ))}
      </div>,
      sidebarMount,
    )}
    </>
  );
}
