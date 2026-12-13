"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, Mail, ShieldCheck } from "lucide-react";

import PeakyAuthHero from "@/components/login/PeakyAuthHero";
import { supabase } from "@/lib/supabase/browser";

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-[21px] w-[21px] shrink-0">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7v-5.3H5.8a20 20 0 0 0 0 17.6l6.8-5.3Z" />
      <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.8 15.2l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[21px] w-[21px] shrink-0 fill-current">
      <path d="M16.37 12.1c.02 2.2 1.93 2.93 1.95 2.94-.02.05-.3 1.04-.99 2.06-.6.88-1.23 1.76-2.22 1.78-.97.02-1.28-.57-2.39-.57-1.11 0-1.46.55-2.38.59-.95.03-1.68-.95-2.28-1.83-1.24-1.8-2.19-5.08-.92-7.3.63-1.1 1.75-1.8 2.97-1.82.93-.02 1.8.63 2.39.63.59 0 1.7-.78 2.87-.66.49.02 1.86.2 2.74 1.5-.07.04-1.64.96-1.74 2.68ZM14.48 6.06c.5-.6.84-1.44.75-2.27-.72.03-1.59.48-2.1 1.08-.46.53-.86 1.38-.75 2.19.8.06 1.6-.4 2.1-1Z" />
    </svg>
  );
}

type SignupPersona = "student" | "parent" | "professor" | "other";

function isSignupPersona(value: string | null): value is SignupPersona {
  return value === "student" || value === "parent" || value === "professor" || value === "other";
}

