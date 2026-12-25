import { expect, it, vi } from "vitest";
import { Server } from "@hocuspocus/server";
import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from "@hocuspocus/provider";
import { Doc } from "yjs";
import type { SupabaseClient } from "../packages/database/src/_shared/_types";
import { getDatabaseDocumentName } from "../packages/database/src/database/_realtime";
import { createDatabaseExtension } from "../packages/realtime/src/server/createDatabaseExtension";
import { createRealtimeAuthentication } from "../packages/realtime/src/server/createRealtimeAuthentication";

import { notifyDatabaseChange as notify } from "../packages/realtime/src/documents/database/notifyDatabaseChange";
import { ServerRealtimeWebsocketProvider } from "../packages/realtime/src/server/ServerRealtimeWebsocketProvider";

it("sends only the caller's visible database revisions over read-only sockets and rechecks access on resync", async () => {
  const databaseId = crypto.randomUUID();
  const tableId = crypto.randomUUID();
  const revision = (user: string, version: string) =>
    user.repeat(64) + "." + version.repeat(64);

  function subscription(initial: string) {
    const name = getDatabaseDocumentName({
      databaseId,
      tableId,
      subscriptionId: crypto.randomUUID(),
    });
    const result = {
      data: initial as string | null,
      error: null as string | null,
    };
    const rpc = vi.fn(async (method: string, _args?: unknown) => {
      if (method === "database_session_deadline")
        return { data: null, error: null as string | null };
      if (method !== "database_visible_revision")
        throw new Error("Unexpected database operation");
      return { ...result };
    });
    return { name, result, rpc };
  }
  const editor = subscription(revision("a", "1"));
  const reader = subscription(revision("b", "1"));
  const users = new Map([
    ["editor", editor],
    ["reader", reader],
  ]);
  const secret = "database-realtime-test-secret-32-characters";
  const serviceRpc = vi.fn();
  const server = new Server({
    address: "127.0.0.1",
    port: 0,
    quiet: true,
    stopOnSignals: false,
    extensions: [
      createRealtimeAuthentication({
        secret,
        authorizeUser: async (token, name) =>
          users.get(token)?.name === name
            ? { permission: "read", expiresAt: Date.now() + 60_000 }
            : undefined,
      }),
      createDatabaseExtension({
        supabaseServiceRole: {
          rpc: serviceRpc,
          from: () => ({
            select: () => ({
              or: () => ({ abortSignal: () => ({ data: [], error: null }) }),
            }),
          }),
        } as unknown as SupabaseClient,
        createUserClient(token) {
          const user = users.get(token);
          if (!user) throw new Error("Unexpected user token");
          return { rpc: user.rpc } as unknown as SupabaseClient;
        },
      }),
    ],
  });
  const cleanup: (() => void)[] = [];
  function connect(token: string, name: string) {
    const socket = new HocuspocusProviderWebsocket({
      url: server.webSocketURL,
    });
    const document = new Doc();
    const updated = vi.fn();
    document.on("update", updated);
    const received: string[] = [];
    const provider = new HocuspocusProvider({
      document,
      name,
      token: "User " + token,
      websocketProvider: socket,
      onStateless: ({ payload }) => received.push(payload),
    });
    provider.on("synced", () => provider.sendStateless("subscribe"));
    cleanup.push(() => {
      provider.destroy();
      socket.destroy();
      document.destroy();
    });
    provider.attach();
    return { provider, socket, document, updated, received };
  }

  await server.listen();
  try {
    vi.stubEnv("REALTIME_SERVER_URL", server.webSocketURL);
    vi.stubEnv("REALTIME_SERVER_SECRET", secret);
    const left = connect("editor", editor.name);
    const right = connect("reader", reader.name);
    const editorMessages = [revision("a", "1")];
    const readerMessages = [revision("b", "1")];
    const checkMessages = () =>
      vi.waitFor(
        () => {
          expect(left.received).toEqual(editorMessages);
          expect(right.received).toEqual(readerMessages);
        },
        { timeout: 3000 },
      );
    await checkMessages();
    for (const { rpc, name } of users.values()) {
      expect(rpc).toHaveBeenCalledWith("database_visible_revision", {
        p_database_id: databaseId,
        p_table_id: tableId,
      });
      expect(server.hocuspocus.documents.get(name)?.share.size).toBe(0);
    }

    // Both projections are recomputed. The first edit is private to the editor.
    const readerChecks = () =>
      reader.rpc.mock.calls.filter(
        ([method]) => method === "database_visible_revision",
      ).length;
    const previousReads = readerChecks();
    editor.result.data = revision("a", "2");
    editorMessages.push(editor.result.data);
    await notify(databaseId);
    await vi.waitFor(() =>
      expect(readerChecks()).toBeGreaterThan(previousReads),
    );
    await checkMessages();

    // A later visible change also fences any delayed duplicate for the reader.
    editor.result.data = revision("a", "3");
    reader.result.data = revision("b", "2");
    editorMessages.push(editor.result.data);
    readerMessages.push(reader.result.data);
    await notify(databaseId);
    await checkMessages();

    right.socket.disconnect();
    await vi.waitFor(() => expect(right.provider.isSynced).toBe(false));
    reader.result.data = revision("b", "3");
    readerMessages.push(reader.result.data);
    await right.socket.connect();
    await checkMessages();

    editor.result.error = "temporary";
    reader.result.error = "temporary";
    await notify();
    editorMessages.push("unavailable");
    readerMessages.push("unavailable");
    await checkMessages();
    editor.result.error = null;
    reader.result.error = null;
    editor.result.data = revision("a", "4");
    reader.result.data = revision("b", "4");
    editorMessages.push(editor.result.data);
    readerMessages.push(reader.result.data);
    await notify();
    await checkMessages();

    reader.result.data = null;
    editor.result.data = revision("a", "5");
    editorMessages.push(editor.result.data);
    readerMessages.push("denied");
    await notify(databaseId);
    await checkMessages();

    expect(serviceRpc).not.toHaveBeenCalled();
    for (const { document, updated } of [left, right]) {
      expect(document.share.size).toBe(0);
      expect(updated).not.toHaveBeenCalled();
    }
    for (const document of server.hocuspocus.documents.values())
      expect(document.share.size).toBe(0);
  } finally {
    vi.unstubAllEnvs();
    const providers = ServerRealtimeWebsocketProvider.websocketProviders;
    providers.get(server.webSocketURL)?.destroy();
    providers.delete(server.webSocketURL);
    for (const close of cleanup) close();
    await server.destroy();
  }
});
