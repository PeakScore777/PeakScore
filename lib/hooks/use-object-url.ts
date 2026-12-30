"use client";

import { useMemo, useSyncExternalStore } from "react";

/** Un object URL es un recurso del navegador: se crea al suscribirse y se libera al soltarlo. */
function createObjectUrlStore(file: Blob | null) {
  let url: string | null = null;
  let users = 0;
  return {
    subscribe() {
      if (!file) return () => undefined;
      users += 1;
      url ??= URL.createObjectURL(file);
      return () => {
        users -= 1;
        if (users > 0 || !url) return;
        URL.revokeObjectURL(url);
        url = null;
      };
    },
    getSnapshot: () => url,
  };
}

const getServerSnapshot = () => null;

/** URL temporal de un archivo local para vistas previas; `null` sin archivo. */
export function useObjectUrl(file: Blob | null): string | null {
  const store = useMemo(() => createObjectUrlStore(file), [file]);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, getServerSnapshot);
}
