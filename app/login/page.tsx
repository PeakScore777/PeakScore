"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { Eye, EyeOff, KeyRound, LoaderCircle, Mail } from "lucide-react";

import PeakyAuthHero from "@/components/login/PeakyAuthHero";
import { supabase } from "@/lib/supabase/browser";

type AuthMethod = "google" | "apple" | "email";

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

export default function LoginPage() {
  const router = useRouter();
  const [screen, setScreen] = useState<"methods" | "email">("methods");
  const [lastMethod, setLastMethod] = useState<AuthMethod | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [error, setError] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [captchaReady, setCaptchaReady] = useState(false);
  const [captchaClientError, setCaptchaClientError] = useState("");
  const loginCaptchaRef = useRef<TurnstileInstance | null>(null);
  const loginCaptchaWaiterRef = useRef<{
    resolve: (token: string) => void;
    reject: (error: Error) => void;
  } | null>(null);

  const normalizedEmail = email.trim().toLowerCase();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("peakscore_last_auth_method");
      if (saved === "google" || saved === "apple" || saved === "email") {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restore the user's previous sign-in method from browser storage.
        setLastMethod(saved);
      }
    } catch {
      // El acceso sigue funcionando aunque el navegador bloquee localStorage.
    }

    const authError = new URLSearchParams(window.location.search).get("auth_error");
    if (authError === "oauth") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- surface the OAuth callback error encoded in the incoming URL.
      setError("No pudimos completar el acceso con el proveedor. Inténtalo nuevamente.");
    }
  }, []);

  function rememberMethod(method: AuthMethod) {
    setLastMethod(method);
    try {
      window.localStorage.setItem("peakscore_last_auth_method", method);
    } catch {
      // La preferencia es opcional.
    }
  }

  function resetCaptcha() {
    loginCaptchaWaiterRef.current?.reject(new Error("TURNSTILE_RESET"));
    loginCaptchaWaiterRef.current = null;
    setCaptchaToken("");
    setCaptchaClientError("");
    setCaptchaReady(false);
    setCaptchaKey((current) => current + 1);
  }

  function requestLoginCaptchaToken(): Promise<string> {
    const widget = loginCaptchaRef.current;
    if (!widget) return Promise.reject(new Error("TURNSTILE_NOT_READY"));

    return new Promise((resolve, reject) => {
      let settled = false;
      const timeout = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        loginCaptchaWaiterRef.current = null;
        reject(new Error("TURNSTILE_TIMEOUT"));
      }, 45_000);

      const finish = (callback: () => void) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        loginCaptchaWaiterRef.current = null;
        callback();
      };

      loginCaptchaWaiterRef.current = {
        resolve: (token) => finish(() => resolve(token)),
        reject: (error) => finish(() => reject(error)),
      };

      try {
        widget.execute();
      } catch (error) {
        loginCaptchaWaiterRef.current?.reject(
          error instanceof Error ? error : new Error("TURNSTILE_EXECUTE_FAILED"),
        );
      }
    });
  }

  async function handleEmailLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || googleLoading || appleLoading) return;
    setError("");

    if (
      normalizedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail) ||
      normalizedEmail.includes("..") ||
      !password
    ) {
      setError("Escribe un correo electrónico válido y tu contraseña.");
      return;
    }

    setLoading(true);
    try {
      let signInCaptchaToken = captchaToken;

      if (!signInCaptchaToken) {
        if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
          setError("La verificación de seguridad no está configurada. Contacta al equipo de PeakScore.");
          return;
        }
        if (!captchaReady) {
          setError("La verificación de seguridad todavía se está cargando. Inténtalo nuevamente en unos segundos.");
          return;
        }
        if (captchaClientError) {
          setError("Cloudflare no pudo cargar la verificación. Comprueba que localhost o el dominio de PeakScore estén autorizados en Turnstile.");
          return;
        }

        try {
          signInCaptchaToken = await requestLoginCaptchaToken();
        } catch (captchaError) {
          console.warn("[PeakScore] Turnstile login verification failed.", captchaError);
          resetCaptcha();
          setError("No se pudo completar la verificación de seguridad. Comprueba que este dominio esté autorizado en Cloudflare Turnstile e inténtalo nuevamente.");
          return;
        }
      }

      if (!signInCaptchaToken) {
        resetCaptcha();
        setError("Cloudflare no devolvió un token de seguridad. Inténtalo nuevamente.");
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
        options: { captchaToken: signInCaptchaToken },
      });

      if (signInError) {
        resetCaptcha();
        setError(signInError.message.toLowerCase().includes("captcha")
          ? "La verificación expiró o no fue válida. Complétala de nuevo."
          : "El correo o la contraseña no son correctos.");
        return;
      }

      if (!data.session) {
        resetCaptcha();
        setError("No se pudo establecer la sesión. Inténtalo de nuevo.");
        return;
      }

      rememberMethod("email");
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      console.error("[PeakScore] Email login request failed.", error);
      resetCaptcha();
      setError("No pudimos conectar con el servicio de acceso. Comprueba tu conexión e inténtalo nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "apple") {
    if (loading || googleLoading || appleLoading) return;
    setError("");
    if (provider === "google") setGoogleLoading(true);
    else setAppleLoading(true);
    rememberMethod(provider);

    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: window.location.origin + "/auth/callback?next=/dashboard",
          ...(provider === "google" ? {} : { scopes: "email name" }),
        },
      });

      if (oauthError) {
        setError(provider === "apple"
          ? "No pudimos iniciar sesión con Apple. Comprueba que Apple esté activado en Supabase."
          : "No pudimos iniciar sesión con Google. Inténtalo de nuevo.");
        setGoogleLoading(false);
        setAppleLoading(false);
      }
    } catch {
      setError(provider === "apple"
        ? "No pudimos conectar con Apple. Comprueba la configuración e inténtalo nuevamente."
        : "No pudimos conectar con Google. Inténtalo nuevamente.");
      setGoogleLoading(false);
      setAppleLoading(false);
    }
  }

  const busy = loading || googleLoading || appleLoading;

  return (
    <main className="peakscore-login-page min-h-[100svh] overflow-x-hidden bg-[#0b0b0c] px-4 py-8 text-white sm:px-6 sm:py-12">
      <style jsx global>{`
        .peakscore-login-page {
          color-scheme: dark;
        }

        .peakscore-login-page input:not(:-webkit-autofill) {
          color: #f5f5f5;
          caret-color: #ffffff;
        }

        .peakscore-login-page input:-webkit-autofill,
        .peakscore-login-page input:-webkit-autofill:hover,
        .peakscore-login-page input:-webkit-autofill:focus,
        .peakscore-login-page input:-webkit-autofill:active,
        .peakscore-login-page input:autofill {
          -webkit-text-fill-color: #f5f5f5 !important;
          caret-color: #ffffff !important;
          -webkit-box-shadow: 0 0 0 1000px #1b1b1d inset !important;
          box-shadow: 0 0 0 1000px #1b1b1d inset !important;
          background-color: #1b1b1d !important;
          transition: background-color 99999s ease-out 0s;
        }
      `}</style>
      <div className="mx-auto flex w-full max-w-[650px] flex-col justify-center">
        {screen === "methods" ? (
          <>
            <PeakyAuthHero title="¡Ya casi!" subtitle="Regístrate o inicia sesión para continuar." progress={100} onBack={() => router.push("/")} showMascot={false} />

            <div className="mt-6 flex flex-col gap-3">
              <div className="relative">
                {lastMethod === "google" && <span className="absolute -top-2 right-4 z-10 rounded-full bg-[#3457df] px-3 py-1 text-[10px] font-bold text-white shadow-lg">Último uso</span>}
                <button type="button" onClick={() => void handleOAuth("google")} disabled={busy} className="flex min-h-[61px] w-full items-center justify-center gap-3 rounded-[17px] border border-white/[0.12] bg-[#1b1b1d] px-5 text-[15px] font-bold text-white shadow-[0_3px_0_rgba(255,255,255,.05)] transition hover:border-white/25 hover:bg-[#242427] active:scale-[.99] disabled:cursor-wait disabled:opacity-55">
                  {googleLoading ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <GoogleIcon />}
                  {googleLoading ? "Conectando con Google..." : "Continuar con Google"}
                </button>
              </div>

              <div className="relative">
                {lastMethod === "apple" && <span className="absolute -top-2 right-4 z-10 rounded-full bg-[#3457df] px-3 py-1 text-[10px] font-bold text-white shadow-lg">Último uso</span>}
                <button type="button" onClick={() => void handleOAuth("apple")} disabled={busy} className="flex min-h-[61px] w-full items-center justify-center gap-3 rounded-[17px] border border-white/[0.12] bg-[#1b1b1d] px-5 text-[15px] font-bold text-white shadow-[0_3px_0_rgba(255,255,255,.05)] transition hover:border-white/25 hover:bg-[#242427] active:scale-[.99] disabled:cursor-wait disabled:opacity-55">
                  {appleLoading ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <AppleIcon />}
                  {appleLoading ? "Conectando con Apple..." : "Continuar con Apple"}
                </button>
              </div>

              <div className="relative">
                {lastMethod === "email" && <span className="absolute -top-2 right-4 z-10 rounded-full bg-[#3457df] px-3 py-1 text-[10px] font-bold text-white shadow-lg">Último uso</span>}
                <button type="button" onClick={() => { setError(""); setScreen("email"); }} disabled={busy} className="flex min-h-[61px] w-full items-center justify-center gap-3 rounded-[17px] border border-white/[0.12] bg-[#1b1b1d] px-5 text-[15px] font-bold text-white shadow-[0_3px_0_rgba(255,255,255,.05)] transition hover:border-white/25 hover:bg-[#242427] active:scale-[.99] disabled:cursor-wait disabled:opacity-55">
                  <Mail className="h-5 w-5" />
                  Continuar con el email
                </button>
              </div>
            </div>

            {error && <p role="alert" aria-live="polite" className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[0.08] px-4 py-3 text-[13px] leading-5 text-red-300">{error}</p>}

            <p className="mt-7 text-center text-[12px] text-zinc-400">
              ¿Todavía no tienes una cuenta?{" "}
              <Link href="/register/user?persona=student&direct=1" className="font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">Regístrate</Link>
            </p>
            <p className="mt-7 text-center text-[11px] leading-5 text-zinc-500">
              Al continuar, aceptas nuestros{" "}
              <Link href="/terminos-y-condiciones" className="underline underline-offset-2 hover:text-white">Términos de servicio</Link>
              {" "}y{" "}
              <Link href="/politica-de-privacidad" className="underline underline-offset-2 hover:text-white">Política de privacidad</Link>.
            </p>
          </>
        ) : (
          <>
            <PeakyAuthHero title="Qué bueno verte de nuevo" subtitle="Inicia sesión en tu cuenta." progress={100} onBack={() => { setError(""); setScreen("methods"); }} showMascot={false} />
            <form onSubmit={handleEmailLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="email" className="mb-2 block text-[13px] font-semibold text-white">Correo electrónico</label>
                <div className="flex h-[55px] items-center rounded-[16px] border border-white/[0.13] bg-[#1b1b1d] px-4 transition focus-within:border-[#4260ec] focus-within:ring-2 focus-within:ring-[#4260ec]/20">
                  <Mail size={18} className="shrink-0 text-zinc-500" />
                  <input id="email" name="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="correo@ejemplo.com" className="h-full min-w-0 flex-1 bg-transparent px-3 text-[14px] font-medium text-white placeholder:text-zinc-500 outline-none" />
                </div>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor="password" className="text-[13px] font-semibold text-white">Contraseña</label>
                  <Link href="/forgot-password" className="text-[12px] font-semibold text-zinc-400 transition hover:text-white">¿Olvidaste tu contraseña?</Link>
                </div>
                <div className="flex h-[55px] items-center rounded-[16px] border border-white/[0.13] bg-[#1b1b1d] px-4 transition focus-within:border-[#4260ec] focus-within:ring-2 focus-within:ring-[#4260ec]/20">
                  <KeyRound size={18} className="shrink-0 text-zinc-500" />
                  <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Tu contraseña" className="h-full min-w-0 flex-1 bg-transparent px-3 text-[14px] font-medium text-white placeholder:text-zinc-500 outline-none" />
                  <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={showPassword} className="grid h-9 w-9 shrink-0 place-items-center text-zinc-500 transition hover:text-white">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
                <Turnstile
                  ref={loginCaptchaRef}
                  key={captchaKey}
                  siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                  onWidgetLoad={() => setCaptchaReady(true)}
                  onSuccess={(token) => {
                    setCaptchaToken(token);
                    setCaptchaClientError("");
                    setError("");
                    loginCaptchaWaiterRef.current?.resolve(token);
                  }}
                  onExpire={() => {
                    setCaptchaToken("");
                    loginCaptchaWaiterRef.current?.reject(new Error("TURNSTILE_EXPIRED"));
                  }}
                  onError={(errorCode) => {
                    console.warn("[PeakScore] Turnstile login widget error.", errorCode);
                    setCaptchaToken("");
                    setCaptchaClientError(String(errorCode));
                    loginCaptchaWaiterRef.current?.reject(new Error("TURNSTILE_WIDGET_ERROR"));
                  }}
                  options={{
                    language: "es",
                    size: "invisible",
                    execution: "execute",
                    appearance: "interaction-only",
                  }}
                />
              )}
              {error && <div role="alert" aria-live="polite" className="rounded-xl border border-red-400/20 bg-red-400/[0.08] px-4 py-3 text-[13px] leading-5 text-red-300">{error}</div>}
              <button type="submit" disabled={busy} className="flex min-h-[55px] w-full items-center justify-center gap-2 rounded-[16px] bg-[#3454df] px-5 py-3 text-[15px] font-bold text-white shadow-[0_8px_24px_rgba(42,75,211,.24)] transition hover:bg-[#4260ec] active:scale-[.99] disabled:cursor-wait disabled:opacity-60">
                {loading ? <LoaderCircle size={18} className="animate-spin" /> : null}
                {loading ? "Iniciando sesión..." : "Iniciar sesión"}
              </button>
            </form>
            <p className="mt-5 text-center text-[12px] text-zinc-400">
              ¿No tienes una cuenta?{" "}
              <Link href="/register/user?persona=student&direct=1" className="font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">Crear cuenta</Link>
            </p>
            <p className="mt-7 text-center text-[11px] text-zinc-500">
              Al continuar, aceptas nuestros{" "}
              <Link href="/terminos-y-condiciones" className="underline underline-offset-2 hover:text-white">Términos de servicio</Link>
              {" "}y{" "}
              <Link href="/politica-de-privacidad" className="underline underline-offset-2 hover:text-white">Política de privacidad</Link>.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
