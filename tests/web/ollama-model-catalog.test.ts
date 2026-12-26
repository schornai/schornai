import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  authorize: vi.fn(),
  status: vi.fn(),
  usage: vi.fn(),
  records: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("../../apps/web/app/_models/getWorkspaceClaims", () => ({
  getWorkspaceClaims: mocks.claims,
}));
vi.mock("@/lib/supabase/createSupabaseServerClient", () => ({
  createSupabaseServerClient: async () => ({
    from: (table: string) => {
      expect(table).toBe("ai_models");
      return { select: () => ({ throwOnError: mocks.records }) };
    },
  }),
}));
vi.mock("@/lib/supabase/saveCreateSupabaseServiceRoleClient", () => ({
  saveCreateSupabaseServiceRoleClient: mocks.authorize,
}));
vi.mock("@schornio/aibox-package-database/aiModel/getLocalModelStatus", () => ({
  getLocalModelStatus: mocks.status,
}));
vi.mock("@schornio/aibox-package-database/aiModel/getModelUsage", () => ({
  getModelUsage: mocks.usage,
}));
vi.mock("../../apps/web/app/(settings)/models/_components/ModelEditor", () => ({
  ModelEditor: () => null,
}));

import { getModelCatalog } from "../../apps/web/app/_models/getModelCatalog";
import modelPage from "../../apps/web/app/(settings)/models/[modelId]/page";

const page = (modelId: string) =>
  modelPage({ params: Promise.resolve({ modelId }) });
const usage = { agents: ["Sales"], indexes: ["Manuals"] };
const workspaceAdmin = {
  isAdmin: false,
  claims: [{ claim: "workspace-admin" }],
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.claims.mockResolvedValue({ isAdmin: true, claims: [] });
  mocks.authorize.mockResolvedValue("authorized-client");
  mocks.usage.mockResolvedValue(usage);
  mocks.status.mockResolvedValue({ enabled: true, offline: false });
  mocks.records.mockResolvedValue({
    data: [
      ...["available", "offline", "unsupported", "missing"].map(
        (availability) => ({
          id: availability,
          type: "ollama_llm_v1",
          name: availability,
          identifier: "xrag",
          config: {
            ollamaIdentifier: availability + ":latest",
            availability,
            digest: "expected",
            discovered: true,
          },
        }),
      ),
      {
        id: "external",
        type: "external_llm_v1",
        name: "Team",
        identifier: "external:test",
        config: {
          provider: "openai",
          baseUrl: "https://private.invalid",
          headers: { authorization: "secret" },
        },
      },
    ],
  });
});

it("loads the stored inventory without a deletion preview and omits removed models", async () => {
  const { models, ollama, readOnly } = await getModelCatalog();
  expect(readOnly).toBe(false);
  expect(ollama).toEqual({ enabled: true, offline: false });
  expect(models.map((model) => model.identifier)).toEqual([
    "available:latest",
    "offline:latest",
    "unsupported:latest",
    "external:test",
  ]);
  expect(models[0]?.ollama).toEqual({
    availability: "available",
    discovered: true,
    digest: "expected",
  });
  expect(JSON.stringify(models)).not.toContain("secret");
  expect(mocks.authorize).not.toHaveBeenCalled();
  expect(mocks.usage).not.toHaveBeenCalled();
  await expect(page("missing")).rejects.toThrow("NOT_FOUND");
});

it("limits workspace admins to public model information", async () => {
  mocks.claims.mockResolvedValue(workspaceAdmin);
  const catalog = await getModelCatalog();
  expect(catalog.readOnly).toBe(true);
  expect(catalog.ollama).toBeUndefined();
  expect(catalog.models[0]?.ollama).not.toHaveProperty("digest");
  expect(catalog.models.at(-1)).not.toHaveProperty("provider");
  expect(JSON.stringify(catalog)).not.toContain("private.invalid");
  const details = await page("available");
  expect(details.props.model.usage).toBeUndefined();
  expect(mocks.status).not.toHaveBeenCalled();
  expect(mocks.authorize).not.toHaveBeenCalled();
  expect(mocks.usage).not.toHaveBeenCalled();
});

it("rejects users before any inventory reads", async () => {
  mocks.claims.mockResolvedValue({
    isAdmin: false,
    claims: [{ claim: "editor" }],
  });
  await expect(getModelCatalog()).rejects.toThrow("NOT_FOUND");
  expect(mocks.status).not.toHaveBeenCalled();
  expect(mocks.records).not.toHaveBeenCalled();
});

it.each(["available", "unsupported"])(
  "authorizes a deletion preview for an %s local model",
  async (id) => {
    const details = await page(id);
    expect(details.props.model.usage).toEqual(usage);
    expect(mocks.usage).toHaveBeenCalledExactlyOnceWith(id, {
      supabase: "authorized-client",
    });
  },
);

it("skips privileged reads for external or unreachable models", async () => {
  await page("external");
  await page("offline");
  mocks.status.mockResolvedValueOnce({ enabled: true, offline: true });
  await page("available");
  mocks.status.mockResolvedValueOnce({ enabled: false, offline: false });
  await page("available");
  expect(mocks.authorize).not.toHaveBeenCalled();
  expect(mocks.usage).not.toHaveBeenCalled();
});
