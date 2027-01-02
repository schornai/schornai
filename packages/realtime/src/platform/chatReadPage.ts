import type { ChatMessage } from "@schornio/aibox-database/chat/_types";
import type { Doc } from "yjs";
import { isToolUIPart } from "ai";

const pageBytes = 32 * 1024;
const messageBytes = 16 * 1024;
export const chatReadLimit = 20;
type Part = ChatMessage["parts"][number];

function jsonBytes(value: unknown) {
  return Buffer.byteLength(JSON.stringify(value));
}

// Every text cursor is an exclusive position in the visible text. Counting
// from the beginning keeps earlier pages stable when a live answer grows.
function textLength(message: ChatMessage) {
  return message.parts.reduce(
    (length, part) =>
      part.type === "text" ? length + part.text.length : length,
    0,
  );
}

// Only measure a bounded suffix, including the cost of JSON escaping.
// Keep the two UTF-16 code units of a supplementary character together.
function textSuffix(value: string, budget: number, end = value.length) {
  let start = Math.max(0, end - budget);
  while (jsonBytes(value.slice(start, end)) > budget + 2)
    start += Math.ceil((end - start) / 2);
  if (start > 0 && /[\uDC00-\uDFFF]/u.test(value.charAt(start))) start++;
  return value.slice(start, end);
}

function messageTextPage(message: ChatMessage, cursor?: number) {
  let position = textLength(message);
  const end = cursor ?? position;
  if (end > position) throw new Error("INVALID_CURSOR");
  // Never flatten the entire message or inspect the contents of tool parts.
  const chunks: string[] = [];
  let remaining = messageBytes - 2;
  for (let i = message.parts.length - 1; i >= 0 && remaining > 0; i--) {
    const part = message.parts[i]!;
    if (part.type !== "text" || !part.text.length) continue;
    position -= part.text.length;
    if (position >= end) continue;
    const stop = Math.min(end - position, part.text.length);
    if (
      stop < part.text.length &&
      /[\uDC00-\uDFFF]/u.test(part.text.charAt(stop))
    )
      throw new Error("INVALID_CURSOR");
    const chunk = textSuffix(part.text, remaining, stop);
    chunks.push(chunk);
    remaining -= jsonBytes(chunk) - 2;
    if (chunk.length < stop) break;
  }
  const text = chunks.reverse().join("");
  const nextCursor = end - text.length;
  return { messageId: message.id, text, ...(nextCursor > 0 && { nextCursor }) };
}

// Approval arguments may include whole files. Never show a partial request
// as if it were the full operation the caller is about to approve.
function fitsApproval(input: unknown) {
  let remaining = 8192;
  function fits(value: unknown, depth: number): boolean {
    remaining -= typeof value === "string" ? value.length + 2 : 8;
    if (depth > 20 || remaining < 0) return false;
    if (value && typeof value === "object") {
      if (Array.isArray(value) && value.length > remaining) return false;
      for (const key in value) {
        remaining -= key.length;
        if (!fits(Reflect.get(value, key), depth + 1)) return false;
      }
    }
    return true;
  }
  return input !== undefined && fits(input, 0) && jsonBytes(input) <= 8192;
}

/** Project before measuring. A tool output can itself contain an entire chat,
 * including earlier reads of that same chat. Never walk that tree. */
