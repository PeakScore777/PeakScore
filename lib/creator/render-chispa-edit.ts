export type ChispaFilter = "original" | "contrast" | "warm" | "mono" | "vivid";
export type ChispaTextPosition = "top" | "center" | "bottom";

const FILTERS: Record<ChispaFilter, string> = {
  original: "none",
  contrast: "contrast(1.16) saturate(1.08)",
  warm: "saturate(1.18) sepia(.16) hue-rotate(-7deg)",
  mono: "grayscale(1) contrast(1.08)",
  vivid: "saturate(1.32) contrast(1.08)",
};

type RenderOptions = {
  source: File;
  startSeconds: number;
  endSeconds: number;
  filter: ChispaFilter;
  overlayText: string;
  textPosition: ChispaTextPosition;
  onProgress?: (progress: number) => void;
};

function waitForMediaEvent(video: HTMLVideoElement, eventName: string, timeoutMs = 15000) {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("El video tardó demasiado en prepararse para editar."));
    }, timeoutMs);
    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener(eventName, onReady);
      video.removeEventListener("error", onError);
    };
    const onReady = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error("No se pudo decodificar el video en este dispositivo.")); };
    video.addEventListener(eventName, onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
  });
}

function seekVideoTo(video: HTMLVideoElement, time: number) {
  return new Promise<void>((resolve, reject) => {
    let settled = false;
    const timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("No se pudo ubicar el punto de inicio del recorte."));
    }, 15000);
    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
    const onSeeked = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("No se pudo preparar el recorte del video."));
    };
    video.addEventListener("seeked", onSeeked, { once: true });
    video.addEventListener("error", onError, { once: true });
    video.currentTime = time;
    if (!video.seeking && Math.abs(video.currentTime - time) < 0.05) onSeeked();
  });
}

function drawOverlayText(
  context: CanvasRenderingContext2D,
  value: string,
  position: ChispaTextPosition,
  width: number,
  height: number,
) {
  const text = value.trim().slice(0, 90);
  if (!text) return;

  const fontSize = 54;
  const maxWidth = width - 100;
  context.save();
  context.font = "800 " + fontSize + "px system-ui, -apple-system, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = 7;
  context.strokeStyle = "rgba(0,0,0,.62)";
  context.fillStyle = "#ffffff";
  context.shadowColor = "rgba(0,0,0,.55)";
  context.shadowBlur = 10;
  context.shadowOffsetY = 3;

  const words = text.split(/\\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? line + " " + word : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);

  const visibleLines = lines.slice(0, 3);
  const lineHeight = fontSize * 1.18;
  const blockHeight = visibleLines.length * lineHeight;
  const centerY = position === "top"
    ? height * 0.18 + blockHeight / 2
    : position === "center"
      ? height * 0.5
      : height * 0.78 - blockHeight / 2;

  visibleLines.forEach((item, index) => {
    const y = centerY - blockHeight / 2 + lineHeight * index + lineHeight / 2;
    context.strokeText(item, width / 2, y, maxWidth);
    context.fillText(item, width / 2, y, maxWidth);
  });
  context.restore();
}

