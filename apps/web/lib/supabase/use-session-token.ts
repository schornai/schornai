import { parseCookieHeader, stringFromBase64URL } from "@supabase/ssr";
import { SUPABASE_COOKIE_NAME } from "@/lib/supabase/_shared";
import { trySync } from "@schornio/aibox-package-utils/trySync";
import { useSyncExternalStore } from "react";

function readSession(cookieName: string) {
  const cookies = new Map(
    parseCookieHeader(document.cookie).map(({ name, value }) => [name, value]),
  );
  // Supabase splits large sessions (for example SSO claims) into .0, .1, ...
  // cookies. Follow its storage format and prefer the unchunked value if set.
  let cookie = cookies.get(cookieName) ?? "";
  if (!cookie) {
    for (let index = 0; cookies.get(`${cookieName}.${index}`); index++) {
      cookie += cookies.get(`${cookieName}.${index}`);
    }
  }
  if (!cookie) return undefined;
  const cookieContentString = cookie.startsWith("base64-")
    ? stringFromBase64URL(cookie.slice(7))
    : cookie;
  const cookieContent = JSON.parse(cookieContentString) as unknown;

  if (
    cookieContent &&
    typeof cookieContent === "object" &&
    "access_token" in cookieContent &&
    typeof cookieContent.access_token === "string"
  ) {
    return {
      expiresAt:
        "expires_at" in cookieContent &&
        typeof cookieContent.expires_at === "number" &&
        Number.isFinite(cookieContent.expires_at)
          ? cookieContent.expires_at * 1000
          : undefined,
      token: cookieContent.access_token,
    };
  }

  return undefined;
}

const session = () => trySync(() => readSession(SUPABASE_COOKIE_NAME)).data;

function watchSession(check: () => void) {
  if (typeof cookieStore !== "undefined")
    cookieStore.addEventListener("change", check);
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", check);
  window.addEventListener("online", check);
  document.addEventListener("visibilitychange", check);
  return () => {
    if (typeof cookieStore !== "undefined")
      cookieStore.removeEventListener("change", check);
    window.removeEventListener("focus", check);
    window.removeEventListener("pageshow", check);
    window.removeEventListener("online", check);
    document.removeEventListener("visibilitychange", check);
  };
}

// A single renewal schedule for all user-authenticated rooms on one socket.
// Browsers can suspend timers and miss cookie events while a tab is asleep.
export function createRealtimeSession(refresh: () => void) {
  const listeners = new Set<() => void>();
  let unsubscribe: () => void;
  let timer: ReturnType<typeof setTimeout>;
  let retryAt = 0;

  const check = () => {
    if (!listeners.size) return;
    listeners.forEach((notify) => notify());
    clearTimeout(timer);
    if (document.hidden || !navigator.onLine) return;
    const expiresAt = session()?.expiresAt;
    if (expiresAt === undefined) return;

    // Expiry only schedules a request. The existing Next.js proxy checks the
    // session server-side and rotates the cookie when expiry is near.
    const now = Date.now();
    const untilRenewal = expiresAt - 15_000 - now;
    if (untilRenewal > 0) {
      timer = setTimeout(check, Math.min(untilRenewal, 2_147_483_647));
      return;
    }

    // Re-read the cookie even without CookieStore. A slow or failed request
    // must not cause another refresh on every wake or room event.
    timer = setTimeout(check, 1_000);
    if (now < retryAt) return;
    retryAt = now + 30_000;
    refresh();
  };

  return {
    check,
    subscribe: (notify: () => void) => {
      listeners.add(notify);
      if (listeners.size === 1) {
        unsubscribe = watchSession(check);
        timer = setTimeout(check, 0);
      }
      return () => {
        listeners.delete(notify);
        if (!listeners.size) {
          unsubscribe();
          clearTimeout(timer);
        }
      };
    },
  };
}

export function useSessionToken(
  realtime?: ReturnType<typeof createRealtimeSession>,
) {
  return useSyncExternalStore(
    realtime?.subscribe ?? watchSession,
    () => session()?.token,
    () => null,
  );
}
