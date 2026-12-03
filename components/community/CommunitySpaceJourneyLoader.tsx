"use client";

import type { CSSProperties } from "react";

type CommunitySpaceJourneyLoaderProps = {
  label?: string;
  detail?: string;
  fullCanvas?: boolean;
};

const seededRandom = (seed: number) => {
  // Integer-only hashing is bit-for-bit stable in Node and the browser.
  let value = (seed | 0) + 0x6d2b79f5;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
};

const roundTo = (value: number, decimals = 4) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

const SPACE_STARS = Array.from({ length: 104 }, (_, index) => {
  const size = index % 19 === 0 ? 2.3 : index % 7 === 0 ? 1.65 : roundTo(0.85 + seededRandom(index + 4) * 0.55, 3);
  return {
    id: index,
    x: roundTo(seededRandom(index + 17) * 100),
    y: roundTo(seededRandom(index + 113) * 100),
    size,
    opacity: roundTo(0.22 + seededRandom(index + 251) * (index % 19 === 0 ? 0.68 : 0.48)),
    delay: roundTo(-seededRandom(index + 503) * 6),
    duration: roundTo(2.8 + seededRandom(index + 601) * 4.4),
    warm: index % 13 === 0,
  };
});

const SPACE_LOADER_STYLES = `
.ps-community-space-journey {
  position:relative;
  display:block;
  width:100%;
  height:100%;
  min-height:100%;
  flex:1 1 auto;
  overflow:hidden;
  isolation:isolate;
  color:#f4f7fc;
  background:
    radial-gradient(ellipse at 20% 22%,rgb(42 62 91 / 24%),transparent 32%),
    radial-gradient(ellipse at 82% 66%,rgb(22 62 91 / 20%),transparent 35%),
    linear-gradient(145deg,#070b13 0%,#0a111d 48%,#080d16 100%);
}
.ps-community-space-journey.is-full-canvas {
  position:absolute;
  inset:0;
  width:100%;
  height:100%;
  min-height:0;
}
.ps-community-space-journey::before {
  position:absolute;
  inset:0;
  z-index:0;
  content:"";
  pointer-events:none;
  opacity:.56;
  background:
    radial-gradient(ellipse at 50% 52%,transparent 0 35%,rgb(2 5 12 / 20%) 100%),
    linear-gradient(90deg,rgb(4 8 15 / 10%),transparent 16% 84%,rgb(4 8 15 / 16%));
}
.ps-community-space-scene {
  position:absolute;
  inset:0;
  overflow:hidden;
  contain:layout paint;
}
.ps-community-space-nebula {
  position:absolute;
  z-index:0;
  width:46vw;
  height:42vw;
  max-width:700px;
  max-height:620px;
  border-radius:50%;
  filter:blur(54px);
  opacity:.14;
  pointer-events:none;
  background:radial-gradient(circle,rgba(75,119,173,.32) 0%,rgba(51,83,124,.12) 42%,transparent 72%);
}
.ps-community-space-nebula-one {left:16%;top:4%}
.ps-community-space-nebula-two {right:4%;bottom:-18%;opacity:.12;background:radial-gradient(circle,rgba(47,139,169,.34) 0%,rgba(35,93,127,.12) 46%,transparent 72%)}
.ps-community-space-starfield {
  position:absolute;
  inset:0;
  z-index:1;
  pointer-events:none;
  overflow:hidden;
}
.ps-community-space-star {
  position:absolute;
  display:block;
  width:var(--star-size);
  height:var(--star-size);
  border-radius:50%;
  background:var(--star-color,#eaf2ff);
  opacity:var(--star-opacity,.55);
  box-shadow:0 0 4px rgb(200 220 255 / 18%);
  animation:psCommunitySpaceTwinkle var(--star-duration,4s) ease-in-out var(--star-delay,0s) infinite alternate;
  will-change:opacity,transform;
}
.ps-community-space-star.is-bright {
  box-shadow:0 0 5px 1px rgb(216 232 255 / 34%),0 0 13px rgb(158 194 239 / 24%);
}
.ps-community-space-star.is-bright::after {
  position:absolute;
  top:50%;
  left:50%;
  width:1px;
  height:7px;
  content:"";
  border-radius:2px;
  background:rgb(233 242 255 / 52%);
  transform:translate(-50%,-50%);
  box-shadow:0 0 6px rgb(211 230 255 / 30%);
}
.ps-community-space-moon {
  position:absolute;
  z-index:2;
  top:clamp(46px,17%,150px);
  left:clamp(20px,5.5%,94px);
  width:clamp(96px,14vw,204px);
  aspect-ratio:1;
  filter:drop-shadow(0 12px 32px rgb(191 207 227 / 17%));
  animation:psCommunitySpaceMoonFloat 7.2s ease-in-out infinite;
}
.ps-community-space-moon svg,.ps-community-space-earth svg {
  display:block;
  width:100%;
  height:100%;
}
.ps-community-space-earth {
  position:absolute;
  z-index:2;
  top:clamp(105px,25%,260px);
  right:clamp(18px,6.5%,104px);
  width:clamp(190px,27vw,390px);
  aspect-ratio:1;
  filter:drop-shadow(0 0 26px rgb(73 148 205 / 22%));
  animation:psCommunitySpaceEarthFloat 8.4s ease-in-out infinite;
}
.ps-community-space-earth-halo {
  position:absolute;
  inset:-11%;
  border-radius:50%;
  background:radial-gradient(circle,transparent 55%,rgb(87 172 226 / 12%) 63%,transparent 73%);
  filter:blur(3px);
}
.ps-community-space-traveler {
  position:absolute;
  z-index:4;
  top:20%;
  left:9%;
  width:clamp(58px,7.4vw,106px);
  height:auto;
  overflow:visible;
  filter:drop-shadow(0 9px 14px rgb(0 0 0 / 42%));
  transform-origin:50% 50%;
  animation:psCommunitySpaceAstronautToEarth 9.4s cubic-bezier(.42,0,.26,1) infinite;
  pointer-events:none;
  will-change:transform,opacity;
}
.ps-community-space-traveler svg {display:block;width:100%;height:auto;overflow:visible}
.ps-community-space-flight-glow {
  position:absolute;
  z-index:3;
  top:29%;
  left:12%;
  width:clamp(110px,18vw,260px);
  height:clamp(26px,4vw,58px);
  border-radius:50%;
  background:linear-gradient(90deg,transparent,rgb(119 181 228 / 17%),transparent);
  filter:blur(15px);
  opacity:0;
  transform:rotate(-10deg);
  animation:psCommunitySpaceFlightGlow 9.4s ease-in-out infinite;
  pointer-events:none;
}
.ps-community-space-status {
  position:absolute;
  z-index:6;
  right:18px;
  bottom:clamp(25px,6.2vh,62px);
  left:18px;
  display:flex;
  flex-direction:column;
  align-items:center;
  gap:7px;
  pointer-events:none;
  text-align:center;
}
.ps-community-space-status-kicker {
  display:flex;
  align-items:center;
  gap:8px;
  color:#9dafc7;
  font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
  font-size:9px;
  font-weight:700;
  letter-spacing:.22em;
  line-height:1;
}
.ps-community-space-status-light {
  display:inline-block;
  width:6px;
  height:6px;
  border-radius:50%;
  background:#9dc8e7;
  box-shadow:0 0 10px rgb(114 184 229 / 60%);
  animation:psCommunitySpaceSignal 1.5s ease-in-out infinite;
}
.ps-community-space-status-title {
  color:#f3f6fb;
  font-size:clamp(13px,1.1vw,16px);
  font-weight:720;
  letter-spacing:.015em;
  line-height:1.25;
  text-shadow:0 2px 18px rgb(0 0 0 / 35%);
}
.ps-community-space-status-detail {
  color:#7f91aa;
  font-size:10px;
  font-weight:520;
  letter-spacing:.035em;
}
.ps-community-space-progress {
  position:relative;
  width:min(164px,42vw);
  height:2px;
  margin-top:5px;
  overflow:hidden;
  border-radius:99px;
  background:rgb(157 180 209 / 13%);
}
.ps-community-space-progress::after {
  position:absolute;
  top:0;
  bottom:0;
  left:-38%;
  width:38%;
  content:"";
  border-radius:inherit;
  background:linear-gradient(90deg,transparent,#9cc9ec 48%,#e3f4ff 64%,transparent);
  box-shadow:0 0 9px rgb(148 201 241 / 50%);
  animation:psCommunitySpaceProgress 1.65s cubic-bezier(.4,0,.2,1) infinite;
}
@keyframes psCommunitySpaceTwinkle {
  0% {opacity:.2;transform:scale(.78)}
  100% {opacity:var(--star-opacity,.6);transform:scale(1.18)}
}
@keyframes psCommunitySpaceMoonFloat {
  0%,100% {transform:translate3d(0,0,0)}
  50% {transform:translate3d(0,-6px,0)}
}
@keyframes psCommunitySpaceEarthFloat {
  0%,100% {transform:translate3d(0,0,0) rotate(-.4deg)}
  50% {transform:translate3d(0,-7px,0) rotate(.4deg)}
}
@keyframes psCommunitySpaceAstronautToEarth {
  0% {opacity:0;transform:translate3d(0,0,0) rotate(-14deg) scale(.64)}
  7% {opacity:1}
  31% {opacity:1;transform:translate3d(25vw,-5vh,0) rotate(8deg) scale(.88)}
  63% {opacity:1;transform:translate3d(48vw,7vh,0) rotate(-5deg) scale(.83)}
  89% {opacity:.94;transform:translate3d(64vw,17vh,0) rotate(4deg) scale(.62)}
  96%,100% {opacity:0;transform:translate3d(64vw,17vh,0) rotate(4deg) scale(.5)}
}
@keyframes psCommunitySpaceFlightGlow {
  0%,6% {opacity:0;transform:translateX(0) rotate(-10deg)}
  30% {opacity:.8;transform:translateX(20vw) rotate(-10deg)}
  65% {opacity:.58;transform:translateX(47vw) rotate(-10deg)}
  92%,100% {opacity:0;transform:translateX(64vw) rotate(-10deg)}
}
@keyframes psCommunitySpaceSignal {
  0%,100% {opacity:.52;transform:scale(.84)}
  50% {opacity:1;transform:scale(1.14)}
}
@keyframes psCommunitySpaceProgress {
  0% {transform:translateX(0)}
  100% {transform:translateX(370%)}
}
@media(max-width:760px) {
  .ps-community-space-moon {
    top:17%;
    left:4%;
    width:clamp(78px,24vw,112px);
  }
  .ps-community-space-earth {
    top:24%;
    right:1.5%;
    width:clamp(158px,42vw,190px);
  }
  .ps-community-space-traveler {
    top:17.5%;
    left:8%;
    width:clamp(52px,15vw,68px);
    animation-name:psCommunitySpaceAstronautToEarthMobile;
  }
  .ps-community-space-flight-glow {
    top:29%;
    left:10%;
    width:clamp(90px,24vw,130px);
    animation-name:psCommunitySpaceFlightGlowMobile;
  }
  .ps-community-space-status {
    bottom:clamp(26px,6vh,48px);
    gap:7px;
  }
  .ps-community-space-status-kicker {font-size:8px}
  .ps-community-space-status-title {font-size:13px}
  .ps-community-space-status-detail {font-size:9px}
  @keyframes psCommunitySpaceAstronautToEarthMobile {
    0% {opacity:0;transform:translate3d(0,0,0) rotate(-14deg) scale(.68)}
    7% {opacity:1}
    32% {opacity:1;transform:translate3d(20vw,-3vh,0) rotate(8deg) scale(.88)}
    64% {opacity:1;transform:translate3d(40vw,6vh,0) rotate(-5deg) scale(.82)}
    90% {opacity:.92;transform:translate3d(57vw,12vh,0) rotate(3deg) scale(.58)}
    96%,100% {opacity:0;transform:translate3d(57vw,12vh,0) rotate(3deg) scale(.5)}
  }
  @keyframes psCommunitySpaceFlightGlowMobile {
    0%,6% {opacity:0;transform:translateX(0) rotate(-10deg)}
    32% {opacity:.72;transform:translateX(20vw) rotate(-10deg)}
    65% {opacity:.48;transform:translateX(42vw) rotate(-10deg)}
    92%,100% {opacity:0;transform:translateX(57vw) rotate(-10deg)}
  }
}
@media(max-width:390px) {
  .ps-community-space-journey.is-full-canvas .ps-community-space-moon {top:16%;width:74px}
  .ps-community-space-journey.is-full-canvas .ps-community-space-earth {top:23%;width:150px}
}
@media(max-height:560px) {
  .ps-community-space-moon {top:12%;width:clamp(70px,10vw,134px)}
  .ps-community-space-earth {top:17%;width:clamp(145px,20vw,260px)}
  .ps-community-space-traveler {top:16%}
  .ps-community-space-status {bottom:14px;gap:5px}
}
@media(prefers-reduced-motion:reduce) {
  .ps-community-space-star,.ps-community-space-moon,.ps-community-space-earth,
  .ps-community-space-traveler,.ps-community-space-flight-glow,
  .ps-community-space-status-light,.ps-community-space-progress::after {
    animation:none!important;
  }
  .ps-community-space-traveler {opacity:1!important;transform:translate3d(26vw,5vh,0) rotate(0) scale(.75)!important}
  .ps-community-space-progress::after {left:0;width:100%;opacity:.5}
}
/* The connection screen and its split-chunk fallback must paint edge-to-edge. */
.ps-meetings-room:has(.ps-community-space-journey) {
  padding:0!important;
  gap:0!important;
  overflow:hidden!important;
  background:#070b13!important;
}
.ps-meetings-connecting:has(> .ps-community-space-journey) {
  position:absolute!important;
  inset:0!important;
  display:block!important;
  width:100%!important;
  height:100%!important;
  min-height:0!important;
  flex:1 1 auto!important;
  padding:0!important;
  overflow:hidden!important;
  background:#070b13!important;
}
.ps-meetings-lobby-astronaut:has(> .ps-community-space-journey) {
  position:relative!important;
  display:block!important;
  width:100%!important;
  height:100%!important;
  min-height:0!important;
  flex:1 1 auto!important;
  overflow:hidden!important;
  padding:0!important;
  border:0!important;
  border-radius:0!important;
  background:#070b13!important;
}
`;