export async function renderEditedChispaVideo(options: RenderOptions): Promise<File> {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    throw new Error("Este navegador no permite exportar la edición de video. Actualiza el navegador e inténtalo de nuevo.");
  }
  if (typeof HTMLCanvasElement.prototype.captureStream !== "function") {
    throw new Error("Este navegador no permite procesar el video editado. Prueba con una versión reciente de Chrome, Edge o Safari.");
  }

  const startSeconds = Math.max(0, options.startSeconds);
  const endSeconds = Math.min(options.endSeconds, 90);
  if (!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || endSeconds - startSeconds < 1) {
    throw new Error("Selecciona un fragmento de al menos un segundo.");
  }

  const supportedTypes = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  const mimeType = supportedTypes.find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType) {
    throw new Error("Este navegador no tiene un formato de exportación compatible para Chispas.");
  }

  const sourceUrl = URL.createObjectURL(options.source);
  const video = document.createElement("video");
  video.src = sourceUrl;
  video.preload = "auto";
  video.playsInline = true;
  video.muted = false;
  video.volume = 1;

  let audioContext: AudioContext | null = null;
  let canvasStream: MediaStream | null = null;
  let audioStream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let animationFrame = 0;
  let timeoutId = 0;

  try {
    video.load();
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
      await waitForMediaEvent(video, "loadedmetadata");
    }
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await waitForMediaEvent(video, "loadeddata");
    }
    if (!video.videoWidth || !video.videoHeight) {
      throw new Error("No se pudieron leer las dimensiones del video.");
    }

    const width = 720;
    const height = 1280;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("No se pudo iniciar el editor de video.");

    canvasStream = canvas.captureStream(30);

    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) {
      throw new Error("Este navegador no permite conservar el audio original al exportar.");
    }
    audioContext = new AudioContextConstructor();
    const sourceNode = audioContext.createMediaElementSource(video);
    const destination = audioContext.createMediaStreamDestination();
    sourceNode.connect(destination);
    audioStream = destination.stream;

    const outputStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioStream.getAudioTracks(),
    ]);

    recorder = new MediaRecorder(outputStream, {
      mimeType,
      videoBitsPerSecond: 5_000_000,
      audioBitsPerSecond: 128_000,
    });
    const chunks: BlobPart[] = [];
    const result = new Promise<File>((resolve, reject) => {
      recorder!.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder!.onerror = () => reject(new Error("La exportación se interrumpió. Vuelve a intentarlo."));
      recorder!.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        if (!blob.size) {
          reject(new Error("El editor no pudo generar el video final."));
          return;
        }
        const extension = mimeType.includes("mp4") ? "mp4" : "webm";
        resolve(new File([blob], "chispa-editada." + extension, { type: mimeType.split(";")[0] }));
      };
    });

    await audioContext.resume();
    await seekVideoTo(video, startSeconds);

    const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
    const drawWidth = video.videoWidth * scale;
    const drawHeight = video.videoHeight * scale;
    const offsetX = (width - drawWidth) / 2;
    const offsetY = (height - drawHeight) / 2;
    const filter = FILTERS[options.filter];

    const drawFrame = () => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        context.save();
        context.fillStyle = "#000000";
        context.fillRect(0, 0, width, height);
        context.filter = filter;
        context.drawImage(video, offsetX, offsetY, drawWidth, drawHeight);
        context.filter = "none";
        drawOverlayText(context, options.overlayText, options.textPosition, width, height);
        context.restore();
      }
      if (recorder?.state === "recording") {
        options.onProgress?.(Math.min(1, Math.max(0, (video.currentTime - startSeconds) / (endSeconds - startSeconds))));
        animationFrame = window.requestAnimationFrame(drawFrame);
      }
    };

    context.fillStyle = "#000000";
    context.fillRect(0, 0, width, height);
    drawFrame();
    recorder.start(500);
    animationFrame = window.requestAnimationFrame(drawFrame);
    await video.play();

    const stopped = new Promise<void>((resolve, reject) => {
      video.ontimeupdate = () => {
        if (video.currentTime >= endSeconds && recorder?.state === "recording") {
          video.pause();
          recorder.stop();
          resolve();
        }
      };
      video.onerror = () => reject(new Error("El video dejó de reproducirse durante la exportación."));
      timeoutId = window.setTimeout(() => {
        if (recorder?.state === "recording") recorder.stop();
        reject(new Error("La exportación tardó demasiado. Prueba con un fragmento más corto."));
      }, Math.max(20000, (endSeconds - startSeconds) * 3000));
    });

    const [, , outputFile] = await Promise.all([video.play(), stopped, result]);
    options.onProgress?.(1);
    return outputFile;
  } finally {
    window.clearTimeout(timeoutId);
    window.cancelAnimationFrame(animationFrame);
    video.pause();
    if (recorder?.state === "recording") recorder.stop();
    video.ontimeupdate = null;
    video.removeAttribute("src");
    video.load();
    recorder?.stream.getTracks().forEach((track) => track.stop());
    canvasStream?.getTracks().forEach((track) => track.stop());
    audioStream?.getTracks().forEach((track) => track.stop());
    if (audioContext && audioContext.state !== "closed") await audioContext.close().catch(() => undefined);
    URL.revokeObjectURL(sourceUrl);
  }
}
