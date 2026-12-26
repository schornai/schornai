import { createHash } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import { registerArtifactModel } from "../packages/database/src/xrag/registerArtifactModel.ts";
import type { XRAG } from "../packages/database/src/xrag/_schema.ts";

const whisper: XRAG = {
  xrag_version: 1,
  xrag_type: "mlxWhisperModel",
  meta: { identifier: "whisper-example", name: "Whisper" },
};
const llm: XRAG = {
  xrag_version: 1,
  xrag_type: "ollamaModel",
  modelName: "example",
  modelTag: "v1",
  meta: {
    identifier: "llm-example",
    name: "Example",
    type: "ollama_llm_v1",
    contextSize: 8192,
    featureThinking: true,
    featureTools: false,
    featureVision: true,
  },
};
const embedding: XRAG = {
  ...llm,
  meta: {
    identifier: "embedding-example",
    name: "Embedding",
    type: "ollama_embedding_v1",
    contextSize: 4096,
    embeddingVectorSize: 768,
  },
};
const manifest = Buffer.from(
  JSON.stringify({
    config: { digest: "sha256:" + "a".repeat(64), size: 12 },
    layers: [],
  }),
);
const digest = createHash("sha256").update(manifest).digest("hex");
const metadata = new Map([["manifest.json", manifest]]);
let query: any;
let bucket: any;
let supabase: any;
beforeEach(() => {
  query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { id: "local" }, error: null }),
    insert: vi.fn().mockResolvedValue({ error: null }),
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    upsert: vi.fn().mockResolvedValue({ error: null }),
  };
  bucket = { upload: vi.fn().mockResolvedValue({ error: null }) };
  supabase = {
    from: vi.fn().mockReturnValue(query),
    storage: { from: vi.fn().mockReturnValue(bucket) },
  };
});

it("ignores non-model artifacts without database or storage writes", async () => {
  await expect(
    registerArtifactModel({ xrag_version: 1, xrag_type: "setup" }, new Map(), {
      supabase,
    }),
  ).resolves.toBeUndefined();
  expect(supabase.from).not.toHaveBeenCalled();
  expect(supabase.storage.from).not.toHaveBeenCalled();
});

it("assigns stable Whisper paths and preserves existing installation paths on republishing", async () => {
  const hash = createHash("sha256")
    .update(whisper.meta.identifier)
    .digest("hex");
  await expect(
    registerArtifactModel(whisper, new Map(), { supabase }),
  ).resolves.toBe(hash);
  expect(query.upsert).toHaveBeenLastCalledWith(
    {
      identifier: whisper.meta.identifier,
      name: "Whisper",
      type: "mlx_whisper_v1",
      config: { fileSystemIdentifier: hash },
    },
    { onConflict: "identifier" },
  );
  query.maybeSingle.mockResolvedValue({
    data: {
      type: "mlx_whisper_v1",
      config: { fileSystemIdentifier: "legacy-path" },
    },
    error: null,
  });
  await expect(
    registerArtifactModel(whisper, new Map(), { supabase }),
  ).resolves.toBe("legacy-path");
  expect(query.upsert.mock.calls.at(-1)[0].config).toEqual({
    fileSystemIdentifier: "legacy-path",
  });
});

it.each([
  {
    xrag: llm,
    config: {
      contextSize: 8192,
      ollamaIdentifier: "local_registry.schorn.ai/library/example:v1",
      featureThinking: true,
      featureTools: false,
      featureVision: true,
    },
  },
  {
    xrag: embedding,
    config: {
      contextSize: 4096,
      ollamaIdentifier: "local_registry.schorn.ai/library/example:v1",
      embeddingVectorSize: 768,
    },
  },
])(
  "registers Ollama capabilities according to the model type",
  async ({ xrag, config }) => {
    await expect(
      registerArtifactModel(xrag, metadata, { supabase }),
    ).resolves.toBeUndefined();
    expect(query.insert).toHaveBeenCalledWith({
      identifier: xrag.meta.identifier,
      name: xrag.meta.name,
      type: xrag.meta.type,
      config: {
        ...config,
        digest,
        publishedDigest: digest,
        availability: "missing",
      },
    });
  },
);

const native: XRAG = {
  ...llm,
  modelTag: "latest",
  ollamaIdentifier: "example:latest",
  meta: { ...llm.meta, identifier: "example:latest" },
};

it("registers new archives under the native tag and keeps their catalog id across a reinstall", async () => {
  await registerArtifactModel(native, metadata, { supabase });
  const [values] = query.insert.mock.calls[0];
  expect(values.identifier).toBe("example:latest");
  expect(values.config.ollamaIdentifier).toBe("example:latest");
  expect(values.config).not.toHaveProperty("publishedIdentifier");
  const existing = {
    ...values,
    id: "original",
    config: { ...values.config, digest: "old", availability: "available" },
  };
  query.maybeSingle.mockResolvedValue({ data: existing });
  await expect(
    registerArtifactModel(native, metadata, { supabase }),
  ).rejects.toThrow("XRAG_MODEL_DIGEST_CONFLICT");
  expect(query.update).not.toHaveBeenCalled();
  existing.config.availability = "missing";
  await registerArtifactModel(native, metadata, { supabase });
  expect(query.insert).toHaveBeenCalledTimes(1);
  expect(query.update).toHaveBeenCalledWith(values);
  expect(query.eq).toHaveBeenCalledWith("id", "original");
});