export default function RegisterMethodPage() {
  const router = useRouter();
  const [persona, setPersona] = useState<SignupPersona>("student");
  const [displayName, setDisplayName] = useState("");
  const [routeAuthorized, setRouteAuthorized] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const completed = window.sessionStorage.getItem("peakscore_signup_complete_v2") === "1";
        if (!completed) {
          router.replace("/register");
          return;
        }

        const requestedPersona = new URLSearchParams(window.location.search).get("persona");
        if (isSignupPersona(requestedPersona)) setPersona(requestedPersona);

        const stored = window.sessionStorage.getItem("peakscore_signup_onboarding_v2");
        if (stored) {
          const onboarding = JSON.parse(stored) as { displayName?: unknown; persona?: unknown };
          if (typeof onboarding.displayName === "string") setDisplayName(onboarding.displayName);
          const storedPersona =
            typeof onboarding.persona === "string" ? onboarding.persona : null;
          if (isSignupPersona(storedPersona)) {
            setPersona(storedPersona);
          }
        }
        setRouteAuthorized(true);
      } catch {
        // Si el navegador bloquea sessionStorage, no bloqueamos los métodos de acceso.
        setRouteAuthorized(true);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [router]);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [loading, setLoading] = useState<"google" | "apple" | null>(null);
  const [error, setError] = useState("");

  async function handleOAuth(provider: "google" | "apple") {
    if (loading) return;
    setError("");
    if (!legalAccepted) {
      setError("Acepta los Términos y Condiciones y el Aviso de Privacidad para continuar.");
      return;
    }

    setLoading(provider);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: (() => {
            const onboarding = window.sessionStorage.getItem("peakscore_signup_onboarding_v2") ?? "{}";
            return window.location.origin + "/auth/callback?" + new URLSearchParams({
              next: "/dashboard",
              persona,
              onboarding,
            }).toString();
          })(),
          ...(provider === "google" ? { queryParams: { prompt: "select_account" } } : { scopes: "email name" }),
        },
      });

      if (oauthError) {
        setError(provider === "apple"
          ? "No pudimos continuar con Apple. Comprueba que el proveedor esté activado en Supabase."
          : "No pudimos continuar con Google. Inténtalo nuevamente.");
        setLoading(null);
      }
    } catch {
      setError("No fue posible conectar con el proveedor. Inténtalo nuevamente.");
      setLoading(null);
    }
  }

  if (!routeAuthorized) return null;

  return (
    <main className="min-h-[100svh] overflow-x-hidden bg-[#0b0b0c] px-4 py-8 text-white sm:px-6 sm:py-12">
      <div className="mx-auto flex w-full max-w-[650px] flex-col justify-center">
        <PeakyAuthHero title={displayName.trim() ? "¡Ya casi, " + displayName.trim() + "!" : "Tu plan está listo"} subtitle="Tu preparación para el ICFES ya está personalizada. Ahora crea tu cuenta para comenzar." progress={100} onBack={() => router.push("/register")} />

        <div className="mt-6 space-y-3">
          <button type="button" onClick={() => void handleOAuth("google")} disabled={Boolean(loading)} className="flex min-h-[61px] w-full items-center justify-center gap-3 rounded-[17px] border border-white/[0.12] bg-[#1b1b1d] px-5 text-[15px] font-bold text-white shadow-[0_3px_0_rgba(255,255,255,.05)] transition hover:border-white/25 hover:bg-[#242427] active:scale-[.99] disabled:cursor-wait disabled:opacity-55">
            {loading === "google" ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <GoogleIcon />}
            {loading === "google" ? "Conectando con Google..." : "Continuar con Google"}
          </button>

          <button type="button" onClick={() => void handleOAuth("apple")} disabled={Boolean(loading)} className="flex min-h-[61px] w-full items-center justify-center gap-3 rounded-[17px] border border-white/[0.12] bg-[#1b1b1d] px-5 text-[15px] font-bold text-white shadow-[0_3px_0_rgba(255,255,255,.05)] transition hover:border-white/25 hover:bg-[#242427] active:scale-[.99] disabled:cursor-wait disabled:opacity-55">
            {loading === "apple" ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <AppleIcon />}
            {loading === "apple" ? "Conectando con Apple..." : "Continuar con Apple"}
          </button>

          <Link href={"/register/user?persona=" + persona} className="flex min-h-[61px] w-full items-center justify-center gap-3 rounded-[17px] border border-white/[0.12] bg-[#1b1b1d] px-5 text-[15px] font-bold text-white transition hover:border-white/25 hover:bg-[#242427] active:scale-[.99]">
            <Mail className="h-5 w-5" />
            Continuar con el email
          </Link>
        </div>

        <label className="mt-5 flex cursor-pointer items-start justify-center gap-2.5 text-[11px] leading-5 text-zinc-400">
          <input type="checkbox" checked={legalAccepted} onChange={(event) => { setLegalAccepted(event.target.checked); setError(""); }} className="mt-1 h-3.5 w-3.5 shrink-0 accent-[#4260ec]" />
          <span>
            Acepto los{" "}
            <Link href="/terminos-y-condiciones" target="_blank" rel="noopener noreferrer" className="text-zinc-200 underline underline-offset-2 hover:text-white">Términos y Condiciones</Link>
            {" "}y el{" "}
            <Link href="/politica-de-privacidad" target="_blank" rel="noopener noreferrer" className="text-zinc-200 underline underline-offset-2 hover:text-white">Aviso de Privacidad</Link>.
          </span>
        </label>

        {error && <div role="alert" aria-live="polite" className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[0.08] px-4 py-3 text-[13px] leading-5 text-red-300">{error}</div>}

        <p className="mt-6 text-center text-[12px] text-zinc-400">
          ¿Ya tienes una cuenta?{" "}
          <Link href="/login" className="font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">Iniciar sesión</Link>
        </p>

        <div className="mt-6 flex items-center gap-3 text-[11px] text-zinc-500">
          <span className="h-px flex-1 bg-white/10" />
          <span>CUENTA INSTITUCIONAL</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>
        <Link href="/register/institution" className="mt-3 text-center text-[12px] font-semibold text-zinc-300 transition hover:text-white">
          ¿Representas un colegio o institución? Regístrala aquí.
        </Link>

        <p className="mt-7 flex items-center justify-center gap-2 text-center text-[11px] text-zinc-600">
          <ShieldCheck size={13} />
          Registro protegido · PeakScore
        </p>
      </div>
    </main>
  );
}
