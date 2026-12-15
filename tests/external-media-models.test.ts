import { createSupabaseClient } from "../packages/database/src/_util/createSupabaseClient";
import { afterEach, expect, it, vi } from "vitest";
import { database } from "./helpers/supabase";
import { createIndex } from "../packages/database/src/storage/createIndex";
import { StorageSession } from "../packages/database/src/storage/_utils/StorageSession";
import { searchDocuments } from "../packages/database/src/documentRepositories/searchDocuments";
import type { DocumentRepository } from "../packages/database/src/documentRepositories/_types";
import type { SupabaseClient } from "../packages/database/src/_shared/_types";
import { aiboxModelEmbedding } from "../packages/realtime/src/_lib/aiboxModelEmbedding";
import { transcribeExternalAudio } from "../packages/realtime/src/models/transcribeExternalAudio";
import { externalModelInputSchema } from "../packages/database/src/aiModel/externalModelInputSchema";
import { transcriptionToText } from "../packages/database/src/storage/transcriptionToText";
import { listExternalModels } from "../packages/realtime/src/models/listExternalModels";

const identifier = "external:test";
const audio = {
  audio: new Uint8Array([0, 1]),
  mediaType: "audio/wav",
  duration: 4,
};
const signal = new AbortController().signal;
const vector = Array(384).fill(0.25);
const input = {
  name: "External",
  apiKey: "",
  provider: "openai-compatible",
  baseUrl: "https://provider.test/v1",
  modelId: "deployment",
};

function transport(
  type: string,
  respond: (request: Request) => Promise<Response>,
  provider = "openai-compatible",
  apiKey = "",
  modelId = input.modelId,
  embeddingVectorSize = 384,
) {
  vi.stubEnv("SUPABASE_URL", "https://database.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-worker");
  vi.stubEnv("OPENAI_API_KEY", "ambient-key");
  const upstream = vi.fn(respond);
  vi.stubGlobal("fetch", async (url: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(url, init);
    if (new URL(request.url).hostname === "database.test") {
      expect(new URL(request.url).searchParams.get("identifier")).toBe(
        "eq." + identifier,
      );
      return Response.json({
        type,
        config: { ...input, provider, modelId, embeddingVectorSize },
        ai_model_credentials: { api_key: apiKey },
      });
    }
    expect(request.redirect).toBe("error");
    expect(new URL(request.url).origin).toBe("https://provider.test");
    if (provider === "google")
      expect(request.headers.get("x-goog-api-key")).toBe(apiKey);
    else if (provider === "openai-azure")
      expect(request.headers.get("api-key")).toBe(apiKey);
    else
      expect(request.headers.get("Authorization")).toBe(
        apiKey ? "Bearer " + apiKey : null,
      );
    return upstream(request);
  });
  return upstream;
}
function context() {
  return {
    supabaseServiceRole: createSupabaseClient({
      environmentKeys: { supabaseKey: "SUPABASE_SERVICE_ROLE_KEY" },
    }),
    abortSignal: signal,
  };
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uses the same external embedding model, dimensions and credential for batch and query inputs", async () => {
  const upstream = transport(
    "external_embedding_v1",
    async (request) => {
      expect(new URL(request.url).pathname).toBe("/v1/embeddings");
      const body = await request.json();
      expect(body).toMatchObject({ model: "deployment", dimensions: 384 });
      return Response.json({
        data: body.input.map(() => ({ embedding: vector })),
      });
    },
    "openai",
    "stored-key",
  );
  const model = aiboxModelEmbedding(identifier, context() as never);
  for (const values of [["first chunk", "second chunk"], ["search term"]]) {
    expect(
      (await model.doEmbed({ values, abortSignal: signal })).embeddings,
    ).toEqual(values.map(() => vector));
  }
  expect(upstream).toHaveBeenCalledTimes(2);
});
it("indexes a document and searches it with the Cloud pod's BGE M3 configuration", async () => {
  const modelId = "BAAI/bge-m3";
  const dimensions = 1024;
  const embedding = Array(dimensions).fill(0.25);
  const inputs: string[][] = [];
  transport(
    "external_embedding_v1",
    async (request) => {
      expect(new URL(request.url).pathname).toBe("/v1/embeddings");
      const body = await request.json();
      expect(body).toMatchObject({ model: modelId, dimensions });
      inputs.push(body.input);
      return Response.json({
        data: body.input.map((_: string, index: number) => ({
          index,
          embedding,
        })),
        usage: { prompt_tokens: 4, total_tokens: 4 },
      });
    },
    "openai-compatible",
    "test-pod-key",
    modelId,
    dimensions,
  );

  const repository: DocumentRepository = {
    id: "repo",
    identifier: "repo",
    workspaceId: "workspace",
    name: "Documents",
    description: "",
    type: "database-v2",
    index: {
      embedding: {
        active: true,
        modelIdentifier: identifier,
        modelVectorSize: dimensions,
      },
    },
  };
  const { supabase } = database();
  const options = {
    supabase: supabase as unknown as SupabaseClient,
    embeddingModel: (id: string) => aiboxModelEmbedding(id, context() as never),
  };
  const storage = new StorageSession({
    storage: {
      type: "documentRepository",
      documentRepositoryId: repository.id,
      workspaceId: repository.workspaceId,
    },
    supabaseStorage: context().supabaseServiceRole.storage,
  });
  const timestamp = new Date(0).toISOString();
  await createIndex(
    {
      name: "guide.txt",
      path: "guide.txt",
      type: "text/plain",
      file: true,
      createdAtISO: timestamp,
      updatedAtISO: timestamp,
      size: 15,
    },
    "Index this text",
    repository,
    storage,
    options,
  );
  await searchDocuments(repository, { semantic: "Find this text" }, options);

  expect(inputs).toEqual([["Index this text"], ["Find this text"]]);
  expect(supabase.rpc).toHaveBeenCalledWith(
    "replace_file_index",
    expect.objectContaining({
      p_repository_id: repository.id,
      p_embedding_dimension: dimensions,
      p_chunks: [expect.objectContaining({ embedding })],
    }),
  );
  expect(supabase.rpc).toHaveBeenCalledWith(
    "match_embeddings_1024_v2",
    expect.objectContaining({
      param_database_id: repository.id,
      param_embedding: embedding,
    }),
  );
});

