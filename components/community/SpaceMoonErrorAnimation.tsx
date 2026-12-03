"use client";

import { useId } from "react";

type SpaceMoonErrorAnimationProps = {
  className?: string;
};

/** Luna animada con dos cifras 4 para el estado de error del VC. SVG puro y sin recursos externos. */
export default function SpaceMoonErrorAnimation({ className = "" }: SpaceMoonErrorAnimationProps) {
  const id = useId().replace(/:/g, "");
  const moonGradient = "ps-moon-surface-" + id;

  return (
    <div className={"ps-space-moon-error" + (className ? " " + className : "")} aria-hidden="true">
      <svg
        className="ps-space-moon-error__art"
        viewBox="0 0 840 430"
        xmlns="http://www.w3.org/2000/svg"
        focusable="false"
      >
        <defs>
          <linearGradient id={moonGradient} x1="270" y1="120" x2="555" y2="350" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#F8F8F5"/>
            <stop offset=".55" stopColor="#E7E9E8"/>
            <stop offset="1" stopColor="#C9D0D2"/>
          </linearGradient>
          <radialGradient id={moonGradient + "-glow"}>
            <stop offset="0" stopColor="#F4F6F6" stopOpacity=".24"/>
            <stop offset="1" stopColor="#F4F6F6" stopOpacity="0"/>
          </radialGradient>
        </defs>

        <ellipse cx="420" cy="228" rx="270" ry="190" fill={"url(#" + moonGradient + "-glow)"}/>
        <g className="ps-space-moon-error__stars" fill="#E9EDF0">
          <path className="ps-moon-star ps-moon-star--1" d="M118 77l5 13 13 5-13 5-5 13-5-13-13-5 13-5z"/>
          <path className="ps-moon-star ps-moon-star--2" d="M706 81l4 11 11 4-11 4-4 11-4-11-11-4 11-4z"/>
          <path className="ps-moon-star ps-moon-star--3" d="M758 290l5 13 13 5-13 5-5 13-5-13-13-5 13-5z"/>
          <path className="ps-moon-star ps-moon-star--4" d="M94 311l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/>
          <path className="ps-moon-star ps-moon-star--5" d="M421 30l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/>
          <path className="ps-moon-star ps-moon-star--6" d="M622 365l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/>
          <circle className="ps-moon-star-dot ps-moon-star-dot--1" cx="190" cy="142" r="3"/>
          <circle className="ps-moon-star-dot ps-moon-star-dot--2" cx="650" cy="160" r="2.5"/>
          <circle className="ps-moon-star-dot ps-moon-star-dot--3" cx="250" cy="360" r="2.5"/>
          <circle className="ps-moon-star-dot ps-moon-star-dot--4" cx="565" cy="65" r="2.5"/>
          <circle className="ps-moon-star-dot ps-moon-star-dot--5" cx="42" cy="210" r="2"/>
          <circle className="ps-moon-star-dot ps-moon-star-dot--6" cx="790" cy="210" r="2.5"/>
        </g>

        <g className="ps-space-moon-error__digits">
          <text x="95" y="306" className="ps-space-moon-error__digit">4</text>
          <text x="610" y="306" className="ps-space-moon-error__digit">4</text>
        </g>

        <g className="ps-space-moon-error__moon-group">
          <ellipse className="ps-space-moon-error__shadow" cx="420" cy="346" rx="112" ry="12" fill="#000" opacity=".2"/>
          <circle className="ps-space-moon-error__moon" cx="420" cy="226" r="108" fill={"url(#" + moonGradient + ")"}/>
          <g fill="#B8C1C4" opacity=".72">
            <circle cx="361" cy="194" r="9"/>
            <circle cx="453" cy="177" r="13"/>
            <circle cx="482" cy="239" r="7"/>
            <circle cx="394" cy="273" r="10"/>
            <circle cx="452" cy="292" r="7"/>
            <circle cx="337" cy="242" r="5"/>
            <circle cx="436" cy="225" r="4"/>
            <circle cx="470" cy="204" r="4"/>
          </g>
          <g fill="none" stroke="#D4DADB" strokeWidth="2" opacity=".65">
            <circle cx="361" cy="194" r="15"/>
            <circle cx="453" cy="177" r="19"/>
            <circle cx="394" cy="273" r="16"/>
          </g>
          <path d="M352 152c18-18 43-28 68-29" fill="none" stroke="#FFF" strokeWidth="4" strokeLinecap="round" opacity=".48"/>
        </g>
      </svg>
    </div>
  );
}
