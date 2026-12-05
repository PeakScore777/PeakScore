import { createBrowserClient } from "@supabase/ssr";

// Supabase is used throughout the app. This is the final safety net: when the
// browser reports offline, reject locally before fetch reaches the network
// stack, so no Supabase request or native ERR_INTERNET_DISCONNECTED appears.
const offlineAwareFetch: typeof fetch = (input, init) => {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return Promise.reject(new TypeError("Network unavailable."));
  }
  return fetch(input, init);
};

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { global: { fetch: offlineAwareFetch } },
);

if (typeof window !== "undefined") {
  const syncAuthRefresh = () => {
    if (navigator.onLine && document.visibilityState === "visible") {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  };
  const handleOffline = () => {
    syncAuthRefresh();
    supabase.realtime.disconnect();
  };
  const handleOnline = () => {
    syncAuthRefresh();
    supabase.realtime.connect();
  };

  window.addEventListener("offline", handleOffline);
  window.addEventListener("online", handleOnline);
  document.addEventListener("visibilitychange", syncAuthRefresh);

  if (!navigator.onLine) handleOffline();
  else syncAuthRefresh();
}