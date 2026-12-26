import {
  canonicalOllamaName,
  ollamaAliases,
} from "@schornio/aibox-database/aiModel/canonicalOllamaName";
import type { LocalModel } from "@schornio/aibox-database/aiModel/_types";
import type { LocalModelProvider } from "./provider.ts";
import { embeddingVectorSizeSchema } from "@schornio/aibox-database/aiModel/_schema";
import { getOllamaVersionWarning } from "@schornio/aibox-package-utils/ollamaVersion";
import { z } from "zod";

const tags = z.object({
  models: z.array(
    z.object({
      digest: z.string().min(1),
      name: z.string().min(1).max(256),
    }),
  ),
});
const show = z.object({
  capabilities: z.array(z.string()).optional(),
  model_info: z.record(z.string(), z.unknown()).default({}),
  parameters: z.string().optional(),
  remote_host: z.string().optional(),
  remote_model: z.string().optional(),
});

export function ollamaProvider(
  env: NodeJS.ProcessEnv,
  signal: AbortSignal,
): LocalModelProvider {
  const base = env.OLLAMA_URL?.replace(/\/+$/, "");
  const enabled = !!base && env.OLLAMA_ENABLED !== "false";
  async function request(
    path: string,
    model?: string,
    method = model ? "POST" : "GET",
  ) {
    if (!enabled) throw new Error("LOCAL_MODEL_DISABLED");
    const result = await fetch(base + "/api/" + path, {
      method,
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      ...(model && {
        body: JSON.stringify({ model }),
        headers: { "Content-Type": "application/json" },
      }),
    });
    if (!result.ok) throw new Error("LOCAL_MODEL_REQUEST_FAILED");
    return result;
  }

  return {
    aliases: ollamaAliases,
    canonicalName: canonicalOllamaName,
    async describe({ name }, identifier) {
      const response = await request("show", name);
      const {
        capabilities,
        model_info: info,
        parameters,
        remote_host,
        remote_model,
      } = show.parse(await response.json());
      const arch = info["general.architecture"];
      const limit = z
        .number()
        .int()
        .positive()
        .safeParse(info[String(arch) + ".context_length"]);
      const context = Number(parameters?.match(/^num_ctx\s+(\d+)/m)?.[1]);
      const contextSize =
        context > 0 && Number.isSafeInteger(context)
          ? Math.min(context, limit.data ?? context)
          : limit.data;
      // Cloud aliases must not route local conversations to another provider.
      const supported =
        !!contextSize &&
        !remote_host &&
        !remote_model &&
        !name.startsWith("external:");
      const base = { contextSize, ollamaIdentifier: identifier };
      if (
        capabilities?.includes("embedding") &&
        !capabilities.includes("completion")
      ) {
        const size = embeddingVectorSizeSchema.safeParse(
          info[String(arch) + ".embedding_length"],
        );
        return {
          config: {
            ...base,
            availability:
              supported && size.success ? "available" : "unsupported",
            embeddingVectorSize: size.data,
          },
          type: "ollama_embedding_v1",
        };
      }
      return {
        config: {
          ...base,
          availability:
            supported && capabilities?.includes("completion")
              ? "available"
              : "unsupported",
          featureThinking: capabilities?.includes("thinking") ?? false,
          featureTools: capabilities?.includes("tools") ?? false,
          featureVision: capabilities?.includes("vision") ?? false,
        },
        type: "ollama_llm_v1",
      };
    },
    enabled,
    async list() {
      const response = await request("tags");
      return tags
        .parse(await response.json())
        .models.map(({ name, digest }) => ({
          digest: digest.replace(/^sha256:/, ""),
          name,
        }));
    },
    matches: (model): model is LocalModel =>
      model.type === "ollama_llm_v1" || model.type === "ollama_embedding_v1",
    async remove({ name }) {
      await request("delete", name, "DELETE");
    },
    unavailable(identifier, previous) {
      const config = {
        availability: "unsupported" as const,
        ollamaIdentifier: identifier,
      };
      return previous?.type === "ollama_embedding_v1"
        ? { config: { ...previous.config, ...config }, type: previous.type }
        : {
            config: {
              featureThinking: false,
              featureTools: false,
              featureVision: false,
              ...previous?.config,
              ...config,
            },
            type: "ollama_llm_v1",
          };
    },
    async versionWarning() {
      if (env.OLLAMA_EXTERNAL === "false") return;
      const version = await request("version")
        .then(
          async (res) =>
            z.object({ version: z.string() }).parse(await res.json()).version,
        )
        .catch(() => undefined);
      return getOllamaVersionWarning(
        version,
        env.OLLAMA_BUNDLED_VERSION || undefined,
      );
    },
  };
}