function EarthArtwork() {
  return (
    <svg viewBox="0 0 360 360" role="img" aria-label="Planeta Tierra visto desde el espacio" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="psSpaceEarthOcean" cx="31%" cy="23%" r="82%">
          <stop offset="0%" stopColor="#64c7e8"/>
          <stop offset="32%" stopColor="#237aa9"/>
          <stop offset="70%" stopColor="#125079"/>
          <stop offset="100%" stopColor="#061b35"/>
        </radialGradient>
        <linearGradient id="psSpaceEarthNight" x1="8%" y1="12%" x2="88%" y2="90%">
          <stop offset="0%" stopColor="#061c37" stopOpacity="0"/>
          <stop offset="56%" stopColor="#031225" stopOpacity=".13"/>
          <stop offset="100%" stopColor="#010713" stopOpacity=".78"/>
        </linearGradient>
        <radialGradient id="psSpaceEarthAtmosphere" cx="32%" cy="25%" r="82%">
          <stop offset="65%" stopColor="#b5e9ff" stopOpacity="0"/>
          <stop offset="88%" stopColor="#7ed2ff" stopOpacity=".05"/>
          <stop offset="100%" stopColor="#8bd9ff" stopOpacity=".76"/>
        </radialGradient>
        <linearGradient id="psSpaceLand" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a0c78a"/>
          <stop offset="52%" stopColor="#5f9b79"/>
          <stop offset="100%" stopColor="#326b61"/>
        </linearGradient>
        <clipPath id="psSpaceEarthClip"><circle cx="180" cy="180" r="145"/></clipPath>
        <filter id="psSpaceEarthGlow"><feGaussianBlur stdDeviation="9"/></filter>
      </defs>
      <circle cx="180" cy="180" r="158" fill="#60b8e9" opacity=".12" filter="url(#psSpaceEarthGlow)"/>
      <circle cx="180" cy="180" r="151" fill="none" stroke="#8bdcff" strokeOpacity=".44" strokeWidth="3"/>
      <circle cx="180" cy="180" r="145" fill="url(#psSpaceEarthOcean)"/>
      <g clipPath="url(#psSpaceEarthClip)">
        <path d="M58 87 72 68 96 58 111 65 124 83 116 98 132 112 126 127 107 132 96 150 81 145 74 126 58 118 46 101Z" fill="url(#psSpaceLand)"/>
        <path d="m119 150 15 8 8 21-7 19 9 20-7 28-13 28-16-7-8-27-7-17 3-25-8-17 8-21Z" fill="#679b78"/>
        <path d="m146 78 20-18 34 3 20 15-4 19-18 11-12 20-22-2-17-18-9-13Z" fill="#81ac82"/>
        <path d="m174 133 24-12 20 7 19-3 25 17 12 26-17 14-23-7-17 13-18-7-11-22-19-4Z" fill="url(#psSpaceLand)"/>
        <path d="m207 194 22-11 21 11 16 27-9 28-20 11-18-18-20-10-6-21Z" fill="#5d9676"/>
        <path d="m270 75 28-10 21 16-3 24-21 8-22-15Z" fill="#6e9d78"/>
        <path d="m40 181 22-8 14 11-8 22-19 5-15-13Z" fill="#7eaa83" opacity=".65"/>
        <path d="M18 108c28-18 43-13 65-21s34-3 49 7M125 54c23 7 33 17 43 35M164 142c25-14 49-11 72-2s41 26 55 23M92 211c17 9 27 24 33 42s5 40 15 54" fill="none" stroke="#c3e2c5" strokeOpacity=".17" strokeWidth="4" strokeLinecap="round"/>
        <path d="M38 100c22-16 36-10 54-20 15-8 31-3 45 7M151 118c22-8 41-5 59 2 19 7 33 21 50 18M206 221c17-7 31 1 44 13" fill="none" stroke="#f2f8ff" strokeOpacity=".52" strokeWidth="5" strokeLinecap="round"/>
        <path d="M37 150c30-18 58-17 80-2 8 6 16 15 22 25M147 81c32-13 56-9 79 3 15 8 25 21 37 24M206 181c19-9 39-7 58 4" fill="none" stroke="#f6fbff" strokeOpacity=".28" strokeWidth="7" strokeLinecap="round"/>
        <circle cx="95" cy="174" r="4" fill="#d5ead5" opacity=".3"/>
        <circle cx="245" cy="133" r="3" fill="#e3efe8" opacity=".38"/>
        <rect x="25" y="25" width="310" height="310" fill="url(#psSpaceEarthNight)"/>
        <circle cx="180" cy="180" r="145" fill="url(#psSpaceEarthAtmosphere)"/>
      </g>
      <path d="M76 72c27-28 63-42 104-42" fill="none" stroke="#e5f7ff" strokeOpacity=".34" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );
}

