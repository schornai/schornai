import { afterEach, expect, it, vi } from "vitest";
import { listExternalModels } from "../packages/realtime/src/models/listExternalModels";
import { createExternalLanguageModel } from "../packages/realtime/src/models/createExternalLanguageModel";
import { externalModelProviders } from "../packages/database/src/aiModel/_schema";
const input = {
  provider: "openai-compatible" as const,
  baseUrl: "https://provider.example/v1",
  apiKey: "private",
};
afterEach(() => vi.unstubAllGlobals());
it("bounds, deduplicates and validates remote model names without requiring a key for compatible providers", async () => {
  const fetcher = vi.fn().mockResolvedValue(
    Response.json({
      data: [
        null,
        { id: "" },
        { id: "   " },
        { id: "invalid\nidentifier" },
        { id: 123 },
        { id: "x".repeat(501) },
        { id: "z", displayName: "Zed" },
        { id: "a", display_name: 123 },
        { id: "z", display_name: "Latest" },
        ...Array.from({ length: 2100 }, (_, index) => ({
          id: `model-${String(index).padStart(4, "0")}`,
          display_name: "n".repeat(600),
        })),
      ],
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const result = await listExternalModels({ ...input, apiKey: "" });
  expect(result.models).toHaveLength(2000);
  expect(result.models[0]).toEqual({ id: "a", name: "a" });
  expect(result.models.at(-1)).toEqual({ id: "z", name: "Latest" });
  expect(result.models[1]!.name).toHaveLength(500);
  expect(fetcher.mock.calls[0][1].headers).toEqual({});
  expect(fetcher).toHaveBeenCalledOnce();
});

it.each([
  ["antropic", {}],
  ["antropic", { data: null }],
  ["antropic", { data: [], has_more: true, last_id: 12 }],
  ["antropic", { data: [], has_more: true }],
  ["antropic", { data: [], has_more: "false", last_id: "private" }],
  ["google", { models: {}, nextPageToken: "private" }],
  ["google", { models: [], nextPageToken: { token: "private" } }],
  ["openai-compatible", { data: "private" }],
] as const)(
  "sanitizes malformed %s catalogs or cursors before sending another request",
  async (provider, body) => {
    const fetcher = vi.fn().mockResolvedValue(Response.json(body));
    vi.stubGlobal("fetch", fetcher);
    await expect(listExternalModels({ ...input, provider })).rejects.toThrow(
      /^MODEL_DISCOVERY_FAILED$/,
    );
    expect(fetcher).toHaveBeenCalledOnce();
  },
);

it("ignores unrelated provider metadata on compatible catalogs", async () => {
  const fetcher = vi.fn().mockResolvedValue(
    Response.json({
      data: [{ id: "chat", max_input_tokens: 123, max_context_length: 456 }],
      has_more: "unknown",
      last_id: 12,
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  expect((await listExternalModels(input)).models).toEqual([
    { id: "chat", name: "chat" },
  ]);
  expect(fetcher).toHaveBeenCalledOnce();
});

it("stops repeated page cursors and drops Google rows without a usable generation ID", async () => {
  const fetcher = vi.fn().mockImplementation(async () =>
    Response.json({
      models: [
        { name: "models/no-generation" },
        { supportedGenerationMethods: ["generateContent"] },
        { name: 123, supportedGenerationMethods: ["generateContent"] },
        { name: "models/", supportedGenerationMethods: ["generateContent"] },
        {
          name: "models/invalid",
          supportedGenerationMethods: "generateContent",
        },
        {
          name: "models/chat",
          displayName: "Chat",
          supportedGenerationMethods: ["generateContent"],
        },
      ],
      nextPageToken: "same",
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  expect(
    (await listExternalModels({ ...input, provider: "google" })).models,
  ).toEqual([{ id: "chat", name: "Chat" }]);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("keeps Google transcription models without generation capabilities", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        models: [
          { name: "models/audio", displayName: 42, inputTokenLimit: "bad" },
        ],
      }),
    ),
  );
  const result = await listExternalModels({
    ...input,
    provider: "google",
    modelType: "external_transcription_v1",
  });
  expect(result.models).toEqual([{ id: "audio", name: "audio" }]);
});

it.each([undefined, "invalid-region"])(
  "rejects invalid Bedrock region %s before network access",
  async (region) => {
    await expect(
      listExternalModels({ ...input, provider: "antropic-aws", region }),
    ).rejects.toThrow(/^MODEL_DISCOVERY_FAILED$/);
    expect(fetch).not.toHaveBeenCalled();
  },
);

it("filters unusable Bedrock profiles, follows cursors and preserves model display names", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        modelSummaries: [
          {
            modelId: "valid",
            modelName: "Named model",
            inferenceTypesSupported: ["ON_DEMAND"],
          },
          { modelId: 1 },
          { modelId: "no-inference" },
          { modelId: "provisioned", inferenceTypesSupported: ["PROVISIONED"] },
        ],
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        inferenceProfileSummaries: [
          { status: "INACTIVE", inferenceProfileId: "inactive" },
          { status: "ACTIVE" },
          { status: "ACTIVE", inferenceProfileId: "no-models" },
          {
            status: "ACTIVE",
            inferenceProfileId: "wrong-model",
            models: [{}, { modelArn: "other" }],
          },
        ],
        nextToken: "next/profile",
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        inferenceProfileSummaries: [
          {
            status: "ACTIVE",
            inferenceProfileId: "profile",
            inferenceProfileName: "Named profile",
            models: [{ modelArn: "anthropic.chat" }],
          },
        ],
        nextToken: "next/profile",
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  expect(
    (
      await listExternalModels({
        ...input,
        provider: "antropic-aws",
        region: "eu-west-1",
      })
    ).models,
  ).toEqual([
    { id: "profile", name: "Named profile" },
    { id: "valid", name: "Named model" },
  ]);
  expect(fetcher.mock.calls[2][0]).toContain("nextToken=next%2Fprofile");
  expect(fetcher).toHaveBeenCalledTimes(3);
});

it("keeps valid Bedrock entries and falls back to IDs for malformed display names", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        modelSummaries: [
          null,
          { modelId: "x".repeat(501), inferenceTypesSupported: ["ON_DEMAND"] },
          { modelId: "invalid", inferenceTypesSupported: "ON_DEMAND" },
          {
            modelId: "model",
            modelName: 123,
            inferenceTypesSupported: ["ON_DEMAND"],
          },
        ],
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        inferenceProfileSummaries: [
          null,
          {
            status: "ACTIVE",
            inferenceProfileId: "invalid\nprofile",
            models: [{ modelArn: "anthropic.chat" }],
          },
          {
            status: "ACTIVE",
            inferenceProfileId: "wrong-arn",
            models: [{ modelArn: 123 }],
          },
          { status: "ACTIVE", inferenceProfileId: "wrong-models", models: {} },
          {
            status: "ACTIVE",
            inferenceProfileId: "profile",
            inferenceProfileName: {},
            models: [{ modelArn: "anthropic.chat" }],
          },
        ],
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  const result = await listExternalModels({
    ...input,
    provider: "antropic-aws",
    region: "eu-west-1",
  });
  expect(result.models).toEqual([
    { id: "model", name: "model" },
    { id: "profile", name: "profile" },
  ]);
});

it("rejects malformed Bedrock cursors before making a subsequent request", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ modelSummaries: [] }))
    .mockResolvedValueOnce(
      Response.json({
        inferenceProfileSummaries: [],
        nextToken: { token: "private" },
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  await expect(
    listExternalModels({
      ...input,
      provider: "antropic-aws",
      region: "eu-west-1",
    }),
  ).rejects.toThrow(/^MODEL_DISCOVERY_FAILED$/);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it.each(["http-error", "malformed-foundations", "malformed-profiles"])(
  "sanitizes Bedrock failure %s",
  async (failure) => {
    const fetcher = vi.fn();
    if (failure === "http-error")
      fetcher.mockResolvedValue(new Response("private", { status: 403 }));
    else if (failure === "malformed-foundations")
      fetcher.mockResolvedValue(Response.json({ modelSummaries: {} }));
    else
      fetcher
        .mockResolvedValueOnce(Response.json({ modelSummaries: [] }))
        .mockResolvedValue(Response.json({ inferenceProfileSummaries: null }));
    vi.stubGlobal("fetch", fetcher);
    await expect(
      listExternalModels({
        ...input,
        provider: "antropic-aws",
        region: "eu-west-1",
      }),
    ).rejects.toThrow(/^MODEL_DISCOVERY_FAILED$/);
  },
);
it("lists compatible endpoints with bearer authentication and blocks redirects", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(Response.json({ data: [{ id: "chat" }] }));
  vi.stubGlobal("fetch", fetcher);
  expect(await listExternalModels(input)).toEqual({
    models: [{ id: "chat", name: "chat" }],
    manual: false,
  });
  expect(fetcher.mock.calls[0][0].href).toBe(
    "https://provider.example/v1/models",
  );
  expect(fetcher.mock.calls[0][1]).toMatchObject({
    headers: { Authorization: "Bearer private" },
    redirect: "error",
  });
});
it("uses Anthropic authentication and pagination", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        data: [{ id: "a", display_name: "Alpha" }],
        has_more: true,
        last_id: "a",
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ data: [{ id: "b" }], has_more: false }),
    );
  vi.stubGlobal("fetch", fetcher);
  const result = await listExternalModels({ ...input, provider: "antropic" });
  expect(result.models).toHaveLength(2);
  expect(fetcher.mock.calls[0][1].headers).toEqual({
    "x-api-key": "private",
    "anthropic-version": "2023-06-01",
  });
  expect(fetcher.mock.calls[1][0].searchParams.get("after_id")).toBe("a");
});
it("filters Google models to generation and follows page tokens", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        models: [
          {
            name: "models/gemini",
            supportedGenerationMethods: ["generateContent"],
          },
          {
            name: "models/embed",
            supportedGenerationMethods: ["embedContent"],
          },
        ],
        nextPageToken: "next",
      }),
    )
    .mockResolvedValueOnce(Response.json({ models: [] }));
  vi.stubGlobal("fetch", fetcher);
  expect(
    (await listExternalModels({ ...input, provider: "google" })).models,
  ).toEqual([{ id: "gemini", name: "gemini" }]);
  expect(fetcher.mock.calls[1][0].searchParams.get("pageToken")).toBe("next");
  expect(fetcher.mock.calls[0][1].headers).toEqual({
    "x-goog-api-key": "private",
  });
});
it("lists Bedrock Anthropic models and inference profiles with explicit region and key", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        modelSummaries: [
          { modelId: "anthropic.chat", inferenceTypesSupported: ["ON_DEMAND"] },
        ],
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        inferenceProfileSummaries: [
          {
            inferenceProfileId: "eu.anthropic.chat",
            status: "ACTIVE",
            models: [
              {
                modelArn:
                  "arn:aws:bedrock:eu-central-1::foundation-model/anthropic.chat",
              },
            ],
          },
        ],
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  expect(
    (
      await listExternalModels({
        ...input,
        provider: "antropic-aws",
        region: "eu-central-1",
      })
    ).models.map((m) => m.id),
  ).toEqual(["anthropic.chat", "eu.anthropic.chat"]);
  expect(fetcher.mock.calls[0][0]).toContain(
    "https://bedrock.eu-central-1.amazonaws.com/foundation-models",
  );
  expect(fetcher.mock.calls[0][1].headers.Authorization).toBe("Bearer private");
});
it("keeps Azure deployment names manual rather than listing unrelated catalog IDs", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect(
    await listExternalModels({ ...input, provider: "openai-azure" }),
  ).toEqual({ models: [], manual: true });
  expect(fetcher).not.toHaveBeenCalled();
});
it("does not leak transport error credentials", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private")));
  await expect(listExternalModels(input)).rejects.toThrow(
    /^MODEL_DISCOVERY_FAILED$/,
  );
});
it.each([200, 403])(
  "does not leak non-JSON responses with status %i",
  async (status) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("private", { status })),
    );
    await expect(listExternalModels(input)).rejects.toThrow(
      /^MODEL_DISCOVERY_FAILED$/,
    );
  },
);
it.each(externalModelProviders)(
  "constructs a native adapter for %s",
  (provider) => {
    const model = createExternalLanguageModel(
      {
        provider,
        baseUrl: input.baseUrl,
        modelId: "chat",
        region: "eu-central-1",
      },
      "private",
    );
    expect(model.modelId).toBe("chat");
    expect(model.specificationVersion).toBe("v4");
    if (provider === "openai" || provider === "openai-azure")
      expect(model.provider).toContain("responses");
  },
);
it.each(externalModelProviders.filter((p) => p !== "openai-compatible"))(
  "never falls back to server environment credentials for %s",
  (provider) => {
    expect(() =>
      createExternalLanguageModel(
        {
          provider,
          baseUrl: input.baseUrl,
          modelId: "chat",
          region: "eu-central-1",
        },
        "",
      ),
    ).toThrow("MODEL_API_KEY_REQUIRED");
  },
);

it.each([
  [
    "google",
    {
      models: [
        {
          name: "models/chat",
          supportedGenerationMethods: ["generateContent"],
          inputTokenLimit: 32768,
        },
      ],
    },
  ],
  ["antropic", { data: [{ id: "chat", max_input_tokens: 32768 }] }],
  ["mistral", { data: [{ id: "chat", max_context_length: 32768 }] }],
] as const)(
  "discovers the documented context limit for %s",
  async (provider, body) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body)));
    expect(
      (await listExternalModels({ ...input, provider })).models[0],
    ).toMatchObject({ id: "chat", contextSize: 32768 });
  },
);
it.each([null, 0, -1, 1.5, "32000", 2147483648])(
  "ignores invalid provider context size %s",
  async (max_input_tokens) => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ data: [{ id: "chat", max_input_tokens }] }),
        ),
    );
    expect(
      (await listExternalModels({ ...input, provider: "antropic" })).models[0],
    ).not.toHaveProperty("contextSize");
  },
);
