
"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import Link from "next/link";
import {
  Check,
  Eye,
  EyeOff,
  LoaderCircle,
} from "lucide-react";

import { supabase } from "@/lib/supabase/client";
import PeakyAuthHero from "@/components/login/PeakyAuthHero";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

  const [loading, setLoading] = useState(false);
  const [routeAuthorized, setRouteAuthorized] = useState(false);
  const [error, setError] = useState("");
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [emailPolicyMessage, setEmailPolicyMessage] = useState("");

  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const registerCaptchaRef = useRef<TurnstileInstance | null>(null);
  const [captchaReady, setCaptchaReady] = useState(false);
  const [captchaClientError, setCaptchaClientError] = useState("");
  const registerCaptchaWaiterRef = useRef<{
    resolve: (token: string) => void;
    reject: (error: Error) => void;
  } | null>(null);



  const [verificationMode, setVerificationMode] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verificationError, setVerificationError] = useState("");
  const [verificationSeconds, setVerificationSeconds] = useState(600);
  const [resendCooldown, setResendCooldown] = useState(60);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const pendingEmail = window.sessionStorage.getItem("peakscore_pending_signup_email");
        const completed = window.sessionStorage.getItem("peakscore_signup_complete_v2") === "1";
        const directRegistration = new URLSearchParams(window.location.search).get("direct") === "1";

        if (!completed && !pendingEmail && !directRegistration) {
          router.replace("/register");
          return;
        }

        if (pendingEmail) {
          setVerificationEmail(pendingEmail);
          setVerificationMode(true);
          setVerificationSeconds(600);
          setResendCooldown(0);
        }

        const stored = window.sessionStorage.getItem("peakscore_signup_onboarding_v2");
        if (stored) {
          const onboarding = JSON.parse(stored) as { displayName?: unknown };
          if (typeof onboarding.displayName === "string" && onboarding.displayName.trim()) {
            setName((current) => current.trim() ? current : onboarding.displayName as string);
          }
        }
        setRouteAuthorized(true);
      } catch {
        // El formulario sigue disponible si el navegador bloquea sessionStorage.
        setRouteAuthorized(true);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [router]);

  useEffect(() => {
    if (!verificationMode) return;

    const interval = window.setInterval(() => {
      setVerificationSeconds((previous) => Math.max(previous - 1, 0));
      setResendCooldown((previous) => Math.max(previous - 1, 0));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [verificationMode]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${minutes.toString().padStart(2, "0")}:${remainingSeconds
      .toString()
      .padStart(2, "0")}`;
  };

  const hasMinLength = password.length >= 15;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  const cleanNameForValidation = name.trim().replace(/\s+/g, " ");
  const normalizedEmailForValidation = email.trim().toLowerCase();
  const nameInvalid = submitAttempted && (cleanNameForValidation.length < 2 || cleanNameForValidation.length > 120);
  const emailInvalid =
    submitAttempted &&
    (Boolean(emailPolicyMessage) ||
      normalizedEmailForValidation.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmailForValidation) ||
      normalizedEmailForValidation.includes(".."));
  const passwordInvalid =
    submitAttempted &&
    !(password.length >= 15 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /\d/.test(password) &&
      /[^A-Za-z0-9]/.test(password));
  const confirmPasswordInvalid =
    submitAttempted && (!confirmPassword || confirmPassword !== password);

  const passwordStrength = [
    hasMinLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSymbol,
  ].filter(Boolean).length;

  const passwordRequirements = [
    { label: "15 caracteres como mínimo", valid: hasMinLength },
    { label: "Una mayúscula", valid: hasUppercase },
    { label: "Una minúscula", valid: hasLowercase },
    { label: "Un número", valid: hasNumber },
    { label: "Un símbolo", valid: hasSymbol },
  ];

  function resetCaptcha() {
    registerCaptchaWaiterRef.current?.reject(new Error("TURNSTILE_RESET"));
    registerCaptchaWaiterRef.current = null;
    setCaptchaToken("");
    setCaptchaReady(false);
    setCaptchaClientError("");
    setCaptchaKey((previous) => previous + 1);
  }

  function requestRegisterCaptchaToken(): Promise<string> {
    const widget = registerCaptchaRef.current;
    if (!widget) return Promise.reject(new Error("TURNSTILE_NOT_READY"));

    return new Promise((resolve, reject) => {
      let settled = false;
      const timeout = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        registerCaptchaWaiterRef.current = null;
        reject(new Error("TURNSTILE_TIMEOUT"));
      }, 45_000);

      const finish = (callback: () => void) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        registerCaptchaWaiterRef.current = null;
        callback();
      };

      registerCaptchaWaiterRef.current = {
        resolve: (token) => finish(() => resolve(token)),
        reject: (error) => finish(() => reject(error)),
      };

      try {
        widget.execute();
      } catch (error) {
        registerCaptchaWaiterRef.current?.reject(
          error instanceof Error ? error : new Error("TURNSTILE_EXECUTE_FAILED"),
        );
      }
    });
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setEmailPolicyMessage("");
    setSubmitAttempted(true);

    const cleanName = name.trim().replace(/\s+/g, " ");
    const normalizedEmail = email.trim().toLowerCase();

    if (!cleanName || !normalizedEmail || !password || !confirmPassword) {
      return;
    }

    if (cleanName.length < 2 || cleanName.length > 120) {
      return;
    }

    if (
      normalizedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail) ||
      normalizedEmail.includes("..")
    ) {
      return;
    }

    const strongPassword =
      password.length >= 15 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /\d/.test(password) &&
      /[^A-Za-z0-9]/.test(password);

    if (!strongPassword) {
      setError(
        "La contraseña debe tener al menos 15 caracteres e incluir mayúsculas, minúsculas, números y símbolos."
      );
      setPasswordFocused(true);
      return;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    let signupOnboarding: Record<string, unknown> = {};
    try {
      const storedOnboarding = window.sessionStorage.getItem("peakscore_signup_onboarding_v2");
      const parsedOnboarding: unknown = storedOnboarding ? JSON.parse(storedOnboarding) : null;
      if (parsedOnboarding && typeof parsedOnboarding === "object" && !Array.isArray(parsedOnboarding)) {
        signupOnboarding = parsedOnboarding as Record<string, unknown>;
      }
    } catch {
      // El registro de cuenta sigue funcionando sin metadatos opcionales.
    }

    const requestedPersona = new URLSearchParams(window.location.search).get("persona");
    const metadataPersona = signupOnboarding.persona;
    const signupPersona =
      requestedPersona === "student" ||
      requestedPersona === "parent" ||
      requestedPersona === "professor" ||
      requestedPersona === "other"
        ? requestedPersona
        : metadataPersona === "student" ||
            metadataPersona === "parent" ||
            metadataPersona === "professor" ||
            metadataPersona === "other"
          ? metadataPersona
          : "student";

    signupOnboarding = {
      ...signupOnboarding,
      persona: signupPersona,
      displayName: cleanName,
    };

    setLoading(true);

    try {
      // Consult the server-side blocklist before running CAPTCHA or creating the Auth user.
      // The database trigger independently enforces the same rule for direct API/OAuth signups.
      const { data: emailPolicy, error: emailPolicyCheckError } = await supabase.rpc(
        "check_signup_email_policy",
        { p_email: normalizedEmail }
      );

      if (emailPolicyCheckError) {
        console.error("[PeakScore] No se pudo comprobar la política de dominios del registro.", {
          code: emailPolicyCheckError.code ?? "UNKNOWN",
          status: emailPolicyCheckError.status ?? "UNKNOWN",
        });
        const message = "No pudimos comprobar este correo en este momento. Inténtalo nuevamente.";
        setEmailPolicyMessage(message);
        setError("");
        return;
      }

      if (emailPolicy === "provider") {
        const message = "Proton Mail no está admitido por ahora. Utiliza Gmail, Outlook, iCloud u otro proveedor de correo personal.";
        setEmailPolicyMessage(message);
        setError("");
        return;
      }

      if (emailPolicy === "disposable") {
        const message = "No se admiten correos temporales. Utiliza una dirección personal y permanente para crear tu cuenta.";
        setEmailPolicyMessage(message);
        setError("");
        return;
      }

      if (emailPolicy !== "allowed") {
        const message = "No pudimos validar el dominio. Revisa la dirección e inténtalo nuevamente.";
        setEmailPolicyMessage(message);
        setError("");
        return;
      }

      let signupCaptchaToken = captchaToken;

      if (!signupCaptchaToken) {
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
          signupCaptchaToken = await requestRegisterCaptchaToken();
        } catch (captchaError) {
          console.warn("[PeakScore] Turnstile signup verification failed.", captchaError);
          resetCaptcha();
          setError("No se pudo completar la verificación de seguridad. Comprueba que este dominio esté autorizado en Cloudflare Turnstile e inténtalo nuevamente.");
          return;
        }
      }

      if (!signupCaptchaToken) {
        resetCaptcha();
        setError("Cloudflare no devolvió un token de seguridad. Inténtalo nuevamente.");
        return;
      }

      const { data, error: registerError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          captchaToken: signupCaptchaToken,
          data: {
            full_name: cleanName,
            name: cleanName,
            signup_persona: signupPersona,
            signup_onboarding: signupOnboarding,
          },
        },
      });

      if (registerError) {
        const authErrorMessage = (registerError.message ?? "").toLowerCase();
        console.error("[PeakScore] Registro rechazado por Auth.", {
          errorName: registerError.name ?? "AuthApiError",
          errorCode: registerError.code ?? "UNKNOWN",
          status: registerError.status ?? "UNKNOWN",
          message: registerError.message ?? "Auth no devolvió un mensaje de error.",
        });

        if (authErrorMessage.includes("peakscore_temp_email_blocked")) {
          const message = "No se admiten correos temporales. Utiliza una dirección personal y permanente para crear tu cuenta.";
          setEmailPolicyMessage(message);
          setError("");
          resetCaptcha();
          return;
        }

        if (authErrorMessage.includes("peakscore_email_provider_blocked")) {
          const message = "Proton Mail no está admitido por ahora. Utiliza Gmail, Outlook, iCloud u otro proveedor de correo personal.";
          setEmailPolicyMessage(message);
          setError("");
          resetCaptcha();
          return;
        }

        if (data.user && !data.session) {
          window.sessionStorage.setItem(
            "peakscore_pending_signup_email",
            normalizedEmail
          );

          setVerificationEmail(normalizedEmail);
          setVerificationCode("");
          setVerificationError(
            registerError.code === "over_email_send_rate_limit"
              ? "La cuenta puede haberse creado, pero el correo alcanzó un límite temporal. Intenta reenviar el código más tarde."
              : "La cuenta puede haber quedado pendiente de verificación. Revisa tu correo o solicita un nuevo código."
          );
          setVerificationSeconds(600);
          setResendCooldown(
            registerError.code === "over_email_send_rate_limit" ? 60 : 0
          );

          resetCaptcha();
          setVerificationMode(true);
          setPassword("");
          setConfirmPassword("");
          return;
        }

        setError(
          registerError.code === "over_email_send_rate_limit"
            ? "El servicio de correo alcanzó un límite temporal. Espera unos minutos antes de intentarlo nuevamente."
            : "No fue posible crear la cuenta. Verifica los datos e inténtalo nuevamente."
        );

        resetCaptcha();
        return;
      }

      setVerificationEmail(normalizedEmail);
      setVerificationCode("");
      setVerificationError("");
      setVerificationSeconds(600);
      setResendCooldown(60);

      window.sessionStorage.setItem(
        "peakscore_pending_signup_email",
        normalizedEmail
      );

      resetCaptcha();
      setVerificationMode(true);
      setPassword("");
      setConfirmPassword("");
    } catch (error) {
      resetCaptcha();
      setError(
        error instanceof Error && error.message.startsWith("TURNSTILE_")
          ? "No se pudo completar la verificación de seguridad. Inténtalo nuevamente."
          : "Ocurrió un error al crear la cuenta. Comprueba tu conexión e inténtalo nuevamente."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setVerificationError("");

    const code = verificationCode.trim();

    if (!/^\d{8}$/.test(code)) {
      setVerificationError("Introduce el código completo de 8 dígitos.");
      return;
    }

    if (verificationSeconds <= 0) {
      setVerificationError("El código ha expirado. Solicita uno nuevo.");
      return;
    }

    setVerificationLoading(true);

    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: verificationEmail,
        token: code,
        type: "email",
      });

      if (verifyError) {
        setVerificationError(
          "El código no es válido o ya expiró. Revisa el código e inténtalo nuevamente."
        );
        return;
      }

      await supabase.auth.signOut();
      window.sessionStorage.removeItem("peakscore_pending_signup_email");
      router.replace("/login?verified=1");
    } catch {
      setVerificationError(
        "Ocurrió un error al verificar el código. Inténtalo nuevamente."
      );
    } finally {
      setVerificationLoading(false);
    }
  }

  async function handleResendCode() {
    setVerificationError("");

    if (resendCooldown > 0 || verificationLoading) return;

    if (!verificationEmail) {
      setVerificationError("No encontramos el correo de verificación.");
      return;
    }

    setVerificationLoading(true);

    try {
      if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
        setVerificationError("La verificación de seguridad no está configurada. Contacta al equipo de PeakScore.");
        return;
      }
      if (!captchaReady) {
        setVerificationError("La verificación se está cargando. Inténtalo nuevamente en unos segundos.");
        return;
      }
      if (captchaClientError) {
        setVerificationError("Cloudflare no pudo cargar la comprobación. Inténtalo nuevamente.");
        return;
      }

      const resendCaptchaToken = captchaToken || await requestRegisterCaptchaToken();
      if (!resendCaptchaToken) {
        setVerificationError("Cloudflare no devolvió un token de seguridad. Inténtalo nuevamente.");
        return;
      }

      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: verificationEmail,
        options: { captchaToken: resendCaptchaToken },
      });

      if (resendError) {
        console.error("[PeakScore] Error reenviando código.", {
          errorCode: resendError.code ?? "UNKNOWN",
          status: resendError.status ?? "UNKNOWN",
        });

        resetCaptcha();
        setVerificationError(
          resendError.message?.toLowerCase().includes("captcha")
            ? "La verificación expiró. Completa Cloudflare nuevamente."
            : "No pudimos reenviar el código. Espera unos segundos e inténtalo nuevamente."
        );
        return;
      }

      setVerificationCode("");
      setVerificationSeconds(600);
      setResendCooldown(60);
      resetCaptcha();
    } catch (resendRequestError) {
      console.warn("[PeakScore] Turnstile or resend request failed.", resendRequestError);
      resetCaptcha();
      setVerificationError(
        resendRequestError instanceof Error && resendRequestError.message.startsWith("TURNSTILE_")
          ? "Completa la comprobación de seguridad para reenviar el código."
          : "Ocurrió un error al reenviar el código. Inténtalo nuevamente."
      );
    } finally {
      setVerificationLoading(false);
    }
  }

  function handleBackToRegister() {
    window.sessionStorage.removeItem("peakscore_pending_signup_email");

    setVerificationMode(false);
    setVerificationCode("");
    resetCaptcha();
    setVerificationError("");
    setVerificationSeconds(600);
    setResendCooldown(60);
  }

  if (!routeAuthorized) return null;

  return (
    <main className="register-user-page relative min-h-[100svh] overflow-x-hidden bg-[#0b0b0c] text-white">
      <style jsx global>{`
        .register-user-page {
          color-scheme: dark;
        }

        .register-user-page input:not([type="checkbox"]) {
          color: #f5f5f5 !important;
          -webkit-text-fill-color: #f5f5f5 !important;
          caret-color: #ffffff !important;
        }

        .register-user-page input:not([type="checkbox"]):-webkit-autofill,
        .register-user-page input:not([type="checkbox"]):-webkit-autofill:hover,
        .register-user-page input:not([type="checkbox"]):-webkit-autofill:focus,
        .register-user-page input:not([type="checkbox"]):-webkit-autofill:active {
          -webkit-text-fill-color: #f5f5f5 !important;
          caret-color: #ffffff !important;
          -webkit-box-shadow: 0 0 0 1000px #111111 inset !important;
          box-shadow: 0 0 0 1000px #111111 inset !important;
          background-color: #111111 !important;
          transition: background-color 99999s ease-out 0s;
        }

        .register-user-page input::placeholder {
          color: #737373 !important;
          opacity: 1;
        }

        .register-user-page input[type="checkbox"] {
          accent-color: #ffffff;
        }

        .register-user-page a:focus-visible,
        .register-user-page button:focus-visible,
        .register-user-page input:focus-visible {
          outline: 2px solid #a3a3a3;
          outline-offset: 3px;
        }
      `}</style>
      <div className="relative z-10 flex min-h-[100svh] w-full items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
        {/* Tamaño inspirado en la tarjeta compacta de referencia */}
        <section className="w-full max-w-[560px]">
          <PeakyAuthHero
            title={verificationMode ? "Confirma tu correo" : "Crea tu cuenta"}
            subtitle={verificationMode ? "Te enviamos un código de 8 dígitos a " + verificationEmail : "Empieza a estudiar de forma más inteligente hoy."}
            progress={100}
            showMascot={verificationMode}
            onBack={
              verificationMode
                ? handleBackToRegister
                : () => {
                    const requestedPersona = new URLSearchParams(window.location.search).get("persona");
                    const persona =
                      requestedPersona === "student" ||
                      requestedPersona === "parent" ||
                      requestedPersona === "professor" ||
                      requestedPersona === "other"
                        ? requestedPersona
                        : "student";
                    router.push("/register/method?persona=" + persona);
                  }
            }
          />
          <div className="mt-6 overflow-visible">
            <div className="px-0 py-0 sm:px-0 sm:py-0">
              {!verificationMode ? (
                <>
                  <form onSubmit={handleRegister} className="space-y-4" noValidate>
                    {/* Nombre */}
                    <div>
                      <label
                        htmlFor="register-name"
                        className="mb-1.5 block text-[13px] font-medium text-neutral-300"
                      >
                        Nombre completo
                      </label>

                      <div className="relative">


                        <input
                          id="register-name"
                          name="name"
                          type="text"
                          autoComplete="name"
                          minLength={2}
                          maxLength={120}
                          placeholder="Tu nombre completo"
                          value={name}
                          onChange={(event) => {
                            setName(event.target.value.slice(0, 120));
                            setError("");
                          }}
                          className={`h-[52px] w-full rounded-xl border bg-[#111111] px-3 text-[14px] outline-none transition ${nameInvalid ? "border-red-500 focus:border-red-500" : "border-white/[0.12] focus:border-neutral-500"}`}
                          required
                        />
                      </div>
                      <p className="mt-1 flex justify-end text-[10px] tabular-nums text-neutral-500">
                        {name.length}/120
                      </p>
                    </div>

                    {/* Correo */}
                    <div>
                      <label
                        htmlFor="register-email"
                        className="mb-1.5 block text-[13px] font-medium text-neutral-300"
                      >
                        Correo electrónico
                      </label>

                      <div className="relative">


                        <input
                          id="register-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          inputMode="email"
                          autoCapitalize="none"
                          spellCheck={false}
                          maxLength={254}
                          placeholder="tu@correo.com"
                          value={email}
                          onChange={(event) => {
                            setEmail(event.target.value);
                            setEmailPolicyMessage("");
                            setError("");
                          }}
                          aria-invalid={emailInvalid}
                          aria-describedby={emailPolicyMessage ? "register-email-feedback" : undefined}
                          className={`h-[52px] w-full rounded-xl border bg-[#111111] px-3 text-[14px] outline-none transition ${emailInvalid ? "border-white/35 focus:border-white/50" : "border-white/[0.12] focus:border-neutral-500"}`}
                          required
                        />
                      </div>

                      {emailPolicyMessage && (
                        <div
                          id="register-email-feedback"
                          role="alert"
                          aria-live="polite"
                          className="mt-2 border-l border-white/25 py-0.5 pl-3"
                        >
                          <p className="text-[10px] font-semibold tracking-[0.04em] text-neutral-300">
                            Correo no admitido
                          </p>
                          <p className="mt-0.5 text-[11px] leading-[1.55] text-neutral-500">
                            {emailPolicyMessage}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Contraseña */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor="register-password"
                          className="text-[13px] font-medium text-neutral-300"
                        >
                          Contraseña
                        </label>

                        <span className="text-[9px] text-neutral-500">
                          Mínimo 15 caracteres
                        </span>
                      </div>

                      <div className="relative">


                        <input
                          id="register-password"
                          name="password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          minLength={15}
                          placeholder="Crea una contraseña segura"
                          value={password}
                          onFocus={() => setPasswordFocused(true)}
                          onBlur={() => {
                            if (!password) setPasswordFocused(false);
                          }}
                          onChange={(event) => {
                            setPassword(event.target.value);
                            setError("");
                          }}
                          className={`h-[52px] w-full rounded-xl border bg-[#111111] pl-3 pr-10 text-[14px] outline-none transition ${passwordInvalid ? "border-red-500 focus:border-red-500" : "border-white/[0.12] focus:border-neutral-500"}`}
                          required
                        />

                        <button
                          type="button"
                          onClick={() => setShowPassword((previous) => !previous)}
                          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-neutral-500 transition hover:text-white"
                          aria-label={
                            showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                          }
                        >
                          {showPassword ? (
                            <EyeOff size={16} />
                          ) : (
                            <Eye size={16} />
                          )}
                        </button>
                      </div>

                      {/* Requisitos ocultos hasta entrar en el campo */}
                      {(passwordFocused || password.length > 0) && (
                        <div className="mt-2 rounded-lg border border-white/[0.09] bg-white/[0.025] p-2.5">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-[10px] font-medium text-neutral-300">
                              Requisitos de contraseña
                            </span>
                            <span className="text-[9px] tabular-nums text-neutral-500">
                              {passwordStrength}/5
                            </span>
                          </div>

                          <div className="mb-2 flex gap-1">
                            {[1, 2, 3, 4, 5].map((level) => (
                              <span
                                key={level}
                                className={`h-[3px] flex-1 rounded-full ${
                                  passwordStrength >= level
                                    ? "bg-neutral-200"
                                    : "bg-white/10"
                                }`}
                              />
                            ))}
                          </div>

                          <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
                            {passwordRequirements.map((requirement) => (
                              <div
                                key={requirement.label}
                                className="flex items-center gap-1.5"
                              >
                                <span
                                  className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                                    requirement.valid
                                      ? "border-neutral-200 bg-neutral-200 text-black"
                                      : "border-neutral-700 text-transparent"
                                  }`}
                                >
                                  {requirement.valid && (
                                    <Check size={9} strokeWidth={3} />
                                  )}
                                </span>

                                <span
                                  className={`text-[9px] ${
                                    requirement.valid
                                      ? "text-neutral-200"
                                      : "text-neutral-500"
                                  }`}
                                >
                                  {requirement.label}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Confirmación */}
                    <div>
                      <label
                        htmlFor="register-confirm-password"
                        className="mb-1.5 block text-[13px] font-medium text-neutral-300"
                      >
                        Confirmar contraseña
                      </label>

                      <div className="relative">


                        <input
                          id="register-confirm-password"
                          name="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          autoComplete="new-password"
                          minLength={15}
                          placeholder="Repite tu contraseña"
                          value={confirmPassword}
                          onChange={(event) => {
                            setConfirmPassword(event.target.value);
                            setError("");
                          }}
                          className={`h-[52px] w-full rounded-xl border bg-[#111111] pl-3 pr-10 text-[14px] outline-none transition ${confirmPasswordInvalid ? "border-red-500 focus:border-red-500" : "border-white/[0.12] focus:border-neutral-500"}`}
                          required
                        />

                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((previous) => !previous)}
                          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-neutral-500 transition hover:text-white"
                          aria-label={
                            showConfirmPassword
                              ? "Ocultar confirmación"
                              : "Mostrar confirmación"
                          }
                        >
                          {showConfirmPassword ? (
                            <EyeOff size={16} />
                          ) : (
                            <Eye size={16} />
                          )}
                        </button>
                      </div>

                      {confirmPassword.length > 0 && (
                        <p className="mt-1.5 text-[10px] text-neutral-400">
                          {confirmPassword === password
                            ? "Las contraseñas coinciden."
                            : "Las contraseñas todavía no coinciden."}
                        </p>
                      )}
                    </div>

                    {/* Turnstile se ejecuta al enviar el formulario; no ocupa espacio visual. */}
                    {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
                      <Turnstile
                        ref={registerCaptchaRef}
                        key={`register-captcha-${captchaKey}`}
                        siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                        onWidgetLoad={() => setCaptchaReady(true)}
                        onSuccess={(token) => {
                          setCaptchaToken(token);
                          setCaptchaClientError("");
                          setError("");
                          registerCaptchaWaiterRef.current?.resolve(token);
                        }}
                        onExpire={() => {
                          setCaptchaToken("");
                          registerCaptchaWaiterRef.current?.reject(new Error("TURNSTILE_EXPIRED"));
                        }}
                        onError={(errorCode) => {
                          console.warn("[PeakScore] Turnstile signup widget error.", errorCode);
                          setCaptchaToken("");
                          setCaptchaClientError(String(errorCode));
                          registerCaptchaWaiterRef.current?.reject(new Error("TURNSTILE_WIDGET_ERROR"));
                        }}
                        options={{
                          language: "es",
                          size: "invisible",
                          execution: "execute",
                          appearance: "interaction-only",
                        }}
                      />
                    )}

                    {error && (
                      <div
                        role="alert"
                        aria-live="polite"
                        className="border-l border-white/25 py-0.5 pl-3 text-[11px] leading-5 text-neutral-400"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="flex h-[45px] w-full items-center justify-center rounded-lg bg-white px-4 text-[12px] font-semibold text-black transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-45 sm:text-[13px]"
                    >
                      {loading ? "Verificando y creando cuenta..." : "Crear cuenta"}
                    </button>
                    <p className="px-2 text-center text-[10px] leading-4 text-neutral-500">
                      Al continuar, aceptas nuestros{" "}
                      <Link href="/terminos-y-condiciones" className="underline underline-offset-2 hover:text-white">
                        Términos de servicio
                      </Link>
                      {" "}y{" "}
                      <Link href="/politica-de-privacidad" className="underline underline-offset-2 hover:text-white">
                        Política de privacidad
                      </Link>.
                    </p>
                  </form>

                  <p className="mt-4 text-center text-[11px] text-neutral-400">
                    ¿Ya tienes una cuenta?{" "}
                    <Link
                      href="/login"
                      className="font-medium text-white underline decoration-neutral-600 underline-offset-4 hover:decoration-white"
                    >
                      Iniciar sesión
                    </Link>
                  </p>
                </>
              ) : (
                <>

                  <div className="rounded-lg border border-white/[0.10] bg-white/[0.025] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-neutral-400">
                        Tiempo restante
                      </span>
                      <span className="text-[12px] font-medium tabular-nums">
                        {formatTime(verificationSeconds)}
                      </span>
                    </div>

                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-neutral-200 transition-all"
                        style={{
                          width: `${Math.max(
                            0,
                            (verificationSeconds / 600) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <form
                    onSubmit={handleVerifyCode}
                    className="mt-4 space-y-3.5"
                  >
                    <div>
                      <label
                        htmlFor="verification-code"
                        className="mb-1.5 block text-[13px] font-medium text-neutral-300"
                      >
                        Código de verificación
                      </label>

                      <input
                        id="verification-code"
                        name="verificationCode"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{8}"
                        maxLength={8}
                        required
                        value={verificationCode}
                        onChange={(event) => {
                          setVerificationCode(
                            event.target.value.replace(/\D/g, "").slice(0, 8)
                          );
                          setVerificationError("");
                        }}
                        placeholder="00000000"
                        className="h-[48px] w-full rounded-lg border border-white/[0.12] bg-[#111111] px-4 text-center text-xl font-semibold tracking-[0.3em] text-white outline-none focus:border-neutral-500"
                      />
                    </div>

                    {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
                      <div className="mt-2 flex min-h-0 justify-center" aria-label="Verificación de seguridad">
                        <Turnstile
                          ref={registerCaptchaRef}
                          key={`verification-captcha-${captchaKey}`}
                          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                          onWidgetLoad={() => setCaptchaReady(true)}
                          onSuccess={(token) => {
                            setCaptchaToken(token);
                            setCaptchaClientError("");
                            setVerificationError("");
                            registerCaptchaWaiterRef.current?.resolve(token);
                          }}
                          onExpire={() => {
                            setCaptchaToken("");
                            registerCaptchaWaiterRef.current?.reject(new Error("TURNSTILE_EXPIRED"));
                          }}
                          onError={(errorCode) => {
                            console.warn("[PeakScore] Turnstile email verification widget error.", errorCode);
                            setCaptchaToken("");
                            setCaptchaClientError(String(errorCode));
                            registerCaptchaWaiterRef.current?.reject(new Error("TURNSTILE_WIDGET_ERROR"));
                          }}
                          options={{
                            language: "es",
                            size: "compact",
                            theme: "dark",
                            execution: "execute",
                            appearance: "interaction-only",
                          }}
                        />
                      </div>
                    )}

                    {verificationError && (
                      <div
                        role="alert"
                        className="border-l border-white/25 py-0.5 pl-3 text-[11px] leading-5 text-neutral-400"
                      >
                        {verificationError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={
                        verificationLoading ||
                        verificationCode.length !== 8 ||
                        verificationSeconds <= 0
                      }
                      className="flex h-[45px] w-full items-center justify-center gap-2 rounded-lg bg-white px-4 text-[12px] font-semibold text-black transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {verificationLoading ? (
                        <>
                          <LoaderCircle size={16} className="animate-spin" />
                          Verificando...
                        </>
                      ) : (
                        <>Verificar correo</>
                      )}
                    </button>
                  </form>

                  <div className="mt-4 text-center">
                    <button
                      type="button"
                      onClick={handleResendCode}
                      disabled={verificationLoading || resendCooldown > 0}
                      className="text-[13px] font-medium text-neutral-300 hover:text-white disabled:cursor-not-allowed disabled:text-neutral-600"
                    >
                      {resendCooldown > 0
                        ? `Reenviar código en ${resendCooldown}s`
                        : "Reenviar código"}
                    </button>
                  </div>

                  <p className="mt-4 text-center text-[10px] leading-5 text-neutral-500">
                    Si no encuentras el mensaje, revisa la carpeta de spam.
                  </p>
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
