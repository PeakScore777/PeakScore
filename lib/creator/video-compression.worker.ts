import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  canEncodeAudio,
  canEncodeVideo,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  Quality,
  StreamTarget,
  WebMOutputFormat,
  type StreamTargetChunk,
} from "mediabunny";

type WorkerRequest =
  | { type: "compress"; file: File; maxBytes: number }
  | { type: "cleanup" };
type WorkerResponse =
  | { type: "progress"; progress: number }
  | { type: "complete"; file: File }
  | { type: "error"; message: string }
  | { type: "cleaned" };

type OpfsFileHandle = {
  createWritable: () => Promise<WritableStream<unknown>>;
  getFile: () => Promise<File>;
};
type OpfsDirectoryHandle = {
  getFileHandle: (name: string, options: { create: boolean }) => Promise<OpfsFileHandle>;
  removeEntry: (name: string) => Promise<void>;
  entries?: () => AsyncIterable<[string, OpfsFileHandle]>;
};
type WorkerScope = {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse) => void;
};

const scope = globalThis as unknown as WorkerScope;
const TEMP_PREFIX = "peakscore-creator-video-";
const AUDIO_BITRATE = 96_000;
const MIN_VIDEO_BITRATE = 750_000;
let tempDirectory: OpfsDirectoryHandle | null = null;
let tempName: string | null = null;

async function getOpfsDirectory(): Promise<OpfsDirectoryHandle | null> {
  const storage = navigator.storage as unknown as { getDirectory?: () => Promise<OpfsDirectoryHandle> };
  if (!storage.getDirectory) return null;
  try {
    return await storage.getDirectory();
  } catch {
    return null;
  }
}

async function cleanupStaleFiles(directory: OpfsDirectoryHandle): Promise<void> {
  if (!directory.entries) return;
  const staleBefore = Date.now() - 24 * 60 * 60 * 1000;
  try {
    for await (const [name, handle] of directory.entries()) {
      if (!name.startsWith(TEMP_PREFIX)) continue;
      try {
        const file = await handle.getFile();
        if (file.lastModified < staleBefore) await directory.removeEntry(name);
      } catch {
        await directory.removeEntry(name).catch(() => undefined);
      }
    }
  } catch {
    // Temporary-file cleanup is best effort; it must not block a valid upload.
  }
}

async function cleanupTemporaryFile(): Promise<void> {
  if (tempDirectory && tempName) await tempDirectory.removeEntry(tempName).catch(() => undefined);
  tempDirectory = null;
  tempName = null;
}

