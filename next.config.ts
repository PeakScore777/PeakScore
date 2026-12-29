import type { NextConfig } from "next";

const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
  : "";

// Resumable Orby uploads use Supabase's dedicated Storage hostname rather
// than the project's REST/Auth hostname. Keep this exact origin in the CSP
// instead of broadly allowing every Supabase subdomain.
// Supabase Realtime uses a WebSocket even though its project URL is HTTPS.
const supabaseRealtimeOrigin = (() => {
  if (!supabaseOrigin) return "";
  try {
    const url = new URL(supabaseOrigin);
    return `wss://${url.host}`;
  } catch {
    return "";
  }
})();

const supabaseStorageOrigin = (() => {
  const configuredUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!configuredUrl) return "";

  try {
    const hostname = new URL(configuredUrl).hostname;
    const projectRef = hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i)?.[1];
    return projectRef ? `https://${projectRef}.storage.supabase.co` : "";
  } catch {
    return "";
  }
})();

const posthogOrigin = process.env.NEXT_PUBLIC_POSTHOG_HOST
  ? new URL(process.env.NEXT_PUBLIC_POSTHOG_HOST).origin
  : "";

// LiveKit signalling starts on the configured project host, then LiveKit Cloud
// may route the SDK to regional *.livekit.cloud endpoints. Allow only the exact
// configured host plus LiveKit's own cloud domain (never arbitrary external hosts).
// The API key/secret are never included in CSP or exposed to the browser.
const liveKitConnectOrigins = (() => {
  const configuredUrl = process.env.LIVEKIT_URL;
  if (!configuredUrl) return [];

  try {
    const url = new URL(configuredUrl);
    if (!["wss:", "https:"].includes(url.protocol)) return [];
    const origins = [
      `wss://${url.host}`,
      `https://${url.host}`,
    ];
    if (url.hostname === "livekit.cloud" || url.hostname.endsWith(".livekit.cloud")) {
      origins.push("wss://*.livekit.cloud", "https://*.livekit.cloud");
    }
    return Array.from(new Set(origins));
  } catch {
    return [];
  }
})();

const isDevelopment =
  process.env.NODE_ENV === "development";

const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value:
      "accelerometer=(), autoplay=(self), camera=(self), clipboard-read=(), clipboard-write=(), display-capture=(self), geolocation=(), gyroscope=(), microphone=(self), payment=(), usb=()",
  },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
  {
    key: "Cross-Origin-Resource-Policy",
    value: "same-origin",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",

      [
        "script-src",
        "'self'",
        "'unsafe-inline'",
        "'wasm-unsafe-eval'",
        ...(isDevelopment ? ["'unsafe-eval'"] : []),
        "https://challenges.cloudflare.com",
        "https://us-assets.i.posthog.com",
        "https://cdn.jsdelivr.net",
      ].join(" "),

      "style-src 'self' 'unsafe-inline'",

      ["img-src 'self' data: blob:", supabaseOrigin, supabaseStorageOrigin].filter(Boolean).join(" "),

      "font-src 'self' data:",

      [
        "connect-src",
        "'self'",
        "blob:",
        supabaseOrigin,
        supabaseRealtimeOrigin,
        supabaseStorageOrigin,
        posthogOrigin,
        "https://us-assets.i.posthog.com",
        "https://challenges.cloudflare.com",
        "https://generativelanguage.googleapis.com",
        "https://cdn.jsdelivr.net",
        "https://cdn.mint.gg",
        "https://storage.googleapis.com",
        "wss://generativelanguage.googleapis.com",
        ...liveKitConnectOrigins,
      ]
        .filter(Boolean)
        .join(" "),

      "frame-src 'self' https://challenges.cloudflare.com",

      "worker-src 'self' blob:",

      ["media-src 'self' blob: https://sfxfree.com https://cdn.freesound.org", supabaseOrigin, supabaseStorageOrigin].filter(Boolean).join(" "),
    ].join("; "),
  },
];

const creatorDriveSecurityHeaders = securityHeaders.map((header) => {
  if (header.key === "X-Frame-Options") {
    return { ...header, value: "SAMEORIGIN" };
  }
  if (header.key === "Content-Security-Policy") {
    return {
      ...header,
      value: header.value.replace("frame-ancestors 'none'", "frame-ancestors 'self'"),
    };
  }
  return header;
});

const nextConfig: NextConfig = {
  // Keep Turbopack anchored to this app, avoiding ambiguous workspace-root detection.
  turbopack: {
    root: process.cwd(),
  },

  serverExternalPackages: [
    "pdf-parse",
    "qpdf-compress",
    "@napi-rs/canvas",
  ],

  images: {
    qualities: [75, 78, 85],
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [{
          protocol: "https",
          hostname: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname,
          pathname: "/storage/v1/object/public/**",
        }]
      : [],
  },

  async headers() {
    return [
      // Keep the strict clickjacking policy everywhere except the authenticated
      // PDF endpoints, which must be embeddable by the same-origin Creator viewer.
      {
        source: "/((?!api/creator/drive/).*)",
        headers: securityHeaders,
      },
      {
        source: "/api/creator/drive/:path*",
        headers: creatorDriveSecurityHeaders,
      },
      // The class lab is embedded by /dev/omegax-visual-showcase. Development only: production keeps the strict policy.
      ...(isDevelopment ? [{ source: "/dev/omegax-board", headers: creatorDriveSecurityHeaders }] : []),
    ];
  },
};

export default nextConfig;
