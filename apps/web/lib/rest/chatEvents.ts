import { z } from "zod";
import { authorizePlatformChat } from "@schornio/aibox-realtime/platform/authorizePlatformChat";
import { ServerRealtimeProvider } from "@schornio/aibox-realtime/server/ServerRealtimeProvider";
import { getChat } from "@schornio/aibox-realtime/documents/chat/getChat";
import type { PlatformContext } from "@schornio/aibox-realtime/platform/registry";
import { authenticatePlatformMcp } from "../platformMcp/authenticate";

/** Reconnecting clients always receive the current snapshot, including in-progress text. */
export async function chatEvents(
  request: Request,
  resource: string,
  context: PlatformContext,
  ids: Record<string, string>,
) {
  const input = z
    .object({ agentId: z.string().min(1), activityId: z.uuid() })
    .parse(ids);
  const documentName = await authorizePlatformChat(input, context);
  const lifetime = new AbortController();
  const provider = new ServerRealtimeProvider({
    documentName,
    serverToken: context.serverToken,
    websocketProvider: context.websocketProvider,
    disposalAbortSignal: lifetime.signal,
  });
  try {
    await provider.waitForSynced({
      abortSignal: AbortSignal.any([
        request.signal,
        AbortSignal.timeout(10_000),
      ]),
    });
  } catch (error) {
    lifetime.abort();
    await provider[Symbol.asyncDispose]();
    throw error;
  }
  const encoder = new TextEncoder();
  let output: ReadableStreamDefaultController<Uint8Array>;
  let pending = true;
  let sending = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let end: ReturnType<typeof setTimeout>;
  function finish(close = true) {
    if (lifetime.signal.aborted) return;
    lifetime.abort();
    clearTimeout(timer);
    clearTimeout(end);
    request.signal.removeEventListener("abort", onAbort);
    provider.document.off("update", onUpdate);
    if (close) output.close();
    void provider[Symbol.asyncDispose]().catch(() => {});
  }
  function onAbort() {
    finish();
  }
  function schedule() {
    if (
      !lifetime.signal.aborted &&
      pending &&
      !sending &&
      !timer &&
      (output.desiredSize ?? 0) > 0
    )
      timer = setTimeout(() => {
        timer = undefined;
        void send();
      }, 150);
  }
  function onUpdate() {
    pending = true;
    schedule();
  }
  async function send() {
    sending = true;
    pending = false;
    try {
      // Re-evaluate the grant, workspace and document membership before every disclosure.
      const current = await authenticatePlatformMcp(request, resource);
      if (!current) throw new Error("NOT_AUTHORIZED");
      await authorizePlatformChat(input, current);
      if (lifetime.signal.aborted) return;
      const chat = getChat(provider.document);
      const data = {
        messages: chat.messages?.toArray() ?? [],
        state: provider.document.getMap("state").toJSON(),
      };
      output.enqueue(
        encoder.encode("event: chat\ndata: " + JSON.stringify(data) + "\n\n"),
      );
    } catch {
      finish();
    } finally {
      sending = false;
      schedule();
    }
  }
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      output = controller;
      provider.document.on("update", onUpdate);
      end = setTimeout(onAbort, 55_000);
      request.signal.addEventListener("abort", onAbort, { once: true });
      if (request.signal.aborted) finish();
      else void send();
    },
    pull() {
      schedule();
    },
    cancel() {
      finish(false);
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
      "Cache-Control": "no-store, no-transform",
    },
  });
}