function projectMessage(source: ChatMessage) {
  let remaining = messageBytes;
  let clippedText = false;
  let shownLength = 0;
  let truncated = false;
  function clip(value: string, limit: number) {
    if (typeof value !== "string") return "";
    // Bound the allocation before counting UTF-8 bytes and JSON escaping.
    let text = value.slice(0, limit);
    while (jsonBytes(text) > limit + 2)
      text = text.slice(0, Math.floor(text.length / 2));
    if (text.length === value.length) return text;
    truncated = true;
    return text.replace(/[\uD800-\uDBFF]$/u, "");
  }

  function preview(part: Part) {
    const { type } = part;
    if (type === "text") {
      // The preview must be one contiguous suffix across all text parts.
      if (clippedText) return;
      const text = textSuffix(
        part.text,
        Math.min(10_000, Math.max(0, remaining - 32)),
      );
      clippedText = text.length < part.text.length;
      return { text, type };
    }
    if (type === "data-agentHandoff") {
      const { agentId, agentName, context } = part.data;
      return {
        data: {
          agentId: clip(agentId, 128),
          agentName: clip(agentName, 256),
          context: clip(context, 4_000),
        },
        type,
      };
    }
    if (type === "data-voice")
      return {
        data: {
          duration: Number.isFinite(part.data.duration)
            ? part.data.duration
            : undefined,
          path: clip(part.data.path, 1024),
        },
        type,
      };
    if (type === "data-file")
      return {
        data: { id: clip(part.data.id, 256), name: clip(part.data.name, 512) },
        type,
      };
    if (type === "data-contextCompression")
      return { data: { state: clip(part.data.state, 32) }, type };
    if (!isToolUIPart(part)) return;
    const { state } = part;
    if (state === "approval-requested") {
      if (
        part.approval?.id &&
        part.approval.id.length <= 256 &&
        type.length <= 256 &&
        (type !== "dynamic-tool" || part.toolName.length <= 256) &&
        fitsApproval(part.input)
      )
        return {
          approval: { id: part.approval.id },
          input: part.input,
          state,
          type,
          ...(type === "dynamic-tool" && { toolName: part.toolName }),
        };
      truncated = true;
      return { inputOmitted: true, state, type: clip(type, 256) };
    }
    if (state !== "output-available") return;
    // Only these two role tools have public, structured results in chat reads.
    if (type === "tool-chat-response-suggestions" && part.output?.ok) {
      const { suggestions } = part.output;
      if (suggestions.length > 8) truncated = true;
      return {
        output: {
          ok: true,
          suggestions: suggestions.slice(0, 8).map((value) => clip(value, 500)),
        },
        state,
        type,
      };
    }
    if (type === "tool-agent-search" && part.output?.ok) {
      const { agents } = part.output;
      if (agents.length > 10) truncated = true;
      return {
        output: {
          agents: agents.slice(0, 10).map(({ agentId, name, description }) => ({
            agentId: clip(agentId, 128),
            description: clip(description, 560),
            name: clip(name, 256),
          })),
          ok: true,
        },
        state,
        type,
      };
    }
    return;
  }

  // getChatInteraction accepts the first pending approval. Give it priority,
  // then fill from the newest visible content and restore chronological order.
  const parts: {
    index: number;
    part: NonNullable<ReturnType<typeof preview>>;
  }[] = [];
  function include(index: number) {
    const part = preview(source.parts[index]!);
    if (!part) return;
    remaining -= jsonBytes(part) + 1;
    if (remaining < 0) truncated = true;
    else {
      if (part.text) shownLength += part.text.length;
      parts.push({ index, part });
    }
  }
  const first = source.parts.findIndex(
    (part) => isToolUIPart(part) && part.state === "approval-requested",
  );
  if (first >= 0) include(first);
  for (
    let index = source.parts.length - 1;
    index >= 0 && remaining >= 0;
    index--
  )
    if (index !== first) include(index);
  const nextCursor =
    clippedText || remaining < 0 ? textLength(source) - shownLength : 0;
  const id = source.id?.length <= 256 ? source.id : clip(source.id, 256);
  return {
    id,
    parts: parts.sort((a, b) => a.index - b.index).map(({ part }) => part),
    role: clip(source.role, 16),
    ...((truncated || nextCursor > 0) && { truncated: true }),
    ...(nextCursor > 0 && id && id === source.id && { nextCursor }),
  };
}

export function chatReadPage(
  document: Doc,
  {
    cursor,
    limit = 10,
    messageId,
  }: { cursor?: number; limit?: number; messageId?: string },
) {
  const history = document.getArray<ChatMessage>("messages");
  if (messageId !== undefined) {
    for (const message of history)
      if (message.id === messageId) return messageTextPage(message, cursor);
    throw new Error("NOT_FOUND");
  }
  const rawState = document.getMap("state");
  let truncated = false;
  const state: Record<string, string> = {};
  for (const key of [
    "type",
    "generationId",
    "claimedAtISO",
    "claimedWorkerId",
    "error",
  ]) {
    const value = rawState.get(key);
    if (typeof value !== "string") continue;
    const max = key === "error" ? 1024 : 128;
    if (value.length > max) truncated = true;
    state[key] = value.slice(0, max).replace(/[\uD800-\uDBFF]$/u, "");
  }
  const total = history.length;
  const end = Math.min(cursor ?? total, total);
  const recent = history.slice(Math.max(0, end - limit), end);
  const messages = [];
  // Only return whole previews. An older message that doesn't fit is the
  // first one considered on the next page, even after new messages arrive.
  let remaining =
    pageBytes -
    jsonBytes({
      messages: [],
      nextCursor: total,
      state,
      total,
      truncated: false,
    });
  for (const source of recent.reverse()) {
    const message = projectMessage(source);
    remaining -= jsonBytes(message) + 1;
    if (remaining < 0) break;
    truncated ||= !!message.truncated;
    messages.push(message);
  }
  const nextCursor = end - messages.length;
  return {
    messages: messages.reverse(),
    state,
    total,
    truncated: truncated || nextCursor > 0,
    ...(nextCursor > 0 && { nextCursor }),
  };
}

/** Pre-pagination snapshots can contain arbitrary nested histories. Do not
 * clone them into the SDK continuation or serialize them in a retry prompt. */
export function limitChatReadResult(output: unknown) {
  if (
    output &&
    typeof output === "object" &&
    "messages" in output &&
    Array.isArray(output.messages) &&
    !("total" in output) &&
    !("status" in output)
  )
    return { status: "history_omitted", total: output.messages.length };
  return output;
}
