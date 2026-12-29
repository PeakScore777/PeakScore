import posthog from "posthog-js";

let initialized = false;
// In-memory only. opt_out_capturing() persists in the browser, so closing the
// tab while offline would exclude that visitor from analytics for good.
let captureAllowed = true;

function initializePostHog() {
  if (initialized || !navigator.onLine) return;
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    defaults: "2026-05-30",
    autocapture: false,
    capture_performance: false,
    capture_heatmaps: false,
    before_send: (event) => (captureAllowed ? event : null),
  });
  initialized = true;
}

function handleOffline() {
  captureAllowed = false;
}

function handleOnline() {
  captureAllowed = true;
  initializePostHog();
}

// Analytics must not even initialize while the browser is offline.
if (typeof window !== "undefined") {
  if (navigator.onLine) initializePostHog();
  window.addEventListener("offline", handleOffline);
  window.addEventListener("online", handleOnline);
}
