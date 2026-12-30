
"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bug,
  ChevronDown,
  LogOut,
  Menu,
  NotebookPen,
  ShieldCheck,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";

import PeakScoreMusicPlayer from "./PeakScoreMusicPlayer";
import styles from "./GlobalNavbar.module.css";
import type { GlobalTheme } from "./navbar-types";
import { supabase } from "@/lib/supabase/browser";

export type { GlobalTheme } from "./navbar-types";

type ProfileData = {
  id: string;
  fullName: string | null;
  email: string | null;
  avatarUrl: string | null;
  streak: number;
  coins: number;
  // Debe proceder de una comprobación confiable del servidor.
  isAdmin?: boolean;
};

type DropdownName = "learn" | "explore" | "practice" | "community" | null;

type NavigationItem = {
  href: string;
  label: string;
  description: string;
};

const THEME_STORAGE_KEY = "peakscore-theme";

function discardNavbarDiagnostic(_message: string, _details?: unknown) {
  void _message;
  void _details;
  // Backend diagnostics stay out of the browser console and visible UI.
}

const COMMUNITY_DEFAULT_AVATAR = "/avatars/default-user.png";
const CREATOR_DEFAULT_AVATAR = "/images/branding/peakscore-navbar-logo.png";

function isGoogleHostedAvatar(src: string | null | undefined): boolean {
  if (!src) return false;

  try {
    const hostname = new URL(src).hostname.toLowerCase();
    return hostname === "googleusercontent.com" || hostname.endsWith(".googleusercontent.com");
  } catch {
    return false;
  }
}

const LEARN_ITEMS: NavigationItem[] = [
  {
    href: "/aprender/el-dorado",
    label: "El Dorado",
    description: "Juega la aventura de Los Saberes Perdidos.",
  },
  {
    href: "/aprender/juegos",
    label: "Minijuegos",
    description: "Aprende jugando y resuelve desafíos.",
  },
  {
    href: "/aprender/mira-y-aprende",
    label: "Mira y aprende",
    description: "Descubre cursos y videos por materia.",
  },
];

const EXPLORE_ITEMS: NavigationItem[] = [
  {
    href: "/pase",
    label: "Pase de batalla",
    description: "Gana estrellas y desbloquea recompensas.",
  },
  {
    href: "/mercado",
    label: "Mercado",
    description: "Explora artículos y personaliza tu avatar.",
  },
];

const PRACTICE_ITEMS: NavigationItem[] = [
  {
    href: "/simulacros",
    label: "Simulacros",
    description: "Practica con pruebas tipo ICFES y mide tu progreso.",
  },
  {
    href: "/batalla",
    label: "Batalla",
    description: "Enfréntate a jefes y supera desafíos especiales.",
  },
];

const COMMUNITY_ITEMS: NavigationItem[] = [
  {
    href: "/comunidad/ranking",
    label: "Ranking",
    description: "Consulta tu posición en la comunidad.",
  },
  {
    href: "/comunidad",
    label: "Comunidad",
    description: "Explora el espacio social de PeakScore.",
  },
];

function isGlobalTheme(value: unknown): value is GlobalTheme {
  return value === "light" || value === "dark";
}

let themeTransitionTimer: number | null = null;

function applyGlobalThemeImmediately(nextTheme: GlobalTheme) {
  const root = document.documentElement;
  root.dataset.theme = nextTheme;
  root.classList.toggle("dark", nextTheme === "dark");
  root.classList.add("ps-theme-switching");

  if (themeTransitionTimer !== null) {
    window.clearTimeout(themeTransitionTimer);
  }
  themeTransitionTimer = window.setTimeout(() => {
    root.classList.remove("ps-theme-switching");
    themeTransitionTimer = null;
  }, 180);
}

/* ============================================================
   TEMA GLOBAL
   ============================================================ */

function subscribeTheme(callback: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) {
      applyGlobalThemeImmediately(getThemeSnapshot());
      callback();
    }
  };

  const handleThemeChange = (event: Event) => {
    const nextTheme = (event as CustomEvent<GlobalTheme>).detail;

    if (!isGlobalTheme(nextTheme)) return;

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // El tema también funciona durante esta sesión.
    }

    applyGlobalThemeImmediately(nextTheme);
    callback();
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(
    "peakscore-theme-change",
    handleThemeChange,
  );

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(
      "peakscore-theme-change",
      handleThemeChange,
    );
  };
}

function getThemeSnapshot(): GlobalTheme {
  try {
    const savedTheme = window.localStorage.getItem(
      THEME_STORAGE_KEY,
    );

    return isGlobalTheme(savedTheme) ? savedTheme : "dark";
  } catch {
    return "dark";
  }
}

function getServerThemeSnapshot(): GlobalTheme {
  return "dark";
}

function publishThemeChange(nextTheme: GlobalTheme) {
  try {
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      nextTheme,
    );
  } catch {
    // El tema también funciona durante esta sesión.
  }

  applyGlobalThemeImmediately(nextTheme);
  window.dispatchEvent(
    new CustomEvent<GlobalTheme>("peakscore-theme-change", {
      detail: nextTheme,
    }),
  );
}

/* ============================================================
   UTILIDADES DE NAVEGACIÓN
   ============================================================ */

function isActivePath(pathname: string, href: string) {
  return (
    pathname === href ||
    pathname.startsWith(`${href}/`)
  );
}

