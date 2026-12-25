import type { Metadata } from "next";
import type { ReactNode } from "react";
import GlobalNavbar from "@/components/layout/GlobalNavbar";
import MobileBottomNavigation from "@/components/layout/MobileBottomNavigation";
import FontResumeRecovery from "@/components/layout/FontResumeRecovery";

import "./globals.css";
import "./mobile-navigation.css";
import "react-inner-image-zoom/lib/styles.min.css";
import "yet-another-react-lightbox/styles.css";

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
      <body>
        <FontResumeRecovery />
        <GlobalNavbar />
        {children}
        <MobileBottomNavigation />
      </body>
    </html>
  );
}