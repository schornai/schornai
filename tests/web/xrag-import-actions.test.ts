import { beforeEach, expect, it, vi } from "vitest";
import { previewXRAGImport } from "../../apps/web/app/(main)/app/xrag/_actions/previewXRAGImport";
import { importXRAG } from "../../apps/web/app/(main)/app/xrag/_actions/importXRAG";

const state = vi.hoisted(() => ({
  context: vi.fn(),
  preview: vi.fn(),
  import: vi.fn(),
  notify: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock(
  "@schornio/aibox-realtime/documents/database/notifyDatabaseChange",
  () => ({
    notifyDatabaseChange: state.notify,
  }),
);
vi.mock("@/lib/xrag/getXRAGContext", () => ({ getXRAGContext: state.context }));
vi.mock("@schornio/aibox-package-database/xrag/previewXRAGImport", () => ({
  previewXRAGImport: state.preview,
}));
vi.mock("@schornio/aibox-package-database/xrag/importXRAGTransfer", () => ({
  importXRAGTransfer: state.import,
}));
vi.mock("next/cache", () => ({ revalidatePath: state.revalidate }));
const source = {
  path: "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/archive.tar",
  digest: "a".repeat(64),
};
const input = {
  source,
  target: { workspaceId: "workspace" },
  selectedEntries: ["b".repeat(64)],
};
const context = { authenticated: { userId: source.path.split("/")[0] } };
beforeEach(() => {
  vi.resetAllMocks();
  state.context.mockResolvedValue(context);
});
it("returns a recoverable preview error only for a missing reference", async () => {
  state.preview
    .mockRejectedValueOnce(new Error("XRAG_REFERENCE_UNAVAILABLE"))
    .mockRejectedValueOnce(new Error("internal storage details"));
  expect(await previewXRAGImport(input)).toMatchObject({
    validationErrors: { _errors: ["XRAG_REFERENCE_UNAVAILABLE"] },
  });
  expect(await previewXRAGImport(input)).toEqual({
    serverError: "INTERNAL_SERVER_ERROR",
  });
  expect(state.import).not.toHaveBeenCalled();
  expect(state.revalidate).not.toHaveBeenCalled();
});
it("passes confirmed database revisions on to the importer and refreshes all consumers after success", async () => {
  const revision = "c".repeat(32);
  const preview = {
    entries: [{ kind: "database", id: "films", name: "Films", revision }],
    digest: source.digest,
    externalModels: [],
  };
  state.preview.mockResolvedValue(preview);
  expect(await previewXRAGImport(input)).toEqual({ data: preview });
  expect(state.preview).toHaveBeenCalledWith(input, context);
  const confirmed = { ...input, confirmedRevisions: { films: revision } };
  state.import
    .mockRejectedValueOnce(new Error("XRAG_IMPORT_CONFLICT"))
    .mockResolvedValueOnce({ documentFileCount: 0 });
  expect(await importXRAG(confirmed)).toEqual({
    serverError: "INTERNAL_SERVER_ERROR",
  });
  expect(state.revalidate).not.toHaveBeenCalled();
  expect(await importXRAG(confirmed)).toEqual({
    data: { documentFileCount: 0 },
  });
  expect(state.context).toHaveBeenCalledWith({ source, target: input.target });
  expect(state.import).toHaveBeenCalledWith(confirmed, {
    ...context,
    notifyDatabaseChange: state.notify,
  });
  expect(state.revalidate).toHaveBeenCalledWith("/", "layout");
});