function MoonArtwork() {
  return (
    <svg viewBox="0 0 220 220" role="img" aria-label="Luna con cráteres iluminados" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="psSpaceMoonSurface" cx="30%" cy="22%" r="82%">
          <stop offset="0%" stopColor="#f7f5ee"/>
          <stop offset="36%" stopColor="#d9dce0"/>
          <stop offset="76%" stopColor="#a4adb9"/>
          <stop offset="100%" stopColor="#647182"/>
        </radialGradient>
        <linearGradient id="psSpaceMoonShadow" x1="0%" y1="15%" x2="100%" y2="90%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0"/>
          <stop offset="58%" stopColor="#6a7788" stopOpacity=".08"/>
          <stop offset="100%" stopColor="#273447" stopOpacity=".64"/>
        </linearGradient>
        <clipPath id="psSpaceMoonClip"><circle cx="110" cy="110" r="92"/></clipPath>
      </defs>
      <circle cx="110" cy="110" r="101" fill="#dbe6f6" opacity=".08"/>
      <circle cx="110" cy="110" r="92" fill="url(#psSpaceMoonSurface)"/>
      <g clipPath="url(#psSpaceMoonClip)">
        <circle cx="70" cy="70" r="22" fill="#a5adb9" opacity=".28"/>
        <circle cx="70" cy="70" r="15" fill="#f3f4f2" opacity=".35"/>
        <circle cx="145" cy="49" r="12" fill="#7d8997" opacity=".21"/>
        <circle cx="145" cy="49" r="7" fill="#eef0ef" opacity=".42"/>
        <circle cx="151" cy="128" r="25" fill="#7c8795" opacity=".18"/>
        <circle cx="151" cy="128" r="18" fill="#eceded" opacity=".22"/>
        <circle cx="82" cy="151" r="10" fill="#738090" opacity=".24"/>
        <circle cx="82" cy="151" r="6" fill="#f1f1ef" opacity=".3"/>
        <circle cx="109" cy="105" r="5" fill="#6d7a8b" opacity=".18"/>
        <circle cx="48" cy="119" r="4" fill="#778292" opacity=".24"/>
        <circle cx="177" cy="89" r="8" fill="#687686" opacity=".19"/>
        <path d="M16 104c26-24 50-28 73-19M101 188c34-8 56-29 77-54" fill="none" stroke="#f5f6f5" strokeOpacity=".13" strokeWidth="6" strokeLinecap="round"/>
        <circle cx="110" cy="110" r="92" fill="url(#psSpaceMoonShadow)"/>
      </g>
      <circle cx="110" cy="110" r="91" fill="none" stroke="#fff" strokeOpacity=".33" strokeWidth="1.5"/>
    </svg>
  );
}

