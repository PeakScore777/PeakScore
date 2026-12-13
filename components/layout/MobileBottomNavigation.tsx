"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Clapperboard, Plus } from "lucide-react";

function VideosIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[25px]" fill="none">
      <rect x="3.5" y="4" width="17" height="16" rx="3.2" stroke="currentColor" strokeWidth="1.9" />
      <path d="m10 8.1 5.8 3.9-5.8 3.9V8.1Z" fill="currentColor" />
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
        <VideosIcon />
      </Link>

      <Link
        href="/chispas"
        aria-label="Chispas"
        aria-current={chispasActive ? "page" : undefined}
        className={"ps-mobile-bottom-navigation__item" + (chispasActive ? " is-active" : "")}
      >
        <Clapperboard className="size-[25px]" strokeWidth={2} />
      </Link>

      <button
        type="button"
        onClick={() => router.push("/crear/short")}
        aria-label="Crear Short"
        className="ps-mobile-bottom-navigation__item ps-mobile-bottom-navigation__create"
      >
        <span className="ps-mobile-bottom-navigation__plus">
          <Plus className="size-[25px]" strokeWidth={2.1} />
        </span>
      </button>
    </nav>
  );
}
