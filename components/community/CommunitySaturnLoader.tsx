/**
 * Lightweight Saturn-style loader for the PeakScore Community connection state.
 * The orbital ring is split into back and front layers so the planet occludes
 * its far side and the near side rests cleanly over the lower hemisphere.
 */
"use client";

const COMMUNITY_SATURN_LOADER_STYLES = [
  ".ps-community-planet-loader { display:flex; flex-direction:column; align-items:center; justify-content:center; width:100%; color:#bacbd9; text-align:center; }",
  ".ps-community-planet-loader-content { position:relative; display:flex; align-items:center; justify-content:center; width:min(270px,66vw); aspect-ratio:1.25; flex:0 0 auto; isolation:isolate; }",
  ".ps-community-planet-loader-art { display:block; width:100%; height:auto; overflow:visible; filter:drop-shadow(0 16px 22px rgb(0 0 0 / 24%)); transform-origin:50% 50%; animation:psCommunitySaturnFloat 4.4s ease-in-out infinite; }",
  ".ps-community-planet-loader-content > p { position:absolute; bottom:-16px; left:50%; z-index:2; width:150px; margin:0; color:#c6d1dc; font-family:'Roboto Mono',ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; font-weight:600; line-height:1.35; text-align:center; animation:psCommunitySaturnText 3.2s ease-in-out infinite; }",
  "@keyframes psCommunitySaturnFloat { 0%,100% { transform:translate3d(0,0,0) rotate(-.6deg); } 50% { transform:translate3d(0,-7px,0) rotate(.6deg); } }",
  "@keyframes psCommunitySaturnText { 0%,100% { opacity:.72; letter-spacing:1px; } 50% { opacity:1; letter-spacing:2.2px; } }",
  "@media (max-width:480px) { .ps-community-planet-loader-content { width:min(246px,68vw); } }",
  "@media (prefers-reduced-motion:reduce) { .ps-community-planet-loader-art,.ps-community-planet-loader-content > p { animation:none !important; } .ps-community-planet-loader-art { transform:none !important; } }",
].join("\n");

export default function CommunitySaturnLoader({ label = "Conectando..." }: { label?: string } = {}) {
  return (
    <div
      className="ps-community-planet-loader"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="ps-community-planet-loader-content">
        <svg
          className="ps-community-planet-loader-art"
          viewBox="0 0 280 210"
          role="img"
          aria-label="Saturno con sus anillos orbitales"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="psCommunitySaturnSurface" cx="32%" cy="25%" r="78%">
              <stop offset="0%" stopColor="#fff0c9"/>
              <stop offset="42%" stopColor="#e5c995"/>
              <stop offset="76%" stopColor="#c49e6d"/>
              <stop offset="100%" stopColor="#866a4e"/>
            </radialGradient>
            <linearGradient id="psCommunitySaturnRing" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#f7e8c9"/>
              <stop offset="38%" stopColor="#d9c29b"/>
              <stop offset="72%" stopColor="#a88962"/>
              <stop offset="100%" stopColor="#f1dfbb"/>
            </linearGradient>
            <linearGradient id="psCommunitySaturnRingEdge" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7f6a52" stopOpacity=".72"/>
              <stop offset="32%" stopColor="#f5e6c7"/>
              <stop offset="68%" stopColor="#c1a47c"/>
              <stop offset="100%" stopColor="#6e5a46" stopOpacity=".72"/>
            </linearGradient>
            <radialGradient id="psCommunitySaturnShade" cx="38%" cy="28%" r="78%">
              <stop offset="48%" stopColor="#fff" stopOpacity="0"/>
              <stop offset="100%" stopColor="#59432f" stopOpacity=".38"/>
            </radialGradient>
            <clipPath id="psCommunitySaturnPlanetClip">
              <circle cx="140" cy="105" r="55"/>
            </clipPath>
            <clipPath id="psCommunitySaturnBackClip" clipPathUnits="userSpaceOnUse">
              <rect x="0" y="0" width="280" height="105"/>
            </clipPath>
            <clipPath id="psCommunitySaturnFrontClip" clipPathUnits="userSpaceOnUse">
              <rect x="0" y="105" width="280" height="105"/>
            </clipPath>
          </defs>

          <ellipse cx="140" cy="184" rx="76" ry="8" fill="#000" opacity=".16"/>

          <g
            className="ps-community-saturn-ring-back"
            transform="rotate(-18 140 105)"
            clipPath="url(#psCommunitySaturnBackClip)"
          >
            <ellipse cx="140" cy="105" rx="118" ry="29" fill="none" stroke="#766047" strokeWidth="15" opacity=".48"/>
            <ellipse cx="140" cy="105" rx="118" ry="29" fill="none" stroke="url(#psCommunitySaturnRing)" strokeWidth="12"/>
            <ellipse cx="140" cy="105" rx="105" ry="24" fill="none" stroke="url(#psCommunitySaturnRingEdge)" strokeWidth="2.4" opacity=".88"/>
            <ellipse cx="140" cy="105" rx="88" ry="19" fill="none" stroke="#f7ebd3" strokeWidth="1.6" opacity=".8"/>
          </g>

          <g className="ps-community-saturn-body" clipPath="url(#psCommunitySaturnPlanetClip)">
            <circle cx="140" cy="105" r="55" fill="url(#psCommunitySaturnSurface)"/>
            <path d="M83 77 C109 67 169 67 197 79" fill="none" stroke="#f8e8c5" strokeWidth="8" opacity=".72"/>
            <path d="M83 91 C112 83 169 84 197 93" fill="none" stroke="#a98255" strokeWidth="8" opacity=".46"/>
            <path d="M85 104 C111 99 168 100 195 108" fill="none" stroke="#f8e9c9" strokeWidth="6" opacity=".58"/>
            <path d="M88 119 C112 126 168 127 192 119" fill="none" stroke="#a77e52" strokeWidth="9" opacity=".42"/>
            <path d="M99 135 C120 142 160 142 181 134" fill="none" stroke="#f5e3bf" strokeWidth="5" opacity=".44"/>
            <ellipse cx="140" cy="105" rx="54" ry="54" fill="url(#psCommunitySaturnShade)"/>
            <path d="M96 68 C112 56 139 51 158 55" fill="none" stroke="#fff7df" strokeWidth="3" strokeLinecap="round" opacity=".58"/>
            <circle cx="140" cy="105" r="54.2" fill="none" stroke="#80664b" strokeWidth="1.5" opacity=".5"/>
          </g>

          <g
            className="ps-community-saturn-ring-front"
            transform="rotate(-18 140 105)"
            clipPath="url(#psCommunitySaturnFrontClip)"
          >
            <ellipse cx="140" cy="105" rx="118" ry="29" fill="none" stroke="#766047" strokeWidth="15" opacity=".42"/>
            <ellipse cx="140" cy="105" rx="118" ry="29" fill="none" stroke="url(#psCommunitySaturnRing)" strokeWidth="12"/>
            <ellipse cx="140" cy="105" rx="105" ry="24" fill="none" stroke="url(#psCommunitySaturnRingEdge)" strokeWidth="2.4" opacity=".9"/>
            <ellipse cx="140" cy="105" rx="88" ry="19" fill="none" stroke="#fff0d0" strokeWidth="1.6" opacity=".86"/>
          </g>
        </svg>
        <p>{label}</p>
      </div>

      <style>{COMMUNITY_SATURN_LOADER_STYLES}</style>
    </div>
  );
}