function AstronautArtwork() {
  return (
    <svg viewBox="0 0 180 220" role="img" aria-label="Astronauta viajando hacia la Tierra" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="psSpaceSuit" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff"/>
          <stop offset="58%" stopColor="#e0e8ef"/>
          <stop offset="100%" stopColor="#9eafbf"/>
        </linearGradient>
        <linearGradient id="psSpaceVisor" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#64e0ed"/>
          <stop offset="55%" stopColor="#159ac2"/>
          <stop offset="100%" stopColor="#075078"/>
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="205" rx="45" ry="8" fill="#020711" opacity=".35"/>
      <rect x="47" y="77" width="86" height="90" rx="26" fill="#8ba5b7" stroke="#d9e7f1" strokeWidth="4"/>
      <rect x="34" y="83" width="31" height="68" rx="13" fill="#afc2d0"/>
      <rect x="119" y="83" width="31" height="68" rx="13" fill="#dfe8ef"/>
      <path d="M39 99 26 115l8 27 21 6 8-17-12-12 3-15Z" fill="url(#psSpaceSuit)" stroke="#a2b5c5" strokeWidth="3"/>
      <path d="m141 99 13 16-8 27-21 6-8-17 12-12-3-15Z" fill="#f8fbff" stroke="#aebfcd" strokeWidth="3"/>
      <path d="m57 158-7 29 8 13 24-2 9-29Z" fill="#d8e3ec" stroke="#a8b8c8" strokeWidth="3"/>
      <path d="m123 158 7 29-8 13-24-2-9-29Z" fill="#f4f7fa" stroke="#a8b8c8" strokeWidth="3"/>
      <path d="m56 188-12 8-2 9 38 2 3-8-7-10Z" fill="#dce8f0" stroke="#a1b3c3" strokeWidth="3"/>
      <path d="m124 188 12 8 2 9-38 2-3-8 7-10Z" fill="#f4f7fa" stroke="#a1b3c3" strokeWidth="3"/>
      <rect x="58" y="71" width="64" height="75" rx="29" fill="url(#psSpaceSuit)" stroke="#f8fbff" strokeWidth="4"/>
      <rect x="66" y="82" width="48" height="48" rx="18" fill="url(#psSpaceVisor)" stroke="#93e8f5" strokeWidth="3"/>
      <path d="M74 91c10-8 23-8 32-3" fill="none" stroke="#d8fbff" strokeOpacity=".62" strokeWidth="4" strokeLinecap="round"/>
      <rect x="72" y="151" width="36" height="27" rx="6" fill="#b4c9d8" stroke="#e8f2f8" strokeWidth="2"/>
      <path d="M79 159h21M79 166h13" stroke="#6c90a9" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="105" cy="164" r="3" fill="#4f8da7"/>
      <rect x="52" y="88" width="14" height="17" rx="6" fill="#e8eff5"/>
      <rect x="114" y="88" width="14" height="17" rx="6" fill="#fff"/>
    </svg>
  );
}

