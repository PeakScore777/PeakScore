import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

/** Para avisar con claridad cuando el entorno no tiene la llave de servicio. */
export const hasServiceRole = Boolean(url && serviceRoleKey);

let client: SupabaseClient | null = null;

function real(): SupabaseClient {
  if (!client) {
    if (!url || !serviceRoleKey) {
      throw new Error(
        "Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el entorno del servidor: " +
          "sin eso ninguna ruta puede escribir con permisos de servicio."
      );
    }
    client = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return client;
}

/**
 * Cliente con permisos de servicio. Se crea la primera vez que se usa, no al
 * importar el archivo: así una variable de entorno faltante sale como un error
 * entendible dentro de la ruta y no como un 500 sin cuerpo.
 */
export const supabaseAdmin = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const instance = real() as unknown as Record<string | symbol, unknown>;
    const value = instance[prop];
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
