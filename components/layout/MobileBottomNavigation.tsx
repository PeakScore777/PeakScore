"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Plus } from "lucide-react";

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="ps-mobile-bottom-navigation__icon ps-mobile-bottom-navigation__home" fill="none">
      <path
        d="M12 2.7 1.8 10.9a1.15 1.15 0 0 0 1.45 1.78l.65-.52v7.1a2 2 0 0 0 2 2h12.2a2 2 0 0 0 2-2v-7.1l.65.52a1.15 1.15 0 1 0 1.45-1.78L12 2.7Z"
        fill="currentColor"
      />
      <path d="M9.1 21.1v-6.4a2.9 2.9 0 0 1 5.8 0v6.4" fill="#080808" />
    </svg>
  );
}

function ChispasVideoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="ps-mobile-bottom-navigation__icon ps-mobile-bottom-navigation__video" fill="none">
      <rect x="3.5" y="3.1" width="17" height="17.8" rx="3.4" stroke="currentColor" strokeWidth="1.9" />
      <path d="m9.2 7.7 6.1 4.3-6.1 4.3V7.7Z" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function MobileBottomNavigation() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();

  useEffect(() => {
    const isMiraYAprende =
      pathname === "/aprender/mira-y-aprende" ||
      pathname.startsWith("/aprender/mira-y-aprende/");

    document.body.classList.toggle("ps-mobile-bottom-nav-enabled", isMiraYAprende);
    document.body.classList.toggle("ps-mobile-bottom-nav-overlay", pathname === "/chispas" || pathname.startsWith("/chispas/"));

    return () => {
      document.body.classList.remove("ps-mobile-bottom-nav-enabled");
      document.body.classList.remove("ps-mobile-bottom-nav-overlay");
    };
  }, [pathname]);

  // Esta navegación social pertenece exclusivamente a "Mira y aprende".
  // No debe aparecer en Batalla ni en las demás secciones de la plataforma.
  const isMiraYAprende =
    pathname === "/aprender/mira-y-aprende" ||
    pathname.startsWith("/aprender/mira-y-aprende/");

  if (!isMiraYAprende) {
    return null;
  }

  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/update-password") ||
    pathname.startsWith("/crear/short")
  ) {
    return null;
  }

  const videosActive = pathname === "/explorador" || pathname.startsWith("/explorador/");
  const chispasActive = pathname === "/chispas" || pathname.startsWith("/chispas/");

  return (
    <nav className="ps-mobile-bottom-navigation" aria-label="Navegación inferior">
      <Link
        href="/explorador"
        aria-label="Videos, abrir explorador"
        aria-current={videosActive ? "page" : undefined}
        className={"ps-mobile-bottom-navigation__item" + (videosActive ? " is-active" : "")}
      >
        <HomeIcon />
      </Link>

      <Link
        href="/chispas"
        aria-label="Chispas"
        aria-current={chispasActive ? "page" : undefined}
        className={"ps-mobile-bottom-navigation__item" + (chispasActive ? " is-active" : "")}
      >
        <ChispasVideoIcon />
      </Link>

      <button
        type="button"
        onClick={() => router.push("/crear/short")}
        aria-label="Crear Short"
        className="ps-mobile-bottom-navigation__item ps-mobile-bottom-navigation__create"
      >
        <span className="ps-mobile-bottom-navigation__plus">
          <Plus className="size-[16px]" strokeWidth={2.2} />
        </span>
      </button>
    </nav>
  );
}