it.each([
  ["google", "outputDimensionality", "/v1/models/deployment:embedContent"],
  ["mistral", "output_dimension", "/v1/embeddings"],
  ["openai-azure", "dimensions", "/v1/embeddings"],
])(
  "calls the configured %s embedding endpoint with its dialect",
  async (provider, dimensionField, path) => {
    transport(
      "external_embedding_v1",
      async (request) => {
        expect(new URL(request.url).pathname).toBe(path);
        expect((await request.json())[dimensionField]).toBe(384);
        return Response.json(
          provider === "google"
            ? { embedding: { values: vector } }
            : { data: [{ embedding: vector }] },
        );
      },
      provider,
      "stored-key",
    );
    const model = aiboxModelEmbedding(identifier, context() as never);
    expect((await model.doEmbed({ values: ["query"] })).embeddings).toEqual([
      vector,
    ]);
  },
);
it.each(["google", "mistral", "openai-azure"])(
  "transcribes using the configured %s endpoint",
  async (provider) => {
    const modelId =
      provider === "openai-azure" ? "mai-transcribe-2" : "deployment";
    transport(
      "external_transcription_v1",
      async (request) => {
        if (provider === "google") {
          expect(new URL(request.url).pathname).toBe("/v1/interactions");
          return Response.json({
            steps: [{ content: [{ type: "text", text: "Hallo" }] }],
          });
        }
        expect(new URL(request.url).pathname).toBe("/v1/audio/transcriptions");
        expect((await request.formData()).get("model")).toBe(modelId);
        return Response.json({ model: modelId, text: "Hallo" });
      },
      provider,
      "stored-key",
      modelId,
    );
    const result = await transcribeExternalAudio(
      identifier,
      audio,
      "Bregenz",
      context(),
    );
    expect(transcriptionToText(result)).toBe("Hallo");
  },
);
it("uses the native width of a fixed-dimension model and checks its vectors", async () => {
  const widths: (number | undefined)[] = [];
  const upstream = transport("external_embedding_v1", async (request) => {
    const body = await request.json();
    widths.push(body.dimensions);
    if (body.dimensions)
      return Response.json(
        {
          error: {
            message: "Dimensions parameter not supported",
            type: "invalid_request_error",
            param: "dimensions",
            code: null,
          },
        },
        { status: 400 },
      );
    return Response.json({ data: [{ embedding: vector }] });
  });
  const model = aiboxModelEmbedding(identifier, context() as never);
  for (const value of ["first", "next"])
    expect((await model.doEmbed({ values: [value] })).embeddings).toEqual([
      vector,
    ]);
  expect(widths).toEqual([384, undefined, undefined]);
  upstream.mockResolvedValueOnce(Response.json({ data: [{ embedding: [1] }] }));
  await expect(model.doEmbed({ values: ["wrong width"] })).rejects.toThrow(
    "EXTERNAL_EMBEDDING_FAILED",
  );
});
it.each([
  Response.json({ data: [{ embedding: [1] }] }),
  new Response("private provider error", { status: 400 }),
])(
  "rejects malformed or failed embeddings without exposing provider details",
  async (response) => {
    transport("external_embedding_v1", async () => response);
    await expect(
      aiboxModelEmbedding(identifier, context() as never).doEmbed({
        values: ["text"],
      }),
    ).rejects.toThrow(/^EXTERNAL_EMBEDDING_FAILED$/);
  },
);
it("sends audio and recognition hints and preserves text when the provider omits timings", async () => {
  transport("external_transcription_v1", async (request) => {
    expect(new URL(request.url).pathname).toBe("/v1/audio/transcriptions");
    const form = await request.formData();
    expect(form.get("model")).toBe("deployment");
    expect(form.get("prompt")).toBe("Bregenz");
    expect(await (form.get("file") as File).bytes()).toEqual(audio.audio);
    return Response.json({ text: "Grüße aus Bregenz." });
  });
  const result = await transcribeExternalAudio(
    identifier,
    audio,
    "Bregenz",
    context(),
  );
  expect(transcriptionToText(result)).toBe("Grüße aus Bregenz.");
  expect(result.segments[0]).toMatchObject({
    timeStart: 0,
    timeEnd: 4,
    reviewed: false,
  });
  expect(result.segments[0]?.words[0]).not.toHaveProperty("probability");
});
it("preserves provider segment timings and sanitizes transcription errors", async () => {
  const upstream = transport("external_transcription_v1", async () =>
    Response.json({
      text: "Speech",
      segments: [
        {
          type: "transcript.text.segment",
          speaker: "A",
          id: "s",
          start: 1,
          end: 3,
          text: "Speech",
        },
      ],
    }),
  );
  expect(
    (await transcribeExternalAudio(identifier, audio, undefined, context()))
      .segments[0],
  ).toMatchObject({ timeStart: 1, timeEnd: 3 });
  upstream.mockResolvedValueOnce(new Response("secret", { status: 400 }));
  await expect(
    transcribeExternalAudio(identifier, audio, undefined, context()),
  ).rejects.toThrow(/^EXTERNAL_TRANSCRIPTION_FAILED$/);
});
it("rejects cross-purpose credentials before issuing a provider request", async () => {
  const upstream = transport("external_embedding_v1", async () =>
    Response.json({}),
  );
  await expect(
    transcribeExternalAudio(identifier, audio, undefined, context()),
  ).rejects.toThrow("INVALID_TRANSCRIPTION_MODEL");
  expect(upstream).not.toHaveBeenCalled();
});
it("validates provider and dimensions for both UI and MCP registration", () => {
  const embedding = {
    ...input,
    modelType: "external_embedding_v1",
    embeddingVectorSize: 768,
  };
  expect(externalModelInputSchema.safeParse(embedding).success).toBe(true);
  for (const override of [
    { provider: "antropic" },
    { embeddingVectorSize: 512 },
    { embeddingVectorSize: undefined },
    { modelType: "external_transcription_v1" },
    { contextSize: 8192 },
  ]) {
    expect(
      externalModelInputSchema.safeParse({ ...embedding, ...override }).success,
    ).toBe(false);
  }
  expect(
    externalModelInputSchema.safeParse({
      ...input,
      modelType: "external_transcription_v1",
    }).success,
  ).toBe(true);
});
it("discovers Google embedding models using the embedding capability", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        models: [
          {
            name: "models/embed",
            supportedGenerationMethods: ["embedContent"],
          },
          {
            name: "models/chat",
            supportedGenerationMethods: ["generateContent"],
          },
        ],
      }),
    ),
  );
  expect(
    (
      await listExternalModels({
        ...input,
        provider: "google",
        modelType: "external_embedding_v1",
      })
    ).models,
  ).toEqual([{ id: "embed", name: "embed" }]);
});
