// One schedule for a mounted frame. Updating the deadline must not restart
// the React effect that owns the message ports and the realtime listeners.
export function watchSdkSession(
  expires: number,
  renew: () => Promise<number | undefined>,
) {
  let stopped = false;
  let retry = 0;
  let timer: ReturnType<typeof setTimeout>;
  let inFlight: Promise<boolean> | undefined;
  let due = deadline(expires);

  function deadline(end: number) {
    // Let the cookie-backed server client rotate a near-expiry access token.
    return end - Math.min(60_000, Math.max(0, end - Date.now()) / 4);
  }
  function schedule() {
    clearTimeout(timer);
    if (!stopped && navigator.onLine) {
      timer = setTimeout(check, Math.max(0, Math.ceil(due - Date.now())));
    }
  }
  function recover() {
    if (stopped || retry) return;
    retry = 2_000;
    due = Date.now() + retry;
    schedule();
  }
  async function attempt() {
    try {
      const next = await renew();
      if (stopped) return false;
      if (next === undefined) {
        stop();
        return false;
      }
      expires = next;
      retry = 0;
      due = deadline(expires);
      return true;
    } catch {
      // Only the read-only renewal can be replayed. Keep listeners during
      // transport failures, and catch up once the server authorizes them.
      retry = Math.min(30_000, retry * 2 || 2_000);
      due = Date.now() + retry;
      return expires > Date.now();
    } finally {
      inFlight = undefined;
      schedule();
    }
  }
  function ready() {
    if (stopped || !navigator.onLine) return false;
    if (inFlight) return inFlight;
    if (Date.now() < due) return expires > Date.now();
    clearTimeout(timer);
    return (inFlight = attempt());
  }
  function check() {
    if (Date.now() < due) return schedule();
    void ready();
  }
  function online() {
    due = Date.now();
    check();
  }
  function stop() {
    stopped = true;
    clearTimeout(timer);
    window.removeEventListener("online", online);
    window.removeEventListener("pageshow", check);
    window.removeEventListener("focus", check);
    document.removeEventListener("visibilitychange", check);
  }
  window.addEventListener("online", online);
  window.addEventListener("pageshow", check);
  window.addEventListener("focus", check);
  document.addEventListener("visibilitychange", check);
  schedule();
  return { ready, recover, stop };
}