it("uses the discovery key for a new custom publication and preserves the archive identifier", async () => {
  await registerArtifactModel(
    { ...native, meta: { ...native.meta, identifier: "custom" } },
    metadata,
    { supabase },
  );
  expect(query.insert.mock.calls[0][0]).toMatchObject({
    identifier: "example:latest",
    config: {
      ollamaIdentifier: "example:latest",
      publishedIdentifier: "custom",
    },
  });
});

it("publishes the matching discovered revision without replacing legacy identities or creating a second registration", async () => {
  const config = {
    ollamaIdentifier: "example",
    discovered: true,
    digest,
    availability: "available",
  };
  query.maybeSingle
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({
      data: {
        id: "local",
        type: llm.meta.type,
        identifier: "custom-legacy-id",
        config,
      },
    });
  await registerArtifactModel(native, metadata, { supabase });
  expect(query.in).toHaveBeenCalledWith("config->>ollamaIdentifier", [
    "example:latest",
    "example",
  ]);
  expect(query.update).toHaveBeenCalledWith(
    expect.objectContaining({
      identifier: "custom-legacy-id",
      config: expect.objectContaining({
        ollamaIdentifier: "example",
        availability: "available",
        digest,
        publishedDigest: digest,
        publishedIdentifier: native.meta.identifier,
      }),
    }),
  );
  expect(query.update.mock.calls[0][0].config).not.toHaveProperty("discovered");
  expect(query.eq).toHaveBeenCalledWith("id", "local");
  expect(query.eq).toHaveBeenCalledWith("config", JSON.stringify(config));
  expect(query.insert).not.toHaveBeenCalled();
});

it.each([
  {
    existing: { id: "other", type: llm.meta.type },
    match: { data: null },
    error: "XRAG_MODEL_IDENTIFIER_CONFLICT",
  },
  {
    existing: null,
    match: {
      data: {
        id: "local",
        type: embedding.meta.type,
        config: { ollamaIdentifier: "example:latest" },
      },
    },
    error: "XRAG_MODEL_TYPE_CONFLICT",
  },
  {
    existing: null,
    match: {
      data: {
        id: "local",
        type: llm.meta.type,
        config: {
          ollamaIdentifier: "example:latest",
          discovered: true,
          digest: "other",
        },
      },
    },
    error: "XRAG_MODEL_DIGEST_CONFLICT",
  },
  {
    existing: null,
    match: { error: { message: "private details" } },
    error: "MODEL_READ_FAILED",
  },
])(
  "rejects a conflicting or ambiguous publication before any write ($error)",
  async ({ existing, match, error }) => {
    query.maybeSingle
      .mockResolvedValueOnce({ data: existing })
      .mockResolvedValueOnce(match);
    await expect(
      registerArtifactModel(native, metadata, { supabase }),
    ).rejects.toThrow(error);
    expect(query.insert).not.toHaveBeenCalled();
    expect(query.update).not.toHaveBeenCalled();
    expect(query.upsert).not.toHaveBeenCalled();
  },
);

it("does not install an archive with a missing or malformed Ollama manifest", async () => {
  await expect(
    registerArtifactModel(native, new Map(), { supabase }),
  ).rejects.toThrow("XRAG_MISSING_PAYLOAD");
  await expect(
    registerArtifactModel(
      native,
      new Map([["manifest.json", Buffer.from("{}")]]),
      { supabase },
    ),
  ).rejects.toThrow();
  expect(query.insert).not.toHaveBeenCalled();
});

it.each(["png", "jpg", "gif", "webp"])(
  "stores optional %s images with content-derived paths and the correct media type",
  async (extension) => {
    const bytes = Buffer.from("image contents");
    const path = `xrag/${createHash("sha256").update(bytes).digest("hex")}.${extension}`;
    await registerArtifactModel(
      whisper,
      new Map([
        [`image.${extension}`, bytes],
        ["description.md", Buffer.from("Model description")],
      ]),
      { supabase },
    );
    expect(supabase.storage.from).toHaveBeenCalledWith("model_images");
    expect(bucket.upload).toHaveBeenCalledWith(path, bytes, {
      upsert: true,
      contentType: extension === "jpg" ? "image/jpeg" : `image/${extension}`,
    });
    expect(query.upsert.mock.calls[0][0]).toMatchObject({
      description: "Model description",
      image: { path, storage: "model_images", type: "supabase-storage-path" },
    });
  },
);

it.each([
  {
    result: { data: null, error: { message: "secret database details" } },
    expected: "MODEL_READ_FAILED",
  },
  {
    result: { data: { type: "ollama_llm_v1", config: {} }, error: null },
    expected: "MODEL_TYPE_CONFLICT",
  },
])(
  "rejects unreadable or incompatible model records before updating them",
  async ({ result, expected }) => {
    query.maybeSingle.mockResolvedValue(result);
    await expect(
      registerArtifactModel(whisper, new Map(), { supabase }),
    ).rejects.toThrow(expected);
    expect(query.upsert).not.toHaveBeenCalled();
    expect(bucket.upload).not.toHaveBeenCalled();
  },
);

it("does not publish model metadata when its image upload fails", async () => {
  bucket.upload.mockResolvedValue({ error: { message: "storage details" } });
  await expect(
    registerArtifactModel(
      whisper,
      new Map([["image.png", Buffer.from("image")]]),
      { supabase },
    ),
  ).rejects.toThrow("MODEL_IMAGE_FAILED");
  expect(query.upsert).not.toHaveBeenCalled();
});

it("reports a failed model registration without forwarding database details", async () => {
  query.upsert.mockResolvedValue({ error: { message: "database details" } });
  await expect(
    registerArtifactModel(whisper, new Map(), { supabase }),
  ).rejects.toThrow("MODEL_REGISTRATION_FAILED");
});
