"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Plus } from "lucide-react";

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="ps-mobile-bottom-navigation__icon ps-mobile-bottom-navigation__home" fill="none">
      <path
        d="m3.1 10.7 8.9-7.2 8.9 7.2v8.1a1.8 1.8 0 0 1-1.8 1.8h-4.5v-6.2H9.4v6.2H4.9a1.8 1.8 0 0 1-1.8-1.8v-8.1Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
    document.body.classList.toggle("ps-mobile-bottom-nav-overlay", pathname === "/chispas" || pathname.startsWith("/chispas/"));
    return () => document.body.classList.remove("ps-mobile-bottom-nav-overlay");
  }, [pathname]);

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
          <Plus className="size-[21px]" strokeWidth={2.15} />
        </span>
      </button>
    </nav>
  );
}
