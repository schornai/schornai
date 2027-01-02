import { type ProviderMetadata, isToolUIPart } from "ai";
import type { ChatMessage } from "@schornio/aibox-package-database/chat/_types";

type Part = ChatMessage["parts"][number];

// Both Responses adapters fall back to encrypted reasoning when the ID is
// missing. Keep unrelated metadata, including the phase of a text message.
function withoutReferences(metadata?: ProviderMetadata) {
  let result = metadata;
  for (const provider of ["openai", "azure"]) {
    const data = metadata?.[provider];
    if (
      !data ||
      (!("itemId" in data) && !("reasoningEncryptedContent" in data))
    )
      continue;
    const rest = { ...data };
    delete rest.itemId;
    delete rest.reasoningEncryptedContent;
    result = { ...result };
    if (Object.keys(rest).length) result[provider] = rest;
    else delete result[provider];
  }
  return result && result !== metadata && !Object.keys(result).length
    ? undefined
    : result;
}

function cleanReferences(part: Part): Part {
  if (isToolUIPart(part)) {
    const callProviderMetadata = withoutReferences(part.callProviderMetadata);
    // On output-error the SDK can use result metadata for the call too.
    if ("resultProviderMetadata" in part) {
      const resultProviderMetadata = withoutReferences(
        part.resultProviderMetadata,
      );
      if (resultProviderMetadata !== part.resultProviderMetadata)
        return { ...part, callProviderMetadata, resultProviderMetadata };
    }
    if (callProviderMetadata !== part.callProviderMetadata)
      return { ...part, callProviderMetadata };
  } else if ("providerMetadata" in part) {
    const providerMetadata = withoutReferences(part.providerMetadata);
    if (providerMetadata !== part.providerMetadata)
      return { ...part, providerMetadata };
  }
  return part;
}

function finishPart(part: Part): Part {
  if (part.type === "data-contextCompression" && part.data.state === "pending")
    return { ...part, data: { state: "interrupted" } };
  if (
    (part.type === "text" || part.type === "reasoning") &&
    part.state === "streaming"
  )
    return { ...part, state: "done" };
  if (!isToolUIPart(part)) return part;
  if (part.state === "input-streaming") {
    return {
      ...part,
      errorText:
        "TOOL_INPUT_INTERRUPTED: Input generation ended before this tool could be called. The tool was not executed. Generate a new, complete call if still needed.",
      // Typed tool inputs must be complete. Retain the unfinished payload
      // only as raw diagnostic input, never as executable arguments.
      input: undefined,
      rawInput: part.rawInput ?? part.input,
      state: "output-error",
    } as Extract<Part, { state: "output-error" }>;
  }

  // Only data-agentHandoff commits a transfer. A successful tool result can
  // still be in the stream when cancellation or worker recovery takes over.
  const delegation =
    ((part.type === "tool-agent-search" ||
      part.type === "tool-agent-handoff") &&
      part.state === "input-available") ||
    (part.type === "tool-agent-handoff" &&
      part.state === "output-available" &&
      part.output.ok);
  if (
    delegation ||
    part.state === "input-available" ||
    (part.state === "output-available" && part.preliminary)
  )
    return {
      ...part,
      errorText: delegation
        ? "AGENT_DELEGATION_INTERRUPTED: The agent did not complete this request."
        : "TOOL_RESULT_INTERRUPTED: Execution status is unknown. Check for side effects before retrying.",
      output: undefined,
      state: "output-error",
    };
  return part;
}

/** Only call after generation has ended, or on history before a new generation. */
export function finalizeInterruptedToolInputs(
  message: ChatMessage,
  { completedStream = false } = {},
): ChatMessage {
  if (message.role !== "assistant") return message;
  const interruptedSteps = new Set<number>();
  const orphanedReasoning = new Set<number>();
  let parts = message.parts;
  let step = 0;
  for (const [index, part] of message.parts.entries()) {
    if (part.type === "step-start") step++;
    const finished = finishPart(part);
    if (finished !== part) {
      if (parts === message.parts) parts = parts.slice();
      parts[index] = finished;
      if (part.type !== "data-contextCompression") interruptedSteps.add(step);
    }
    // Older repairs could leave references on adjacent text and calls.
    if (
      isToolUIPart(part) &&
      part.state === "output-error" &&
      /^(TOOL_INPUT_INTERRUPTED|AGENT_DELEGATION_INTERRUPTED):/.test(
        part.errorText,
      )
    )
      interruptedSteps.add(step);

    // A reasoning item can be marked done before its response is committed.
    // A crash before the next text or call leaves no streaming part to detect.
    if (!completedStream) {
      if (part.type === "reasoning" || part.type === "reasoning-file")
        orphanedReasoning.add(step);
      else if (
        isToolUIPart(part) ||
        (part.type === "text" && part.text.length > 0) ||
        part.type === "file" ||
        part.type === "data-agentHandoff"
      )
        orphanedReasoning.delete(step);
    }
  }

  if (interruptedSteps.size || orphanedReasoning.size) {
    step = 0;
    const repaired = parts.flatMap((part): Part[] => {
      if (part.type === "step-start") step++;
      if (
        interruptedSteps.has(step) &&
        (part.type === "reasoning" || part.type === "reasoning-file")
      )
        return [];
      return [
        interruptedSteps.has(step) || orphanedReasoning.has(step)
          ? cleanReferences(part)
          : part,
      ];
    });
    if (
      repaired.length !== parts.length ||
      repaired.some((part, i) => part !== parts[i])
    )
      parts = repaired;
  }
  return parts === message.parts ? message : { ...message, parts };
}
