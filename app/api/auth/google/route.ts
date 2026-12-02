import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const MAX_TOKEN_LENGTH = 2048;

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "Pragma": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    },
  );
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin) {
    return jsonError("Solicitud no válida.", 403);
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 4096) {
    return jsonError("Solicitud demasiado grande.", 413);
  }

  let captchaToken = "";
  try {
    const body: unknown = await request.json();
    if (
      typeof body !== "object" ||
      body === null ||
      !("captchaToken" in body) ||
      typeof body.captchaToken !== "string"
    ) {
      return jsonError("Completa la verificación de seguridad.", 400);
    }
    captchaToken = body.captchaToken.trim();
  } catch {
    return jsonError("Solicitud no válida.", 400);
  }

  if (!captchaToken || captchaToken.length > MAX_TOKEN_LENGTH) {
    return jsonError("Completa la verificación de seguridad.", 400);
  }

  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    // Never bypass the challenge when the server-side secret is missing.
    return jsonError("La protección de acceso no está configurada. Contacta al administrador.", 503);
  }

  try {
    const form = new URLSearchParams({
      secret,
      response: captchaToken,
    });

    const verificationResponse = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (!verificationResponse.ok) {
      return jsonError("No se pudo verificar Cloudflare. Inténtalo de nuevo.", 503);
    }

    const verification: unknown = await verificationResponse.json();
    if (
      typeof verification !== "object" ||
      verification === null ||
      !("success" in verification) ||
      verification.success !== true ||
      !("hostname" in verification) ||
      typeof verification.hostname !== "string" ||
      verification.hostname.toLowerCase() !== request.nextUrl.hostname.toLowerCase() ||
      !("action" in verification) ||
      verification.action !== "peakscore-login"
    ) {
      return jsonError("La verificación expiró o no es válida. Complétala de nuevo.", 403);
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) {
      return jsonError("El acceso con Google no está configurado.", 503);
    }

    const redirectTo = new URL("/auth/callback?next=%2Fdashboard", request.nextUrl.origin).toString();
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error || !data.url) {
      return jsonError("No pudimos iniciar sesión con Google. Inténtalo de nuevo.", 502);
    }

    const authorizationUrl = new URL(data.url);
    if (authorizationUrl.origin !== new URL(supabaseUrl).origin) {
      return jsonError("El proveedor de acceso devolvió una dirección no válida.", 502);
    }

    return NextResponse.json(
      { url: authorizationUrl.toString() },
      {
        headers: {
          "Cache-Control": "no-store",
          "Pragma": "no-cache",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
        },
      },
    );
  } catch {
    return jsonError("No se pudo completar la verificación de acceso. Inténtalo de nuevo.", 503);
  }
}
