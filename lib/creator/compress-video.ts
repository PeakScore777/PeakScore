"use client";

export const CREATOR_VIDEO_SOURCE_LIMIT_BYTES = 1024 * 1024 * 1024;
export const CREATOR_VIDEO_LIMIT_BYTES = (() => {
  const configured = Number(process.env.NEXT_PUBLIC_CREATOR_VIDEO_MAX_MB ?? 45);
  const safeValue = Number.isFinite(configured) ? configured : 45;
  return Math.round(Math.min(450, Math.max(15, safeValue)) * 1024 * 1024);
})();

type WorkerResponse =
  | { type: "progress"; progress: number }
  | { type: "complete"; file: File }
  | { type: "error"; message: string }
  | { type: "cleaned" };

type CompressionResult = { file: File; cleanup: () => Promise<void> };

export async function compressCreatorVideo(
  source: File,
  onProgress: (progress: number) => void,
): Promise<CompressionResult> {
  if (source.size <= CREATOR_VIDEO_LIMIT_BYTES) {
    onProgress(1);
    return { file: source, cleanup: async () => undefined };
  }
  if (source.size > CREATOR_VIDEO_SOURCE_LIMIT_BYTES) {
    throw new Error("El video original supera 1 GB. Reduce el archivo antes de seleccionarlo.");
  }
  if (typeof Worker === "undefined") {
    throw new Error("Este navegador no permite optimizar videos en segundo plano. Prueba con Chrome, Edge o Firefox actualizado.");
  }

  const worker = new Worker(new URL("./video-compression.worker.ts", import.meta.url), {
    type: "module",
    name: "peakscore-video-compression",
  });
  let disposed = false;

  try {
    const file = await new Promise<File>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const message = event.data;
        if (message.type === "progress") onProgress(Math.max(0, Math.min(1, message.progress)));
        if (message.type === "complete") resolve(message.file);
        if (message.type === "error") reject(new Error(message.message));
      };
      worker.onerror = () => reject(new Error("La optimización del video se interrumpió. Prueba con otro archivo o navegador."));
      worker.postMessage({ type: "compress", file: source, maxBytes: CREATOR_VIDEO_LIMIT_BYTES });
    });

    let cleanupPromise: Promise<void> | null = null;
    const cleanup = () => {
      if (disposed) return Promise.resolve();
      if (cleanupPromise) return cleanupPromise;
      cleanupPromise = new Promise<void>((resolve) => {
        worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
          if (event.data.type === "cleaned") {
            disposed = true;
            worker.terminate();
            resolve();
          }
        };
        worker.onerror = () => {
          disposed = true;
          worker.terminate();
          resolve();
        };
        worker.postMessage({ type: "cleanup" });
      });
      return cleanupPromise;
    };
    return { file, cleanup };
  } catch (error) {
    disposed = true;
    worker.terminate();
    throw error;
  }
}