async function compress(file: File, maxBytes: number): Promise<void> {
  if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined") {
    throw new Error("Este navegador no tiene WebCodecs para optimizar el video. Actualiza Chrome, Edge o Firefox.");
  }
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file, { maxCacheSize: 8 * 1024 * 1024 }) });

  try {
    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) throw new Error("No se encontró una pista de video válida en el archivo.");
    if (!(await videoTrack.canDecode())) {
      throw new Error("El navegador no puede decodificar este video. Exporta el original como MP4 H.264 o WebM VP8/VP9.");
    }
    const audioTrack = await input.getPrimaryAudioTrack();
    if (audioTrack && !(await audioTrack.canDecode())) {
      throw new Error("El audio usa un formato que este navegador no puede procesar. Exporta el audio como AAC u Opus.");
    }
    const duration = await input.computeDuration();
    if (!Number.isFinite(duration) || duration <= 0) throw new Error("No se pudo determinar la duración del video.");

    const sourceWidth = await videoTrack.getDisplayWidth();
    const sourceHeight = await videoTrack.getDisplayHeight();
    if (!sourceWidth || !sourceHeight) throw new Error("No se pudieron leer las dimensiones del video.");
    const longEdge = Math.min(1280, Math.max(sourceWidth, sourceHeight));
    const resizeOption = sourceWidth >= sourceHeight ? { width: longEdge } : { height: longEdge };
    const targetWidth = sourceWidth >= sourceHeight ? longEdge : Math.round((sourceWidth / sourceHeight) * longEdge);
    const targetHeight = sourceWidth >= sourceHeight ? Math.round((sourceHeight / sourceWidth) * longEdge) : longEdge;

    const totalBitrateBudget = Math.floor((maxBytes * 8 * 0.86) / duration);
    const videoBitrate = Math.min(3_500_000, totalBitrateBudget - (audioTrack ? AUDIO_BITRATE : 0));
    if (videoBitrate < MIN_VIDEO_BITRATE) {
      const minutes = Math.max(1, Math.round(duration / 60));
      throw new Error(`Este video dura aproximadamente ${minutes} min. El límite actual no permite comprimirlo conservando texto y gráficos legibles. Tras activar Supabase Pro y ampliar el límite de Creator podrás subir clases largas con mejor calidad.`);
    }

    const encoderOptions = { width: targetWidth, height: targetHeight, frameRate: 30, bitrate: videoBitrate, hardwareAcceleration: "prefer-hardware" as const };
    const mp4Video = await canEncodeVideo("avc", encoderOptions);
    const mp4Audio = !audioTrack || await canEncodeAudio("aac", {
      numberOfChannels: 2, sampleRate: 48_000, quality: new Quality({ bitrate: AUDIO_BITRATE }),
    });

    let format: Mp4OutputFormat | WebMOutputFormat;
    let codec: "avc" | "vp9" | "vp8";
    let audioCodec: "aac" | "opus";
    let extension: "mp4" | "webm";
    let mimeType: "video/mp4" | "video/webm";

    if (mp4Video && mp4Audio) {
      format = new Mp4OutputFormat();
      codec = "avc";
      audioCodec = "aac";
      extension = "mp4";
      mimeType = "video/mp4";
    } else {
      const vp9 = await canEncodeVideo("vp9", encoderOptions);
      const vp8 = vp9 ? false : await canEncodeVideo("vp8", encoderOptions);
      const opus = !audioTrack || await canEncodeAudio("opus", {
        numberOfChannels: 2, sampleRate: 48_000, quality: new Quality({ bitrate: AUDIO_BITRATE }),
      });
      if ((!vp9 && !vp8) || !opus) {
        throw new Error("Este navegador no dispone de un codificador compatible para conservar el video y su audio. Prueba con Chrome o Edge actualizado.");
      }
      format = new WebMOutputFormat();
      codec = vp9 ? "vp9" : "vp8";
      audioCodec = "opus";
      extension = "webm";
      mimeType = "video/webm";
    }

    const directory = await getOpfsDirectory();
    let output: Output;
    let opfsHandle: OpfsFileHandle | null = null;
    let bufferTarget: BufferTarget | null = null;

    if (directory) {
      await cleanupStaleFiles(directory);
      const name = TEMP_PREFIX + crypto.randomUUID() + "." + extension;
      opfsHandle = await directory.getFileHandle(name, { create: true });
      // Register the temp path immediately so every later failure can clean it up.
      tempDirectory = directory;
      tempName = name;
      const writable = await opfsHandle.createWritable();
      output = new Output({
        format,
        target: new StreamTarget(writable as unknown as WritableStream<StreamTargetChunk>, { chunked: true, chunkSize: 4 * 1024 * 1024 }),
      });
    } else {
      if (maxBytes > 90 * 1024 * 1024) {
        throw new Error("Este navegador no ofrece almacenamiento temporal para comprimir videos grandes. Actualiza el navegador o utiliza Chrome/Edge.");
      }
      bufferTarget = new BufferTarget();
      output = new Output({ format, target: bufferTarget });
    }

    const conversion = await Conversion.init({
      input, output, tracks: "primary",
      video: { ...resizeOption, codec, frameRate: 30, bitrate: videoBitrate, hardwareAcceleration: "prefer-hardware", keyFrameInterval: 4 },
      audio: audioTrack
        ? { codec: audioCodec, numberOfChannels: 2, sampleRate: 48_000, quality: new Quality({ bitrate: AUDIO_BITRATE }) }
        : { discard: true },
    });
    if (!conversion.isValid) throw new Error("El formato del video no pudo convertirse sin perder una pista necesaria.");
    conversion.onProgress = (progress) => scope.postMessage({ type: "progress", progress });
    await conversion.execute();

    const outputBlob = opfsHandle
      ? await opfsHandle.getFile()
      : new Blob([bufferTarget?.buffer ?? new ArrayBuffer(0)], { type: mimeType });
    if (outputBlob.size <= 0 || outputBlob.size > maxBytes) {
      throw new Error("La conversión no alcanzó el tamaño máximo sin comprometer la calidad. Amplía el límite de Creator y vuelve a intentarlo.");
    }

    const baseName = file.name.replace(/\.[^.]+$/, "").slice(0, 120) || "clase";
    const optimizedFile = new File([outputBlob], `${baseName}-optimizado.${extension}`, { type: mimeType, lastModified: Date.now() });
    scope.postMessage({ type: "complete", file: optimizedFile });
  } finally {
    input.dispose();
  }
}

scope.onmessage = (event) => {
  if (event.data.type === "cleanup") {
    void cleanupTemporaryFile().finally(() => scope.postMessage({ type: "cleaned" }));
    return;
  }
  void compress(event.data.file, event.data.maxBytes).catch(async (error: unknown) => {
    await cleanupTemporaryFile();
    scope.postMessage({ type: "error", message: error instanceof Error ? error.message : "No se pudo optimizar el video." });
  });
};