export default function CommunitySpaceJourneyLoader({
  label = "Preparando la sala",
  detail = "Estableciendo una conexión segura",
  fullCanvas = false,
}: CommunitySpaceJourneyLoaderProps) {
  return (
    <div
      className={"ps-community-space-journey" + (fullCanvas ? " is-full-canvas" : "")}
      role="status"
      aria-live="polite"
      aria-label={label}
      aria-busy="true"
    >
      <style>{SPACE_LOADER_STYLES}</style>
      <div className="ps-community-space-scene" aria-hidden="true">
        <div className="ps-community-space-nebula ps-community-space-nebula-one"/>
        <div className="ps-community-space-nebula ps-community-space-nebula-two"/>
        <div className="ps-community-space-starfield">
          {SPACE_STARS.map((star) => (
            <span
              key={star.id}
              className={"ps-community-space-star" + (star.size > 1.9 ? " is-bright" : "")}
              style={{
                left: star.x + "%",
                top: star.y + "%",
                "--star-size": star.size + "px",
                "--star-opacity": star.opacity,
                "--star-delay": star.delay + "s",
                "--star-duration": star.duration + "s",
                "--star-color": star.warm ? "#f5e8d0" : "#dceaff",
              } as CSSProperties}
            />
          ))}
        </div>

        <div className="ps-community-space-moon"><MoonArtwork/></div>
        <div className="ps-community-space-earth">
          <div className="ps-community-space-earth-halo"/>
          <EarthArtwork/>
        </div>
        <div className="ps-community-space-flight-glow"/>
        <div className="ps-community-space-traveler"><AstronautArtwork/></div>
      </div>

      <div className="ps-community-space-status">
        <span className="ps-community-space-status-kicker">
          <i className="ps-community-space-status-light"/>
          PEAKSCORE · CONEXIÓN EN CURSO
        </span>
        <strong className="ps-community-space-status-title">{label}</strong>
        <span className="ps-community-space-status-detail">{detail}</span>
        <div className="ps-community-space-progress" aria-hidden="true"/>
      </div>
    </div>
  );
}
