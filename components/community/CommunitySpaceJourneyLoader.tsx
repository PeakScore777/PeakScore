"use client";

import type { CSSProperties } from "react";

type CommunitySpaceJourneyLoaderProps = {
  label?: string;
  detail?: string;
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
  min-height:320px;
  max-height:min(680px,100%);
  flex:1 1 auto;
  overflow:hidden;
  isolation:isolate;
  border:1px solid rgb(151 169 194 / 13%);
  border-radius:18px;
  color:#f4f7fc;
  background:
    radial-gradient(ellipse at 20% 22%,rgb(42 62 91 / 24%),transparent 32%),
    radial-gradient(ellipse at 82% 66%,rgb(22 62 91 / 20%),transparent 35%),
    linear-gradient(145deg,#070b13 0%,#0a111d 48%,#080d16 100%);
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
  container-type:size;
  --earth-size:clamp(142px,18vw,248px);
  --earth-right:clamp(22px,4.5%,58px);
  --earth-bottom:clamp(34px,9%,82px);
  --earth-land-x:clamp(118px,15vw,206px);
  --earth-land-y:clamp(118px,15vw,206px);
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
  top:clamp(18px,4.5%,42px);
  left:clamp(18px,4%,48px);
  width:clamp(72px,8vw,128px);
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
  top:auto;
  right:var(--earth-right);
  bottom:var(--earth-bottom);
  width:var(--earth-size);
  aspect-ratio:1;
  filter:drop-shadow(0 13px 20px rgb(0 0 0 / 36%));
  animation:psCommunitySpaceEarthFloat 8.4s ease-in-out infinite;
}
.ps-community-space-earth-astronaut {
  position:absolute;
  z-index:3;
  top:15%;
  left:15%;
  width:19%;
  opacity:0;
  filter:drop-shadow(0 3px 5px rgb(0 0 0 / 42%));
  transform:rotate(20deg) scale(.62);
  transform-origin:50% 50%;
  pointer-events:none;
  animation:psCommunitySpaceAstronautLanded 18s ease 1 both;
}
.ps-community-space-earth-astronaut svg {display:block;width:100%;height:auto}
.ps-community-space-traveler {
  position:absolute;
  z-index:4;
  top:15%;
  left:10%;
  width:clamp(48px,5.6vw,74px);
  height:auto;
  overflow:visible;
  filter:drop-shadow(0 9px 14px rgb(0 0 0 / 42%));
  transform-origin:50% 50%;
  animation:psCommunitySpaceAstronautToEarth 18s cubic-bezier(.48,.04,.22,1) 1 both;
  pointer-events:none;
  will-change:left,top,transform,opacity;
}
.ps-community-space-traveler svg {display:block;width:100%;height:auto;overflow:visible}
.ps-community-space-flight-glow {
  position:absolute;
  z-index:3;
  top:15%;
  left:10%;
  width:clamp(60px,8vw,112px);
  height:clamp(14px,2vw,28px);
  border-radius:50%;
  background:linear-gradient(90deg,transparent,rgb(119 181 228 / 22%),transparent);
  filter:blur(13px);
  opacity:0;
  transform:rotate(34deg);
  animation:psCommunitySpaceFlightGlow 18s ease-in-out 1 both;
  pointer-events:none;
}
.ps-community-space-status {
  position:absolute;
  z-index:6;
  right:18px;
  bottom:clamp(24px,5.5vh,54px);
  left:18px;
  display:flex;
  flex-direction:column;
  align-items:center;
  gap:8px;
  pointer-events:none;
  text-align:center;
}
.ps-community-space-status-title {
  color:#f5f7fb;
  font-family:var(--font-name-discord-display),var(--font-name-creator-sans),Inter,ui-sans-serif,sans-serif;
  font-size:clamp(16px,1.32vw,19px);
  font-weight:760;
  letter-spacing:-.035em;
  line-height:1.18;
  text-shadow:0 3px 22px rgb(0 0 0 / 42%);
  text-wrap:balance;
}
.ps-community-space-status-detail {
  color:#98a5b6;
  font-family:var(--font-name-creator-sans),Inter,ui-sans-serif,sans-serif;
  font-size:11px;
  font-weight:500;
  letter-spacing:.018em;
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
  0%,100% {transform:translate3d(0,0,0)}
  50% {transform:translate3d(0,-7px,0)}
}
@keyframes psCommunitySpaceMoonRotate {
  to {transform:rotate(360deg)}
}
@keyframes psCommunitySpaceEarthRotate {
  to {transform:rotate(360deg)}
}
.ps-community-space-moon-surface {
  transform-box:view-box;
  transform-origin:110px 110px;
  animation:psCommunitySpaceMoonRotate 74s linear infinite;
}
.ps-community-space-earth-surface {
  transform-box:view-box;
  transform-origin:180px 180px;
  animation:psCommunitySpaceEarthRotate 96s linear infinite;
}
@keyframes psCommunitySpaceAstronautToEarth {
  0% {opacity:0;left:10%;top:15%;transform:rotate(-14deg) scale(.62)}
  7% {opacity:1;left:10%;top:15%;transform:rotate(-8deg) scale(.72)}
  24% {opacity:1;left:40cqw;top:34cqh;transform:rotate(3deg) scale(.7)}
  58% {opacity:1;left:40cqw;top:34cqh;transform:rotate(3deg) scale(.7)}
  82% {opacity:1;left:calc(100cqw - var(--earth-right) - var(--earth-land-x) - 38px);top:calc(100cqh - var(--earth-bottom) - var(--earth-land-y) - 30px);transform:rotate(17deg) scale(.64)}
  94% {opacity:.96;left:calc(100cqw - var(--earth-right) - var(--earth-land-x));top:calc(100cqh - var(--earth-bottom) - var(--earth-land-y));transform:rotate(20deg) scale(.62)}
  100% {opacity:0;left:calc(100cqw - var(--earth-right) - var(--earth-land-x));top:calc(100cqh - var(--earth-bottom) - var(--earth-land-y));transform:rotate(20deg) scale(.62)}
}
@keyframes psCommunitySpaceAstronautLanded {
  0%,92% {opacity:0}
  98%,100% {opacity:1}
}
@keyframes psCommunitySpaceFlightGlow {
  0%,7% {opacity:0;left:10%;top:15%;transform:rotate(34deg) scaleX(.5)}
  24% {opacity:.28;left:40cqw;top:34cqh;transform:rotate(34deg) scaleX(.85)}
  58% {opacity:.22;left:40cqw;top:34cqh;transform:rotate(34deg) scaleX(.82)}
  82% {opacity:.12;left:calc(100cqw - var(--earth-right) - var(--earth-land-x) - 38px);top:calc(100cqh - var(--earth-bottom) - var(--earth-land-y) - 30px);transform:rotate(34deg) scaleX(.7)}
  94%,100% {opacity:0;left:calc(100cqw - var(--earth-right) - var(--earth-land-x));top:calc(100cqh - var(--earth-bottom) - var(--earth-land-y))}
}
@media(max-width:760px) {
  .ps-community-space-scene {
    --earth-size:clamp(110px,34vw,160px);
    --earth-right:4%;
    --earth-bottom:clamp(30px,15%,76px);
    --earth-land-x:clamp(92px,28.22vw,133px);
    --earth-land-y:clamp(92px,28.22vw,133px);
  }
  .ps-community-space-moon {top:clamp(14px,4%,24px);left:4%;width:clamp(58px,17vw,88px)}
  .ps-community-space-traveler {top:15%;left:8%;width:clamp(42px,11.5vw,56px)}
  .ps-community-space-flight-glow {top:15%;left:8%;width:clamp(52px,18vw,92px)}
  .ps-community-space-earth-astronaut {width:22%}
  .ps-community-space-status {bottom:clamp(18px,5vh,34px);gap:7px}
  .ps-community-space-status-title {font-size:13px}
  .ps-community-space-status-detail {font-size:10px}
}
@media(max-height:560px) {
  .ps-community-space-scene {
    --earth-size:clamp(105px,15vw,150px);
    --earth-bottom:clamp(18px,7%,34px);
    --earth-land-x:clamp(87px,12.45vw,125px);
    --earth-land-y:clamp(87px,12.45vw,125px);
  }
  .ps-community-space-moon {top:clamp(12px,3%,20px);width:clamp(56px,8vw,92px)}
  .ps-community-space-traveler {top:14%}
  .ps-community-space-status {bottom:14px;gap:5px}
}
@media(prefers-reduced-motion:reduce) {
  .ps-community-space-star,.ps-community-space-moon,.ps-community-space-earth,
  .ps-community-space-moon-surface,.ps-community-space-earth-surface,
  .ps-community-space-traveler,.ps-community-space-flight-glow,.ps-community-space-earth-astronaut {
    animation:none!important;
  }
  .ps-community-space-traveler,.ps-community-space-flight-glow {opacity:0!important}
  .ps-community-space-earth-astronaut {opacity:1!important}
}

`;

function EarthArtwork() {
  return (
    <svg viewBox="0 0 360 360" role="img" aria-label="Planeta Tierra visto desde el espacio" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="psSpaceEarthOcean" cx="29%" cy="24%" r="78%">
          <stop offset="0%" stopColor="#62b9d7"/>
          <stop offset="30%" stopColor="#287fa8"/>
          <stop offset="68%" stopColor="#124c70"/>
          <stop offset="100%" stopColor="#071a30"/>
        </radialGradient>
        <radialGradient id="psSpaceEarthShade" cx="32%" cy="26%" r="76%">
          <stop offset="52%" stopColor="#031426" stopOpacity="0"/>
          <stop offset="78%" stopColor="#031426" stopOpacity=".16"/>
          <stop offset="100%" stopColor="#010812" stopOpacity=".83"/>
        </radialGradient>
        <linearGradient id="psSpaceLand" x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor="#b5c99a"/>
          <stop offset="36%" stopColor="#83aa7c"/>
          <stop offset="72%" stopColor="#4f836a"/>
          <stop offset="100%" stopColor="#315d55"/>
        </linearGradient>
        <linearGradient id="psSpaceDesert" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d0c39a"/>
          <stop offset="100%" stopColor="#8e9874"/>
        </linearGradient>
        <radialGradient id="psSpaceMoonlight" cx="28%" cy="21%" r="68%">
          <stop offset="0%" stopColor="#fff" stopOpacity=".24"/>
          <stop offset="62%" stopColor="#d5f1ff" stopOpacity=".06"/>
          <stop offset="100%" stopColor="#b8e7ff" stopOpacity="0"/>
        </radialGradient>
        <clipPath id="psSpaceEarthClip"><circle cx="180" cy="180" r="145"/></clipPath>
        <filter id="psSpaceEarthTexture" x="0" y="0" width="360" height="360" filterUnits="userSpaceOnUse">
          <feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" seed="18" stitchTiles="stitch"/>
          <feColorMatrix type="saturate" values="0"/>
          <feComponentTransfer><feFuncA type="table" tableValues="0 .13"/></feComponentTransfer>
        </filter>
      </defs>
      <circle cx="180" cy="180" r="145" fill="url(#psSpaceEarthOcean)"/>
      <g className="ps-community-space-earth-surface" clipPath="url(#psSpaceEarthClip)">
        <path d="M48 91 61 75 77 69 87 58 104 62 111 72 127 74 136 90 129 101 143 111 137 126 120 130 113 143 98 145 89 159 74 152 67 137 54 129 45 112Z" fill="url(#psSpaceLand)"/>
        <path d="m108 151 13 4 10 13 4 15 13 11 3 19-8 18-4 25-13 25-12-12-7-22-8-15 2-20-10-20 5-18Z" fill="#5e9273"/>
        <path d="m143 72 13-13 19 3 12-7 20 7 13 14-5 16-16 8-10 15-17-2-14-13-12-4-9-12Z" fill="url(#psSpaceDesert)"/>
        <path d="m175 126 12-9 17 1 13-7 16 6 14-3 19 12 15 17-4 16-15 9-18-3-12 12-18-3-11-13-17-2-10-15-17-3Z" fill="url(#psSpaceLand)"/>
        <path d="m205 193 14-11 17 4 11 12 15 6 8 18-7 21-13 4-12 16-15-8-5-18-17-12-5-17Z" fill="#648e70"/>
        <path d="m274 77 17-11 15 7 9 15-4 15-17 7-16-10-8-12Z" fill="#789d7c"/>
        <path d="m32 184 18-12 16 5 8 13-7 17-18 8-16-11Z" fill="#8fa77b" opacity=".78"/>
        <path d="M58 91c12-9 20-9 32-7 11 2 20-1 29-7M75 139c12-13 25-13 39-10M109 160c10 7 15 17 17 31M147 76c13 3 25 10 34 22M172 135c20-8 34-7 49 2 15 8 27 9 42 7M211 203c12-7 25-4 36 5" fill="none" stroke="#dce9c9" strokeOpacity=".2" strokeWidth="3" strokeLinecap="round"/>
        <path d="M35 108c21-18 38-18 57-12 11 4 21 3 33-4M84 177c13-10 28-9 39 1M147 91c18-10 34-8 49 0 13 7 20 15 33 16M204 167c20-8 39-6 57 5M226 237c11-9 24-7 35 1" fill="none" stroke="#edf5f3" strokeOpacity=".38" strokeWidth="5" strokeLinecap="round"/>
        <path d="M48 71c28-22 54-24 77-10M122 52c15-4 31-1 43 6M181 112c22-8 44-3 62 8 13 8 20 18 34 20M92 217c17 14 24 33 26 52M243 189c17 2 29 12 38 25" fill="none" stroke="#f7fbff" strokeOpacity=".18" strokeWidth="8" strokeLinecap="round"/>
        <rect width="360" height="360" fill="#d9e8ef" filter="url(#psSpaceEarthTexture)" opacity=".42"/>
      </g>
      <circle cx="180" cy="180" r="145" fill="url(#psSpaceEarthShade)"/>
      <circle cx="180" cy="180" r="145" fill="url(#psSpaceMoonlight)"/>
      <circle cx="180" cy="180" r="144" fill="none" stroke="#a9d0df" strokeOpacity=".2" strokeWidth="1.2"/>
    </svg>
  );
}

function MoonArtwork() {
  return (
    <svg viewBox="0 0 220 220" role="img" aria-label="Luna con superficie craterizada" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="psSpaceMoonSurface" cx="29%" cy="22%" r="82%">
          <stop offset="0%" stopColor="#f5f3ec"/>
          <stop offset="36%" stopColor="#d5d7d8"/>
          <stop offset="72%" stopColor="#a1aab5"/>
          <stop offset="100%" stopColor="#596879"/>
        </radialGradient>
        <radialGradient id="psSpaceMoonShadow" cx="31%" cy="24%" r="78%">
          <stop offset="52%" stopColor="#fff" stopOpacity="0"/>
          <stop offset="82%" stopColor="#263241" stopOpacity=".2"/>
          <stop offset="100%" stopColor="#111c2b" stopOpacity=".78"/>
        </radialGradient>
        <radialGradient id="psSpaceCrater" cx="32%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#f5f5f0" stopOpacity=".48"/>
          <stop offset="58%" stopColor="#8e98a4" stopOpacity=".2"/>
          <stop offset="100%" stopColor="#5d6877" stopOpacity=".44"/>
        </radialGradient>
        <clipPath id="psSpaceMoonClip"><circle cx="110" cy="110" r="92"/></clipPath>
        <filter id="psSpaceMoonTexture" x="0" y="0" width="220" height="220" filterUnits="userSpaceOnUse">
          <feTurbulence type="fractalNoise" baseFrequency=".065" numOctaves="4" seed="9" stitchTiles="stitch"/>
          <feColorMatrix type="saturate" values="0"/>
          <feComponentTransfer><feFuncA type="table" tableValues="0 .22"/></feComponentTransfer>
        </filter>
      </defs>
      <circle cx="110" cy="110" r="92" fill="url(#psSpaceMoonSurface)"/>
      <g className="ps-community-space-moon-surface" clipPath="url(#psSpaceMoonClip)">
        <g fill="url(#psSpaceCrater)" stroke="#f5f6f4" strokeOpacity=".16" strokeWidth="1.4">
          <ellipse cx="69" cy="67" rx="19" ry="16"/>
          <ellipse cx="145" cy="48" rx="11" ry="9"/>
          <ellipse cx="151" cy="127" rx="22" ry="19"/>
          <ellipse cx="82" cy="151" rx="10" ry="8"/>
          <ellipse cx="111" cy="105" rx="6" ry="5"/>
          <ellipse cx="47" cy="119" rx="5" ry="4"/>
          <ellipse cx="177" cy="88" rx="8" ry="7"/>
          <ellipse cx="119" cy="179" rx="9" ry="7"/>
          <ellipse cx="184" cy="158" rx="6" ry="5"/>
          <ellipse cx="42" cy="174" rx="7" ry="6"/>
        </g>
        <g fill="none" stroke="#758291" strokeOpacity=".32" strokeWidth="2">
          <path d="M52 65c8-11 23-13 33-2M136 46c5-7 14-8 20-2M135 126c8-13 25-16 34-4M73 150c4-8 12-10 18-4M105 103c3-4 9-5 12-1"/>
        </g>
        <g fill="#fff" opacity=".26">
          <circle cx="62" cy="60" r="2.2"/><circle cx="141" cy="43" r="1.4"/>
          <circle cx="142" cy="119" r="2.4"/><circle cx="76" cy="145" r="1.2"/>
          <circle cx="114" cy="99" r="1.1"/><circle cx="173" cy="83" r="1.4"/>
          <circle cx="113" cy="174" r="1.3"/>
        </g>
        <path d="M30 92c20-25 41-34 67-30M89 188c24-8 45-26 57-48M145 67c15 1 28 10 39 20" fill="none" stroke="#f7f7f2" strokeOpacity=".13" strokeWidth="7" strokeLinecap="round"/>
        <rect width="220" height="220" fill="#d9dfe5" filter="url(#psSpaceMoonTexture)" opacity=".34"/>
      </g>
      <circle cx="110" cy="110" r="92" fill="url(#psSpaceMoonShadow)"/>
      <circle cx="110" cy="110" r="91" fill="none" stroke="#f8fafc" strokeOpacity=".25" strokeWidth="1.1"/>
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
  detail = "Preparando audio y vídeo",
}: CommunitySpaceJourneyLoaderProps) {
  return (
    <div
      className="ps-community-space-journey"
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
          <EarthArtwork/>
          <div className="ps-community-space-earth-astronaut"><AstronautArtwork/></div>
        </div>
        <div className="ps-community-space-flight-glow"/>
        <div className="ps-community-space-traveler"><AstronautArtwork/></div>
      </div>

      <div className="ps-community-space-status">
        <strong className="ps-community-space-status-title">{label}</strong>
        <span className="ps-community-space-status-detail">{detail}</span>
      </div>
    </div>
  );
}
