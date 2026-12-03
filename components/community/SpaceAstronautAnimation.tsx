"use client";

import { useId } from "react";

type SpaceAstronautAnimationProps = {
  variant?: "404" | "loading";
  className?: string;
  label?: string;
};

/** Ilustración animada SVG de PeakScore. No necesita GIF, Lottie ni recursos externos. */
export default function SpaceAstronautAnimation({
  variant = "404",
  className = "",
  label,
}: SpaceAstronautAnimationProps) {
  const isLoading = variant === "loading";
  const moonGradientId = "ps-moon-gradient-" + useId().replace(/:/g, "");
  const visorGradientId = "ps-visor-gradient-" + useId().replace(/:/g, "");

  return (
    <div
      className={
        "ps-space-astronaut " +
        (isLoading ? "ps-space-astronaut--loading" : "ps-space-astronaut--404") +
        (className ? " " + className : "")
      }
      role="img"
      aria-label={label || (isLoading ? "Astronauta cargando en la luna" : "Astronauta en la luna: error 404")}
    >
      <svg
        className="ps-space-astronaut__art"
        viewBox="0 0 640 420"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id={moonGradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F6F4E9" />
            <stop offset="1" stopColor="#D9E2E2" />
          </linearGradient>
          <linearGradient id={visorGradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F7F8F8" />
            <stop offset="1" stopColor="#9CA3A8" />
          </linearGradient>
        </defs>

        <g className="ps-space-astronaut__stars" fill="#E8EDF0">
          <path className="ps-star ps-star--1" d="M75 76l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" />
          <path className="ps-star ps-star--2" d="M546 72l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
          <path className="ps-star ps-star--3" d="M584 274l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" />
          <path className="ps-star ps-star--4" d="M92 330l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
          <path className="ps-star ps-star--5" d="M326 38l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
          <path className="ps-star ps-star--6" d="M475 354l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
          <circle className="ps-star-dot ps-star-dot--1" cx="160" cy="118" r="2.5" />
          <circle className="ps-star-dot ps-star-dot--2" cx="493" cy="155" r="2" />
          <circle className="ps-star-dot ps-star-dot--3" cx="214" cy="350" r="2.5" />
          <circle className="ps-star-dot ps-star-dot--4" cx="420" cy="92" r="2" />
          <circle className="ps-star-dot ps-star-dot--5" cx="42" cy="225" r="2" />
          <circle className="ps-star-dot ps-star-dot--6" cx="598" cy="188" r="2.5" />
        </g>

        <g className="ps-space-astronaut__digits" fill="#F4F5F5" stroke="#111316" strokeWidth="3" paintOrder="stroke fill">
          {!isLoading && (
            <>
              <text x="88" y="300" className="ps-space-astronaut__digit">4</text>
              <text x="452" y="300" className="ps-space-astronaut__digit">4</text>
            </>
          )}
        </g>

        <g className="ps-space-astronaut__moon-group">
          <ellipse cx="320" cy="345" rx="111" ry="12" fill="#000" opacity=".16" className="ps-space-astronaut__moon-shadow" />
          <circle className="ps-space-astronaut__moon" cx="320" cy="255" r="91" fill={"url(#" + moonGradientId + ")"} />
          <g fill="#BCC4C8" opacity=".72">
            <circle cx="269" cy="220" r="8" />
            <circle cx="352" cy="211" r="12" />
            <circle cx="386" cy="258" r="7" />
            <circle cx="296" cy="286" r="9" />
            <circle cx="350" cy="310" r="7" />
            <circle cx="244" cy="270" r="5" />
            <circle cx="335" cy="245" r="4" />
          </g>
          <g fill="none" stroke="#C6CDCF" strokeWidth="2" opacity=".65">
            <circle cx="269" cy="220" r="13" />
            <circle cx="352" cy="211" r="18" />
            <circle cx="296" cy="286" r="14" />
          </g>
        </g>

        <g className="ps-space-astronaut__character" stroke="#16191C" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M286 151c-12 2-17 12-17 26v30c0 8 5 13 13 13h13v-68z" fill="#D8DEE0" />
          <path d="M280 165v38" stroke="#A7B0B4" strokeWidth="3" />
          <path d="M302 210c-1 23 2 42 16 54 8 8 9 18 3 24-6 6-19 3-28-7l-12-15c-5-7-4-15 2-21l4-35z" fill="#F4F5F4" />
          <path d="M337 210c8 17 18 32 26 43 7 9 7 18 0 23-8 5-19 1-27-8l-20-23-4-36z" fill="#E6EAEB" />
          <path d="M282 265l-9 10c-5 6-4 12 3 15l22 7c8 2 14-2 13-8l-1-5" fill="#F7F8F7" />
          <path d="M354 270l-2 12c-1 7 4 11 12 10l20-2c8-1 11-7 6-13l-12-12" fill="#F7F8F7" />
          <path d="M293 137c-15 5-22 19-22 40v35c0 9 7 15 17 15h37c10 0 16-6 16-16v-37c0-20-11-34-29-38z" fill="#F7F8F7" />
          <path d="M294 148v24c0 11 8 18 19 18h17" fill="none" stroke="#B1B9BC" strokeWidth="3" />
          <path d="M287 220h39" stroke="#B3BBBE" strokeWidth="3" />
          <path d="M332 160c11 5 16 14 17 26l3 13 20 5c6 2 8 8 4 12-3 4-9 5-14 3l-29-11c-7-3-10-9-10-17v-20" fill="#F7F8F7" />
          <path d="M342 188l10 14" stroke="#ABB4B7" strokeWidth="3" />
          <path d="M278 163c-7 7-10 16-8 26l4 15c2 7 9 10 15 7 5-3 6-8 4-14l-4-16" fill="#E9EDEE" />
          <circle cx="307" cy="111" r="27" fill="#F8F9F8" />
          <path d="M315 86c14 4 21 17 17 30-3 10-12 18-23 20 7-8 9-18 5-29-2-8-7-14-13-18 5-4 10-5 14-3z" fill={"url(#" + visorGradientId + ")"} stroke="none" />
          <path d="M325 101c4 8 4 17 0 25" fill="none" stroke="#B2BABD" strokeWidth="2.5" />
          <g className="ps-space-astronaut__laptop">
            <path d="M354 155l44-2-5 47h-44z" fill="#F6F8F8" />
            <path d="M349 202h56l-5 7h-53z" fill="#BFC7CA" />
            <path d="M354 155l44-2" stroke="#FFFFFF" strokeWidth="3" />
          </g>
        </g>

        <g className="ps-space-astronaut__glints" fill="#F5F6F6">
          <circle cx="226" cy="180" r="2.5" />
          <circle cx="422" cy="226" r="2" />
          <circle cx="407" cy="125" r="2.5" />
        </g>
      </svg>
    </div>
  );
}
