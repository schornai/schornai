import type { ExternalModelProvider } from "@schornio/aibox-package-database/aiModel/_schema";

export function externalProviderOptions(
  config: { baseUrl: string; provider: ExternalModelProvider },
  apiKey: string,
) {
  // Never use this server's environment credentials for a user-configured provider.
  if (!apiKey && config.provider !== "openai-compatible")
    throw new Error("MODEL_API_KEY_REQUIRED");
  return {
    apiKey,
    baseURL: config.baseUrl,
    fetch: ((input, init) => {
      const headers = new Headers(init?.headers);
      if (!apiKey) headers.delete("Authorization");
      return fetch(input, { ...init, headers, redirect: "error" });
    }) as typeof fetch,
  };
}
