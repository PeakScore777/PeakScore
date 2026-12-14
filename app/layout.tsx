import type { Metadata } from "next";
import { ReactNode } from "react";
import { Caveat, Inter, Kalam, Press_Start_2P, Silkscreen } from "next/font/google";
import {
  Archivo, Audiowide, Barlow_Condensed, Black_Ops_One, Bodoni_Moda, DM_Sans,
  Cherry_Bomb_One, Chicle, Creepster, Dancing_Script, DM_Serif_Display,
  IBM_Plex_Mono, MuseoModerno, New_Rocker, Orbitron, Permanent_Marker, Pixelify_Sans,
  Alfa_Slab_One, Cinzel, Oxanium, Playpen_Sans, Racing_Sans_One, Righteous, Russo_One, Space_Grotesk, Teko, UnifrakturMaguntia, Zilla_Slab,
} from "next/font/google";

import GlobalNavbar from "@/components/layout/GlobalNavbar";
import MobileBottomNavigation from "@/components/layout/MobileBottomNavigation";
import FontResumeRecovery from "@/components/layout/FontResumeRecovery";

import "./globals.css";
import "./mobile-navigation.css";
import "react-inner-image-zoom/lib/styles.min.css";
import "yet-another-react-lightbox/styles.css";

const pixelFont = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-press-start",
  preload: false,
});

const silkscreenFont = Silkscreen({
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-silkscreen",
  preload: false,
});

const nameFont_classic = Inter({ subsets: ["latin"], display: "swap", variable: "--font-name-classic", preload: false });
const nameFont_tempo = Zilla_Slab({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-tempo", preload: false });
const nameFont_sakura = Cherry_Bomb_One({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-sakura", preload: false });
const nameFont_jellybean = Chicle({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-jellybean", preload: false });
const nameFont_modern = MuseoModerno({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-modern", preload: false });
const nameFont_medieval = UnifrakturMaguntia({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-medieval", preload: false });
const nameFont_premium = Alfa_Slab_One({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-premium", preload: false });
const nameFont_pixel = Pixelify_Sans({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-pixel", preload: false });
const nameFont_vampyre = Creepster({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-vampyre", preload: false });
const nameFont_monkey = Playpen_Sans({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-monkey", preload: false });
const nameFont_mainframe = Orbitron({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-mainframe", preload: false });
const nameFont_headbang = New_Rocker({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-headbang", preload: false });
const nameFont_display = Barlow_Condensed({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-display", preload: false });
const nameFont_editorial = DM_Serif_Display({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-editorial", preload: false });
const nameFont_elegant = Bodoni_Moda({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-elegant", preload: false });
const nameFont_geometric = Space_Grotesk({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-geometric", preload: false });
const nameFont_retro = Russo_One({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-retro", preload: false });
const nameFont_handwritten = Permanent_Marker({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-handwritten", preload: false });
const nameFont_signature = Dancing_Script({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-signature", preload: false });
const nameFont_techno = Audiowide({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-techno", preload: false });
const nameFont_rounded = Righteous({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-rounded", preload: false });
const nameFont_stencil = Black_Ops_One({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-stencil", preload: false });

const nameFont_discordDisplay = Archivo({ weight: ["400", "500", "600", "700", "800", "900"], subsets: ["latin"], display: "swap", variable: "--font-name-discord-display", preload: false });
const nameFont_creatorSans = DM_Sans({ weight: ["400", "500", "600", "700", "800"], subsets: ["latin"], display: "swap", variable: "--font-name-creator-sans", preload: false });
const nameFont_streamMono = IBM_Plex_Mono({ weight: ["400", "500", "600", "700"], subsets: ["latin"], display: "swap", variable: "--font-name-stream-mono", preload: false });
const nameFont_streetBlock = Racing_Sans_One({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-name-street-block", preload: false });
const nameFont_actionCondensed = Teko({ weight: ["400", "500", "600", "700"], subsets: ["latin"], display: "swap", variable: "--font-name-action-condensed", preload: false });
const nameFont_cyberRacer = Oxanium({ weight: ["400", "500", "600", "700", "800"], subsets: ["latin"], display: "swap", variable: "--font-name-cyber-racer", preload: false });
const nameFont_epicRpg = Cinzel({ weight: ["400", "500", "600", "700", "800", "900"], subsets: ["latin"], display: "swap", variable: "--font-name-epic-rpg", preload: false });


// OmegaX class board: a narrow, quick marker hand like Studdy's (only the class uses it).
const boardHandFont = Caveat({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-omx-hand",
  preload: false,
});

const handwritingFont = Kalam({
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-handwriting",
  preload: false,
});

export const metadata: Metadata = {
  title: "PeakScore",
  description: "Preparación ICFES",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="es" translate="no">
      <head>
        <meta name="google" content="notranslate" />
        {process.env.LIVEKIT_URL && (
          <meta name="peakscore-livekit-url" content={process.env.LIVEKIT_URL} />
        )}
      </head>
      <body className={`${pixelFont.variable} ${silkscreenFont.variable} ${handwritingFont.variable} ${boardHandFont.variable} ${nameFont_classic.variable} ${nameFont_tempo.variable} ${nameFont_sakura.variable} ${nameFont_jellybean.variable} ${nameFont_modern.variable} ${nameFont_medieval.variable} ${nameFont_premium.variable} ${nameFont_pixel.variable} ${nameFont_vampyre.variable} ${nameFont_monkey.variable} ${nameFont_mainframe.variable} ${nameFont_headbang.variable} ${nameFont_display.variable} ${nameFont_editorial.variable} ${nameFont_elegant.variable} ${nameFont_geometric.variable} ${nameFont_retro.variable} ${nameFont_handwritten.variable} ${nameFont_signature.variable} ${nameFont_techno.variable} ${nameFont_rounded.variable} ${nameFont_stencil.variable} ${nameFont_discordDisplay.variable} ${nameFont_creatorSans.variable} ${nameFont_streamMono.variable} ${nameFont_streetBlock.variable} ${nameFont_actionCondensed.variable} ${nameFont_cyberRacer.variable} ${nameFont_epicRpg.variable}`}>
        <FontResumeRecovery />
        <GlobalNavbar />
        {children}
        <MobileBottomNavigation />
      </body>
    </html>
  );
}