export default function GlobalNavbar() {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const rootRef = useRef<HTMLElement | null>(null);

  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);

  const [openDropdown, setOpenDropdown] =
    useState<DropdownName>(null);

  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bugOpen, setBugOpen] = useState(false);

  const isDark = theme === "dark";
  const displayName =
    profile?.fullName?.trim() || "Estudiante";

  const email = profile?.email ?? "";

  const isCreatorArea =
    pathname === "/profesor" || pathname.startsWith("/profesor/");
  const profileAvatarUrl =
    profile?.avatarUrl && !isGoogleHostedAvatar(profile.avatarUrl)
      ? profile.avatarUrl
      : COMMUNITY_DEFAULT_AVATAR;
  const navbarAvatarSrc = isCreatorArea
    ? CREATOR_DEFAULT_AVATAR
    : profileAvatarUrl;

  /* ============================================================
     APLICAR TEMA AL DOCUMENTO
     ============================================================ */

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    document.documentElement.classList.toggle(
      "dark",
      theme === "dark",
    );
  }, [theme]);

  /* ============================================================
     PERFIL DEL NAVBAR: RESOLUCIÓN LOCAL + UNA CONSULTA RLS
     ============================================================ */

  useEffect(() => {
    let active = true;

    const loadNavbarProfile = async () => {
      if (!navigator.onLine) {
        setProfileLoading(false);
        return;
      }
      try {
        // getSession reads the persisted browser session locally. Only the
        // profile summary makes a network request, scoped to the user by id.
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (!active) return;
        if (sessionError || !session?.user) {
          setIsAuthenticated(false);
          setProfile(null);
          return;
        }

        const user = session.user;
        const { data: profileRow, error: profileError } = await supabase
          .from("profiles")
          .select("id,full_name,email,avatar_url,streak,coins")
          .eq("id", user.id)
          .maybeSingle();
        if (!active) return;
        if (profileError) throw profileError;

        const normalizedEmail = (user.email ?? "").trim().toLowerCase();
        setProfile({
          id: profileRow?.id ?? user.id,
          fullName: profileRow?.full_name ?? (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : null),
          email: profileRow?.email ?? user.email ?? null,
          avatarUrl: profileRow?.avatar_url ?? (typeof user.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null),
          streak: Number(profileRow?.streak ?? 0),
          coins: Number(profileRow?.coins ?? 0),
          isAdmin: normalizedEmail === "aragonyostynsena07@gmail.com",
        });
        setIsAuthenticated(true);
      } catch (error) {
        if (!active) return;
        discardNavbarDiagnostic("[Navbar] Could not load the lightweight profile summary.", error);
        setProfile(null);
        setIsAuthenticated(false);
      } finally {
        if (active) setProfileLoading(false);
      }
    };

    void loadNavbarProfile();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    let refreshQueued = false;

    const refreshNavbarProfile = async () => {
      if (!navigator.onLine) {
        setProfileLoading(false);
        return;
      }
      setProfileLoading(true);
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (!mounted) return;
        if (sessionError || !session?.user) {
          setProfile(null);
          setIsAuthenticated(false);
          return;
        }

        const user = session.user;
        const { data: profileRow, error: profileError } = await supabase
          .from("profiles")
          .select("id,full_name,email,avatar_url,streak,coins")
          .eq("id", user.id)
          .maybeSingle();
        if (!mounted) return;
        if (profileError) throw profileError;

        const normalizedEmail = (user.email ?? "").trim().toLowerCase();
        setProfile({
          id: profileRow?.id ?? user.id,
          fullName: profileRow?.full_name ?? (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : null),
          email: profileRow?.email ?? user.email ?? null,
          avatarUrl: profileRow?.avatar_url ?? (typeof user.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null),
          streak: Number(profileRow?.streak ?? 0),
          coins: Number(profileRow?.coins ?? 0),
          isAdmin: normalizedEmail === "aragonyostynsena07@gmail.com",
        });
        setIsAuthenticated(true);
      } catch (error) {
        if (mounted) {
          discardNavbarDiagnostic("[Navbar] Could not refresh the lightweight profile summary.", error);
          setProfile(null);
          setIsAuthenticated(false);
        }
      } finally {
        if (mounted) setProfileLoading(false);
      }
    };

    const handleNetworkOnline = () => {
      if (mounted) void refreshNavbarProfile();
    };
    const handleCreatorProfileUpdated = () => {
      if (mounted) void refreshNavbarProfile();
    };
    window.addEventListener("online", handleNetworkOnline);
    window.addEventListener("peakscore-profile-updated", handleCreatorProfileUpdated);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (!mounted) return;

      if (event === "SIGNED_OUT") {
        setProfile(null);
        setIsAuthenticated(false);
        setProfileLoading(false);
        setProfileOpen(false);
        setOpenDropdown(null);
        setMobileOpen(false);
        return;
      }

      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        setIsAuthenticated(true);
        void refreshNavbarProfile();
      }

      if (
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED"
      ) {
        if (refreshQueued) return;
        refreshQueued = true;
        queueMicrotask(() => {
          refreshQueued = false;
          if (mounted && navigator.onLine) router.refresh();
        });
      }
    });

    return () => {
      mounted = false;
      window.removeEventListener("online", handleNetworkOnline);
      window.removeEventListener("peakscore-profile-updated", handleCreatorProfileUpdated);
      subscription.unsubscribe();
    };
  }, [router]);

  /* ============================================================
     CERRAR MENÚS
     ============================================================ */

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;

      const mobileDrawer = document.getElementById("peakscore-mobile-navigation-drawer");
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        !mobileDrawer?.contains(target)
      ) {
        setOpenDropdown(null);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;

      setOpenDropdown(null);
      setProfileOpen(false);
      setMobileOpen(false);
      setBugOpen(false);
    }

    document.addEventListener(
      "mousedown",
      handlePointerDown,
    );

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener(
        "mousedown",
        handlePointerDown,
      );

      window.removeEventListener(
        "keydown",
        handleEscape,
      );
    };
  }, []);

  /* ============================================================
     MODAL DE REPORTE DE BUG
     ============================================================ */

  useEffect(() => {
    if (!bugOpen) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [bugOpen]);

  function closeMenus() {
    setOpenDropdown(null);
    setProfileOpen(false);
    setMobileOpen(false);
  }

  function toggleDropdown(
    name: Exclude<DropdownName, null>,
  ) {
    setProfileOpen(false);

    setOpenDropdown((current) =>
      current === name ? null : name,
    );
  }

  function handleThemeToggle() {
    publishThemeChange(
      theme === "dark" ? "light" : "dark",
    );
  }

  /* ============================================================
     CERRAR SESIÓN
     ============================================================ */

  async function handleLogout() {
    closeMenus();
    if (!navigator.onLine) return;

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        discardNavbarDiagnostic(
          "[GlobalNavbar] Error cerrando sesión:",
          error,
        );

        return;
      }

      setProfile(null);
      router.push("/login");
    } catch (error) {
      discardNavbarDiagnostic(
        "[GlobalNavbar] Error inesperado al cerrar sesión:",
        error,
      );
    }
  }

  const baseNavClass =
    "flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[14px] font-extrabold transition-colors";

  const normalNavClass = isDark
    ? "text-white/75 hover:bg-white/[0.06] hover:text-white"
    : "text-slate-700 hover:bg-slate-100 hover:text-slate-950";

  const activeNavClass = isDark
    ? "bg-violet-500/15 text-white"
    : "bg-violet-50 text-violet-800";

  return (
    <>
      <header
        ref={rootRef}
        data-peakscore-global-navbar="true"
        className={`sticky top-0 z-[1000] block w-full shrink-0 border-b backdrop-blur-xl ${
          isDark
            ? "border-white/10 bg-[#10101b]/95"
            : "border-slate-200 bg-white/95"
        }`}
        style={{ position: "sticky", top: 0, zIndex: 1000, display: "block", visibility: "visible", opacity: 1 }}
      >
        <nav
          aria-label="Navegación principal"
          className="relative flex min-h-[76px] w-full items-center gap-3 px-3 sm:px-6 lg:px-8"
        >
          {/* LOGO */}
          <Link
            href="/"
            aria-label="PeakScore, inicio"
            onClick={closeMenus}
            className="group flex shrink-0 items-center gap-2"
          >
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
              <Image
                src="/images/branding/peakscore-navbar-logo.png"
                alt=""
                fill
                priority
                sizes="40px"
                unoptimized
                className="object-contain"
              />
            </span>

            <span
              className={`text-[19px] font-black tracking-[-0.04em] transition-opacity max-[359px]:hidden group-hover:opacity-80 sm:text-[21px] ${
                isDark ? "text-white" : "text-slate-950"
              }`}
            >
              PeakScore
            </span>
          </Link>

        <div
          className="global-navbar-desktop-options min-w-0 flex-1 items-center justify-center px-2"
          role="navigation"
          aria-label="Opciones de la plataforma"
        >
          {/* NAVEGACIÓN CENTRAL */}
          <div className="flex min-w-0 items-center justify-center gap-0.5">
            <div className="flex min-w-0 items-center gap-0.5">
              {/* APRENDE */}
              <div
                className="relative after:absolute after:left-0 after:right-0 after:top-full after:h-2 after:content-['']"
                onMouseEnter={() =>
                  setOpenDropdown("learn")
                }
                onMouseLeave={() => setOpenDropdown(null)}
                onFocus={() => setOpenDropdown("learn")}
              >
                <button
                  type="button"
                  onClick={() => toggleDropdown("learn")}
                  aria-expanded={openDropdown === "learn"}
                  className={`${baseNavClass} ${normalNavClass}`}
                >
                  Aprende

                  <ChevronDown
                    className={`h-3.5 w-3.5 opacity-55 transition-transform ${
                      openDropdown === "learn"
                        ? "rotate-180"
                        : ""
                    }`}
                  />
                </button>

                {openDropdown === "learn" && (
                  <DropdownPanel
                    dark={isDark}
                    items={LEARN_ITEMS}
                    onClose={() => setOpenDropdown(null)}
                  />
                )}
              </div>

              {/* ============================================================
                  EXPLORA
              ============================================================ */}
              <div
                className="relative after:absolute after:left-0 after:right-0 after:top-full after:h-2 after:content-['']"
                onMouseEnter={() => setOpenDropdown("explore")}
                onMouseLeave={() => setOpenDropdown(null)}
                onFocus={() => setOpenDropdown("explore")}
              >
                <button
                  type="button"
                  onClick={() => toggleDropdown("explore")}
                  aria-expanded={openDropdown === "explore"}
                  className={`${baseNavClass} ${
                    isActivePath(pathname, "/pase") || isActivePath(pathname, "/mercado")
                      ? activeNavClass
                      : normalNavClass
                  }`}
                >
                  Explora
                  <ChevronDown
                    className={`h-3.5 w-3.5 opacity-55 transition-transform ${
                      openDropdown === "explore" ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {openDropdown === "explore" && (
                  <DropdownPanel
                    dark={isDark}
                    items={EXPLORE_ITEMS}
                    onClose={() => setOpenDropdown(null)}
                  />
                )}
              </div>

              {/* PRÁCTICA */}
              <div
                className="relative after:absolute after:left-0 after:right-0 after:top-full after:h-2 after:content-['']"
                onMouseEnter={() => setOpenDropdown("practice")}
                onMouseLeave={() => setOpenDropdown(null)}
                onFocus={() => setOpenDropdown("practice")}
              >
                <button
                  type="button"
                  onClick={() => toggleDropdown("practice")}
                  aria-expanded={openDropdown === "practice"}
                  className={`${baseNavClass} ${
                    isActivePath(pathname, "/simulacros") || isActivePath(pathname, "/batalla")
                      ? activeNavClass
                      : normalNavClass
                  }`}
                >
                  Práctica
                  <ChevronDown
                    className={`h-3.5 w-3.5 opacity-55 transition-transform ${
                      openDropdown === "practice" ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {openDropdown === "practice" && (
                  <DropdownPanel
                    dark={isDark}
                    items={PRACTICE_ITEMS}
                    onClose={() => setOpenDropdown(null)}
                  />
                )}
              </div>

              {/* PROGRESO */}
              <Link
                href="/progreso"
                onClick={closeMenus}
                className={`${baseNavClass} ${
                  isActivePath(pathname, "/progreso")
                    ? activeNavClass
                    : normalNavClass
                }`}
              >
                Progreso
              </Link>

              {/* RETOS */}
              <Link
                href="/retos"
                onClick={closeMenus}
                className={`${baseNavClass} ${
                  isActivePath(pathname, "/retos")
                    ? activeNavClass
                    : normalNavClass
                }`}
              >
                Retos
              </Link>

              {/* COMUNIDAD */}
              <div
                className="relative after:absolute after:left-0 after:right-0 after:top-full after:h-2 after:content-['']"
                onMouseEnter={() => setOpenDropdown("community")}
                onMouseLeave={() => setOpenDropdown(null)}
                onFocus={() =>
                  setOpenDropdown("community")
                }
              >
                <button
                  type="button"
                  onClick={() => toggleDropdown("community")}
                  aria-expanded={
                    openDropdown === "community"
                  }
                  className={`${baseNavClass} ${normalNavClass}`}
                >
                  Comunidad

                  <ChevronDown
                    className={`h-3.5 w-3.5 opacity-55 transition-transform ${
                      openDropdown === "community"
                        ? "rotate-180"
                        : ""
                    }`}
                  />
                </button>

                {openDropdown === "community" && (
                  <DropdownPanel
                    dark={isDark}
                    items={COMMUNITY_ITEMS}
                    onClose={() => setOpenDropdown(null)}
                  />
                )}
              </div>

              {/* CREATOR STUDIO */}
              <Link
                href="/profesor"
                onClick={closeMenus}
                className={`${baseNavClass} ${isActivePath(pathname, "/profesor") ? activeNavClass : normalNavClass}`}
              >
                Creator
              </Link>

              {/* PRECIOS */}
              <Link
                href="/precios"
                onClick={closeMenus}
                className={`${baseNavClass} font-black ${
                  isDark
                    ? "bg-gradient-to-r from-cyan-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent"
                    : "bg-gradient-to-r from-emerald-600 via-cyan-600 to-violet-600 bg-clip-text text-transparent"
                }`}
              >
                Precios
              </Link>

              {/* BUG: justo al lado de PRECIOS */}
              <button
                type="button"
                onClick={() => {
                  closeMenus();
                  setBugOpen(true);
                }}
                className={`${baseNavClass} ${normalNavClass}`}
                aria-label="Reportar un bug"
                title="Reportar un bug"
              >
                Bug
              </button>
            </div>
          </div>


        </div>

          {/* CONTROLES DEL LADO DERECHO */}
          <div
            data-peakscore-global-navbar-actions="true"
            className="global-navbar-actions ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1"
          >
            {/* TEMA GLOBAL — Uiverse pixel coin switch */}
            <label
              className={styles.pixelToggleLabel}
              htmlFor="peakscore-theme-pixel-toggle"
              title={isDark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
            >
              <input
                id="peakscore-theme-pixel-toggle"
                className={styles.pixelCheckbox}
                type="checkbox"
                role="switch"
                checked={!isDark}
                onChange={handleThemeToggle}
                aria-label={isDark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
              />

              <span className={styles.pixelToggleTrack} aria-hidden="true">
                <span className={`${styles.indicatorWrapper} ${styles.indicatorOnWrap}`}>
                  <svg viewBox="0 0 8 8" className={styles.pixelIndicator} fill="currentColor">
                    <path d="M1,4h2v2H1zm1,1h2v2H2zm1,1h2v2H3zm1,-2h2v3H4zm1,-2h2v3H5zm1,-2h2v3H6z" />
                  </svg>
                </span>

                <span className={`${styles.indicatorWrapper} ${styles.indicatorOffWrap}`}>
                  <svg viewBox="0 0 8 8" className={styles.pixelIndicator} fill="currentColor">
                    <path d="M3,3h2v2H3zM2,2h2v2H2zM1,1h2v2H1zM4,2h2v2H4zM5,1h2v2H5zM2,4h2v2H2zM1,5h2v2H1zM4,4h2v2H4zM5,5h2v2H5z" />
                  </svg>
                </span>

                <span className={styles.pixelCoinThumb}>
                  <span className={`${styles.faceSvg} ${styles.faceSad}`}>
                    <svg viewBox="0 0 16 16" fill="currentColor">
                      <path d="M3,2h3v1H3zm7,1h3v-1h-3z" />
                      <path d="M4,4h2v3H4zm6,0h2v3h-2z" />
                      <path d="M3,11h2v2H3zm8,0h2v2h-2zm-6,-2h6v2H5z" />
                    </svg>
                  </span>
                  <span className={`${styles.faceSvg} ${styles.faceHappy}`}>
                    <svg viewBox="0 0 16 16" fill="currentColor">
                      <path d="M3,2h3v1H3zm7,0h3v1h-3z" />
                      <path d="M4,4h2v3H4zm6,0h2v3h-2z" />
                      <path d="M3,9h2v2H3zm8,0h2v2h-2zm-6,2h6v2H5z" />
                    </svg>
                  </span>
                </span>
              </span>
            </label>

            {/* REPRODUCTOR GLOBAL */}
            <PeakScoreMusicPlayer
              theme={theme}
              isAuthenticated={isAuthenticated}
              isAuthLoading={profileLoading}
            />

            {/* PERFIL */}
            <div className="relative">
              {profile ? (
              <button
                type="button"
                onClick={() => {
                  setOpenDropdown(null);
                  setMobileOpen(false);
                  setProfileOpen((current) => !current);
                }}
                aria-label="Abrir menú de usuario"
                aria-expanded={profileOpen}
                className={`relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border transition ${
                  isDark
                    ? "border-white/15 bg-white/[0.05] hover:border-violet-300/50"
                    : "border-slate-200 bg-slate-100 hover:border-violet-400"
                }`}
              >
                <Image
                  src={navbarAvatarSrc}
                  alt={isCreatorArea ? "PeakScore" : displayName}
                  fill
                  sizes="40px"
                  className={isCreatorArea ? "object-contain p-1" : "object-cover"}
                />
              </button>
              ) : profileLoading ? (
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full border ${isDark ? "border-white/10 bg-white/[0.04]" : "border-slate-200 bg-slate-100"}`}
                  aria-label="Preparando perfil"
                  role="status"
                >
                  <span className={`h-4 w-4 rounded-full ${isDark ? "bg-white/15" : "bg-slate-300"} animate-pulse`}/>
                </span>
              ) : isAuthenticated ? (
                <button
                  type="button"
                  aria-label="Menú de usuario"
                  className={`flex h-10 w-10 items-center justify-center rounded-full border ${isDark ? "border-white/15 bg-white/[0.05] text-white/80" : "border-slate-200 bg-slate-100 text-slate-600"}`}
                  onClick={() => setProfileOpen((current) => !current)}
                >
                  <UserRound className="h-4 w-4"/>
                </button>
              ) : (
                <Link
                  href="/register?fresh=1"
                  onClick={closeMenus}
                  className={`flex h-10 items-center justify-center rounded-xl px-5 text-sm font-extrabold transition ${
                    isDark
                      ? "bg-violet-500 text-white hover:bg-violet-400"
                      : "bg-violet-600 text-white hover:bg-violet-700"
                  }`}
                >
                  Unirme
                </Link>
              )}

              {profile && profileOpen && (
                <div
                  className={`absolute right-0 top-[50px] z-[170] w-[min(340px,calc(100vw-20px))] overflow-hidden rounded-2xl border shadow-2xl ${
                    isDark
                      ? "border-white/10 bg-[#11101f] shadow-black/50"
                      : "border-slate-200 bg-white shadow-slate-300/40"
                  }`}
                >
                  {/* CABECERA DEL PERFIL */}
                  <div
                    className={`flex items-center gap-3 border-b p-4 ${
                      isDark
                        ? "border-white/10"
                        : "border-slate-200"
                    }`}
                  >
                    <div
                      className={`relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl ${
                        isDark
                          ? "bg-gradient-to-br from-cyan-500 via-blue-500 to-violet-600"
                          : "bg-gradient-to-br from-cyan-100 via-blue-100 to-violet-100"
                      }`}
                    >
                      <Image
                        src={navbarAvatarSrc}
                        alt={isCreatorArea ? "PeakScore" : displayName}
                        fill
                        sizes="48px"
                        className={isCreatorArea ? "object-contain p-1" : "object-cover"}
                      />
                    </div>

                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm font-black ${
                          isDark
                            ? "text-white"
                            : "text-slate-950"
                        }`}
                      >
                        {displayName}
                      </p>

                      <p
                        className={`mt-1 truncate text-[11px] ${
                          isDark
                            ? "text-white/45"
                            : "text-slate-500"
                        }`}
                      >
                        {email || "Tu espacio en PeakScore"}
                      </p>
                    </div>
                  </div>

                  {/* RACHA Y SALDO REAL */}
                  {profile && (
                    <div
                      className={`grid grid-cols-2 border-b ${
                        isDark
                          ? "border-white/10"
                          : "border-slate-200"
                      }`}
                    >
                      <Link
                        href="/perfil/racha"
                        aria-label={`Tu racha: ${profile.streak} ${profile.streak === 1 ? "día" : "días"}`}
                        className={`flex min-w-0 items-center gap-2 border-r px-3 py-3 ${
                          isDark
                            ? "border-white/10"
                            : "border-slate-200"
                        }`}
                      >
                        <div className="relative h-9 w-9 shrink-0">
                          <Image
                            src="/dashboard/racha-pixel.webp"
                            alt="Racha"
                            fill
                            sizes="36px"
                            className="object-contain"
                          />
                        </div>

                        <div className="min-w-0">
                          <p
                            className={`text-sm font-black ${
                              isDark
                                ? "text-white"
                                : "text-slate-900"
                            }`}
                          >
                            {profile.streak}
                          </p>

                          <p
                            className={`mt-0.5 text-[10px] ${
                              isDark
                                ? "text-white/45"
                                : "text-slate-500"
                            }`}
                          >
                            Días de racha
                          </p>
                        </div>
                      </Link>

                      <div className="flex min-w-0 items-center gap-2 px-3 py-3">
                        <div className="relative h-9 w-9 shrink-0">
                          <Image
                            src="/images/currency/peakcoin.webp"
                            alt="PeakCoin"
                            fill
                            sizes="36px"
                            className="object-contain"
                          />
                        </div>

                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-black tabular-nums ${
                              isDark
                                ? "text-white"
                                : "text-slate-900"
                            }`}
                          >
                            {profile.coins.toLocaleString("es-CO")}
                          </p>

                          <p
                            className={`mt-0.5 text-[10px] ${
                              isDark
                                ? "text-white/45"
                                : "text-slate-500"
                            }`}
                          >
                            PeakCoins
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* OPCIONES DEL PERFIL */}
                  <div className="space-y-1 p-2">
                    <ProfileMenuLink
                      href="/perfil"
                      label="Mi perfil"
                      icon={<UserRound className="h-4 w-4" />}
                      dark={isDark}
                      onClick={closeMenus}
                    />

                    <ProfileMenuLink
                      href="/cuaderno"
                      label="Mi cuaderno"
                      icon={<NotebookPen className="h-4 w-4" />}
                      dark={isDark}
                      onClick={closeMenus}
                    />

                    {/* Solo aparece si la API confirma el rol de administrador. */}
                    {profile?.isAdmin === true && (
                      <ProfileMenuLink
                        href="/dashboard/admin"
                        label="Panel de administración"
                        icon={<ShieldCheck className="h-4 w-4" />}
                        dark={isDark}
                        onClick={closeMenus}
                      />
                    )}
                  </div>

                  {/* SESIÓN */}
                  <div
                    className={`border-t p-2 ${
                      isDark
                        ? "border-white/10"
                        : "border-slate-200"
                    }`}
                  >
                    {profile ? (
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className={`flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-bold transition ${
                          isDark
                            ? "text-red-300 hover:bg-red-500/10"
                            : "text-red-600 hover:bg-red-50"
                        }`}
                      >
                        <LogOut className="h-4 w-4" />
                        Cerrar sesión
                      </button>
                    ) : (
                      <Link
                        href="/login"
                        onClick={closeMenus}
                        className={`flex h-11 items-center rounded-xl px-3 text-sm font-bold ${
                          isDark
                            ? "text-white hover:bg-white/[0.05]"
                            : "text-slate-800 hover:bg-slate-100"
                        }`}
                      >
                        Iniciar sesión
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* MENÚ MÓVIL */}
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                setProfileOpen(false);
                setMobileOpen((current) => !current);
              }}
              aria-label={
                mobileOpen
                  ? "Cerrar navegación"
                  : "Abrir navegación"
              }
              aria-expanded={mobileOpen}
              aria-controls="peakscore-mobile-navigation-drawer"
              className={`global-navbar-compact-menu-button ml-1 flex h-10 w-10 items-center justify-center rounded-xl transition ${
                isDark
                  ? "text-white/80 hover:bg-white/[0.06]"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </nav>

        </header>

        {/* NAVEGACIÓN MÓVIL: panel lateral como app, manteniendo la página debajo */}
        {mobileOpen && (
          <div className="global-navbar-mobile-drawer-layer">
            <button
              type="button"
              className="global-navbar-mobile-drawer-backdrop"
              aria-label="Cerrar navegación"
              onClick={closeMenus}
            />
            <aside
              id="peakscore-mobile-navigation-drawer"
              className={`global-navbar-compact-menu-panel global-navbar-mobile-drawer ${isDark ? "is-dark" : "is-light"}`}
              role="dialog"
              aria-modal="true"
              aria-label="Navegación de PeakScore"
            >
              <div className="global-navbar-mobile-drawer-heading">
                <div>
                  <strong>PeakScore</strong>
                  <span>Explora la plataforma</span>
                </div>
                <button type="button" onClick={closeMenus} aria-label="Cerrar menú">
                  <X size={19}/>
                </button>
              </div>

              <section className="global-navbar-mobile-drawer-section" aria-label="Aprende">
                <p>APRENDE</p>
                <MobileNavLink
                  href="/aprender"
                  dark={isDark}
                  active={pathname === "/aprender"}
                  onClick={closeMenus}
                >
                  <span>Aprender</span>
                </MobileNavLink>
                <MobileNavLink
                  href="/aprender/el-dorado"
                  dark={isDark}
                  active={isActivePath(pathname, "/aprender/el-dorado")}
                  onClick={closeMenus}
                >
                  <span>El Dorado</span>
                </MobileNavLink>
                <MobileNavLink
                  href="/aprender/juegos"
                  dark={isDark}
                  active={isActivePath(pathname, "/aprender/juegos")}
                  onClick={closeMenus}
                >
                  <span>Minijuegos</span>
                </MobileNavLink>
                <MobileNavLink
                  href="/aprender/mira-y-aprende"
                  dark={isDark}
                  active={isActivePath(pathname, "/aprender/mira-y-aprende")}
                  onClick={closeMenus}
                >
                  <span>Mira y aprende</span>
                </MobileNavLink>
              </section>

              <section className="global-navbar-mobile-drawer-section" aria-label="Práctica">
                <p>PRÁCTICA</p>
                <MobileNavLink
                  href="/simulacros"
                  dark={isDark}
                  active={isActivePath(pathname, "/simulacros")}
                  onClick={closeMenus}
                >
                  <span>Simulacros</span>
                </MobileNavLink>
                <MobileNavLink
                  href="/batalla"
                  dark={isDark}
                  active={isActivePath(pathname, "/batalla")}
                  onClick={closeMenus}
                >
                  <span>Batalla</span>
                </MobileNavLink>
              </section>

              <section className="global-navbar-mobile-drawer-section" aria-label="Comunidad">
                <p>COMUNIDAD</p>
                <MobileNavLink
                  href="/comunidad"
                  dark={isDark}
                  active={isActivePath(pathname, "/comunidad")}
                  onClick={closeMenus}
                >
                  <span>Comunidad</span>
                </MobileNavLink>
              </section>

              <section className="global-navbar-mobile-drawer-section" aria-label="Explora">
                <p>EXPLORA</p>
                <MobileNavLink
                  href="/pase"
                  dark={isDark}
                  active={isActivePath(pathname, "/pase")}
                  onClick={closeMenus}
                >
                  <span>Pase de batalla</span>
                </MobileNavLink>
                <MobileNavLink
                  href="/mercado"
                  dark={isDark}
                  active={isActivePath(pathname, "/mercado")}
                  onClick={closeMenus}
                >
                  <span>Mercado</span>
                </MobileNavLink>
              </section>

              <section className="global-navbar-mobile-drawer-section" aria-label="Creadores">
                <p>CREADORES</p>
                <MobileNavLink
                  href="/profesor"
                  dark={isDark}
                  active={isActivePath(pathname, "/profesor")}
                  onClick={closeMenus}
                >
                  <span>Creator Studio</span>
                </MobileNavLink>
              </section>

              <section className="global-navbar-mobile-drawer-section" aria-label="Tu cuenta">
                <p>TU CUENTA</p>
                <MobileNavLink
                  href="/perfil/rango"
                  dark={isDark}
                  active={isActivePath(pathname, "/perfil/rango")}
                  onClick={closeMenus}
                >
                  <span>Rango</span>
                </MobileNavLink>
                <MobileNavLink
                  href="/perfil/avatar"
                  dark={isDark}
                  active={isActivePath(pathname, "/perfil") && !isActivePath(pathname, "/perfil/rango")}
                  onClick={closeMenus}
                >
                  <span>Perfil</span>
                </MobileNavLink>
                <MobileNavLink
                  href="/precios"
                  dark={isDark}
                  active={isActivePath(pathname, "/precios")}
                  onClick={closeMenus}
                  premium
                >
                  <span>Precios</span>
                </MobileNavLink>
              </section>

              <button
                type="button"
                onClick={() => {
                  closeMenus();
                  setBugOpen(true);
                }}
                className="global-navbar-mobile-drawer-action is-muted"
              >
                <Bug size={18}/> <span>Reportar un bug</span>
              </button>
            </aside>
          </div>
        )}


      {bugOpen && (
        <BugReportModal
          theme={theme}
          onClose={() => setBugOpen(false)}
        />
      )}
    </>
  );
}

function DropdownPanel({
  dark,
  items,
  onClose,
  children,
}: {
  dark: boolean;
  items: NavigationItem[];
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <div
      className={`absolute left-1/2 top-[47px] z-[150] w-[290px] -translate-x-1/2 rounded-2xl border p-2 shadow-2xl backdrop-blur-xl ${
        dark
          ? "border-white/10 bg-[#11101f]/[98%] shadow-black/40"
          : "border-slate-200 bg-white/[98%] shadow-slate-300/40"
      }`}
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={onClose}
          className={`block rounded-xl px-4 py-3 transition ${
            dark
              ? "hover:bg-white/[0.06]"
              : "hover:bg-slate-50"
          }`}
        >
          <span
            className={`block text-[13px] font-black ${
              dark ? "text-white" : "text-slate-900"
            }`}
          >
            {item.label}
          </span>

          <span
            className={`mt-1 block text-[11px] leading-5 ${
              dark ? "text-white/45" : "text-slate-500"
            }`}
          >
            {item.description}
          </span>
        </Link>
      ))}

      {children}
    </div>
  );
}

function ProfileMenuLink({
  href,
  label,
  icon,
  dark,
  onClick,
}: {
  href: string;
  label: string;
  icon: ReactNode;
  dark: boolean;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold transition ${
        dark
          ? "text-white/75 hover:bg-violet-500/10 hover:text-white"
          : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
      }`}
    >
      {icon}
      {label}
    </Link>
  );
}

function MobileNavLink({
  href,
  dark,
  active,
  onClick,
  premium = false,
  children,
}: {
  href: string;
  dark: boolean;
  active: boolean;
  onClick: () => void;
  premium?: boolean;
  children: ReactNode;
}) {
  const classes = premium
    ? dark
      ? "text-amber-300"
      : "text-amber-700"
    : active
      ? dark
        ? "bg-cyan-300/10 text-cyan-100 ring-1 ring-inset ring-cyan-300/20"
        : "bg-cyan-50 text-cyan-800"
      : dark
        ? "text-white/85 hover:bg-white/[0.05]"
        : "text-slate-800 hover:bg-slate-100";

  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex h-12 items-center gap-3 rounded-xl px-4 text-sm font-extrabold transition ${classes}`}
    >
      {children}
    </Link>
  );
}

function BugReportModal({
  theme,
  onClose,
}: {
  theme: GlobalTheme;
  onClose: () => void;
}) {
  const isDark = theme === "dark";

  const [description, setDescription] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Selecciona un archivo de imagen.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("La imagen debe pesar máximo 5 MB.");
      event.target.value = "";
      return;
    }

    setErrorMessage("");
    setScreenshot(file);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const cleanDescription = description.trim();

    if (!cleanDescription || sending) return;

    setSending(true);
    setErrorMessage("");

    try {
      const formData = new FormData();

      formData.append("description", cleanDescription);
      formData.append("pageUrl", window.location.href);

      if (screenshot) {
        formData.append("screenshot", screenshot);
      }

      const response = await fetch("/api/bug-reports", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok || !data?.success) {
        throw new Error(
          data?.error ?? "No pudimos enviar el reporte.",
        );
      }

      setSubmitted(true);
      setDescription("");
      setScreenshot(null);
    } catch (error) {
      discardNavbarDiagnostic("[BugReport] Error:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "No pudimos enviar el reporte. Inténtalo de nuevo.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-bug-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !sending) {
          onClose();
        }
      }}
    >
      <div
        className={`my-auto w-full max-w-[540px] overflow-hidden rounded-3xl border shadow-2xl ${
          isDark
            ? "border-violet-400/20 bg-[#0d0d20]"
            : "border-slate-200 bg-white"
        }`}
      >
        <div
          className={`flex items-center justify-between border-b px-5 py-4 ${
            isDark
              ? "border-white/10"
              : "border-slate-200"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                isDark
                  ? "bg-violet-500/15 text-violet-300"
                  : "bg-violet-50 text-violet-700"
              }`}
            >
              <Bug className="h-5 w-5" />
            </div>

            <div>
              <h2
                id="global-bug-title"
                className={`text-base font-black ${
                  isDark
                    ? "text-white"
                    : "text-slate-950"
                }`}
              >
                Reportar un bug
              </h2>

              <p
                className={`mt-0.5 text-[11px] ${
                  isDark
                    ? "text-white/45"
                    : "text-slate-500"
                }`}
              >
                Ayúdanos a mejorar PeakScore.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            aria-label="Cerrar"
            className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
              isDark
                ? "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
                : "bg-slate-100 text-slate-500 hover:bg-slate-200"
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="px-6 py-10 text-center">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
                isDark
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              <Bug className="h-6 w-6" />
            </div>

            <h3
              className={`mt-4 text-lg font-black ${
                isDark
                  ? "text-white"
                  : "text-slate-950"
              }`}
            >
              Reporte enviado
            </h3>

            <p
              className={`mx-auto mt-2 max-w-sm text-sm leading-6 ${
                isDark
                  ? "text-white/55"
                  : "text-slate-500"
              }`}
            >
              Tu reporte fue recibido correctamente. Gracias por
              ayudarnos a mejorar PeakScore.
            </p>

            <button
              type="button"
              onClick={onClose}
              className="mt-6 h-11 rounded-xl bg-violet-600 px-7 text-sm font-black text-white"
            >
              Cerrar
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-5 p-5 sm:p-6"
          >
            <div>
              <label
                htmlFor="global-bug-description"
                className={`block text-xs font-black ${
                  isDark
                    ? "text-white"
                    : "text-slate-800"
                }`}
              >
                Describe el problema
              </label>

              <textarea
                id="global-bug-description"
                value={description}
                onChange={(event) =>
                  setDescription(
                    event.target.value.slice(0, 1000),
                  )
                }
                maxLength={1000}
                required
                rows={5}
                placeholder="¿Qué pasó y qué esperabas que pasara?"
                className={`mt-2 w-full resize-none rounded-2xl border px-4 py-3 text-sm outline-none ${
                  isDark
                    ? "border-white/10 bg-[#07091c] text-white placeholder:text-white/30 focus:border-violet-400/60"
                    : "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-violet-500"
                }`}
              />

              <p
                className={`mt-1 text-right text-[10px] ${
                  isDark
                    ? "text-white/35"
                    : "text-slate-400"
                }`}
              >
                {description.length}/1000
              </p>
            </div>

            <div>
              <label
                htmlFor="global-bug-screenshot"
                className={`block text-xs font-black ${
                  isDark
                    ? "text-white"
                    : "text-slate-800"
                }`}
              >
                Captura de pantalla (opcional)
              </label>

              <label
                htmlFor="global-bug-screenshot"
                className={`mt-2 flex min-h-[105px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed p-4 text-center transition ${
                  isDark
                    ? "border-white/15 bg-[#07091c]/70 hover:border-violet-400/50"
                    : "border-slate-300 bg-slate-50 hover:border-violet-500"
                }`}
              >
                <Upload
                  className={`h-5 w-5 ${
                    isDark
                      ? "text-violet-300"
                      : "text-violet-700"
                  }`}
                />

                <span
                  className={`mt-2 text-xs font-bold ${
                    isDark
                      ? "text-white/75"
                      : "text-slate-700"
                  }`}
                >
                  {screenshot?.name ?? "Selecciona una imagen"}
                </span>

                <span
                  className={`mt-1 text-[10px] ${
                    isDark
                      ? "text-white/40"
                      : "text-slate-500"
                  }`}
                >
                  PNG, JPG o WEBP · máximo 5 MB
                </span>

                <input
                  id="global-bug-screenshot"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            {errorMessage && (
              <p
                role="alert"
                className={`text-xs ${
                  isDark
                    ? "text-red-300"
                    : "text-red-600"
                }`}
              >
                {errorMessage}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={sending}
                className={`h-11 flex-1 rounded-xl border text-sm font-black ${
                  isDark
                    ? "border-white/10 bg-white/5 text-white hover:bg-white/10"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={!description.trim() || sending}
                className="h-11 flex-[1.4] rounded-xl bg-violet-600 text-sm font-black text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {sending ? "Enviando..." : "Enviar reporte"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
