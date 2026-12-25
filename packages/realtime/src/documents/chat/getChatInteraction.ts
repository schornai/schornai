import { getToolName, isToolUIPart } from "ai";
import type { ChatMessage } from "@schornio/aibox-database/chat/_types";

export type ToolApprovalRequest = {
  approvalId: string;
  agentId?: string;
  toolName: string;
  input: unknown;
  mcpServers?: NonNullable<ChatMessage["metadata"]>["mcpServers"];
};

// The worker starts one assistant message after a handoff and resumes that
// same message on tool approval. A new user input always resets the sender.
export function getMessageAgentId(messages: ChatMessage[], index: number) {
  const marker = messages[index - 1]?.parts.at(-1);
  if (
    messages[index]?.role === "assistant" &&
    marker?.type === "data-agentHandoff"
  )
    return marker.data.agentId;
  return undefined;
}

// Add future interaction kinds here and handle them in the composer dispatcher.
export type ChatInteraction =
  | { type: "message-batch" }
  | { type: "tool-approval"; request: ToolApprovalRequest };

export function getChatInteraction(messages: ChatMessage[]): ChatInteraction {
  for (const [index, message] of messages.entries()) {
    if (message.role !== "assistant") continue;
    for (const part of message.parts) {
      if (isToolUIPart(part) && part.state === "approval-requested") {
        return {
          request: {
            agentId: getMessageAgentId(messages, index),
            approvalId: part.approval.id,
            input: part.input,
            ...(part.type === "tool-mcp" &&
              message.metadata?.mcpServers && {
                mcpServers: message.metadata.mcpServers,
              }),
            toolName: getToolName(part),
          },
          type: "tool-approval",
        };
      }
    }
  }
  return { type: "message-batch" };
}
