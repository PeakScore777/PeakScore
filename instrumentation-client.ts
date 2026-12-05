import posthog from "posthog-js";

let initialized = false;
let restoreCaptureAfterReconnect = false;

function initializePostHog() {
  if (initialized || !navigator.onLine) return;
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    defaults: "2026-05-30",
    autocapture: false,
    capture_performance: false,
    capture_heatmaps: false,
  });
  initialized = true;
}

function handleOffline() {
  if (!initialized) return;
  restoreCaptureAfterReconnect = !posthog.has_opted_out_capturing();
  posthog.disabled = true;
  if (restoreCaptureAfterReconnect) posthog.opt_out_capturing();
}

function handleOnline() {
  if (!initialized) {
    initializePostHog();
    return;
  }
  posthog.disabled = false;
  if (restoreCaptureAfterReconnect) {
    restoreCaptureAfterReconnect = false;
    posthog.opt_in_capturing({ captureEventName: false });
  }
}

// Analytics must not even initialize while the browser is offline.
if (typeof window !== "undefined") {
  if (navigator.onLine) initializePostHog();
  window.addEventListener("offline", handleOffline);
  window.addEventListener("online", handleOnline);
}
