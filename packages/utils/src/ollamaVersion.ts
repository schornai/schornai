/** Shared by the downloader and the runtime that reports the bundled release. */
export const OLLAMA_BUNDLED_VERSION = "0.40.25";

export type OllamaVersionWarning =
  | { kind: "older"; current: string; bundled: string }
  | { kind: "unknown"; bundled: string };

/** Safe to include in CLI status and the Mac launcher. */
export type OllamaWarnings = {
  ollamaVersionWarning?: OllamaVersionWarning;
  ollamaStorageWarning?: "migration" | "unverified";
};

// Ollama builds may prefix a version with "v" or add a prerelease/build suffix.
// The bundled version is always a stable, numeric release.
export function getOllamaVersionWarning(
  current: string | undefined,
  bundled = OLLAMA_BUNDLED_VERSION,
): OllamaVersionWarning | undefined {
  const parsed = current
    ?.trim()
    .match(/^v?(\d{1,9})\.(\d{1,9})\.(\d{1,9})(-[\w.-]+)?(?:\+[\w.-]+)?$/);
  if (!parsed || !current || !/^\d+\.\d+\.\d+$/.test(bundled))
    return { bundled, kind: "unknown" };
  const baseline = bundled.split(".").map(Number);
  const difference = baseline
    .map((part, index) => Number(parsed[index + 1]) - part)
    .find((value) => value !== 0);
  if (difference === undefined ? parsed[4] : difference < 0)
    return { bundled, current: current.trim(), kind: "older" };
  return undefined;
}
