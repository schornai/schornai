import { getAgentById } from "@schornio/aibox-database/agent/getAgentById";
import type { Agent } from "@schornio/aibox-database/agent/_types";
import type { ChatMessage } from "@schornio/aibox-database/chat/_types";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";

export function canDelegate(
  agent: Agent,
  role: Agent["roles"][number],
  target: Pick<Agent, "id" | "workspaceId">,
) {
  return (
    agent.id !== target.id &&
    role.toolDelegation?.active &&
    (role.toolDelegation.scope === "user" ||
      agent.workspaceId === target.workspaceId)
  );
}

// A tool approval or retry continues the same reply. Each new user input,
// including the next item in a batch, always goes to the main agent.
export function getActiveHandoff(history: ChatMessage[]) {
  for (let index = history.length - 1; index >= 0; index--) {
    const message = history[index]!;
    if (message.role === "user") break;
    const marker = message.parts.at(-1);
    if (message.role === "assistant" && marker?.type === "data-agentHandoff")
      return { index, message, data: marker.data };
  }
  return undefined;
}

// A different model may have produced the delegated answer. Replay its
// visible text without transferring private reasoning, provider IDs or tools
// into the main agent's next turn. Keep the original history in Yjs.
function mainAgentHistory(history: ChatMessage[]) {
  let delegated = false;
  return history.map((message): ChatMessage => {
    if (message.role === "user") delegated = false;
    if (message.role !== "assistant") return message;
    if (message.parts.at(-1)?.type === "data-agentHandoff") {
      delegated = true;
      return {
        ...message,
        parts: message.parts.filter(
          (part) =>
            part.type !== "reasoning" &&
            part.type !== "reasoning-file" &&
            part.type !== "data-agentHandoff",
        ),
      };
    }
    if (!delegated) return message;
    return {
      role: "assistant",
      id: message.id,
      parts: message.parts
        .filter((part) => part.type === "text")
        .map(({ text }) => ({ type: "text", text })),
    };
  });
}

/** Recheck the sending role and target with the caller's RLS client, including
 * on retries and approvals. A completed transfer never routes a new message. */
export async function resolveChatAgent(
  main: Agent | string,
  history: ChatMessage[],
  options: { supabase: SupabaseClient; abortSignal?: AbortSignal },
) {
  const agent =
    typeof main === "string" ? await getAgentById(main, options) : main;
  const handoff = getActiveHandoff(history);
  if (!handoff)
    return { agent, messages: mainAgentHistory(history), allowHandoff: true };

  const { index, message, data } = handoff;
  const role = agent.roles.find(
    (entry) => entry.id === message.metadata?.roleId,
  );
  const target = await getAgentById(data.agentId, options).catch(
    () => undefined,
  );
  options.abortSignal?.throwIfAborted();
  if (!role || !target || !canDelegate(agent, role, target))
    throw new Error("AGENT_HANDOFF_UNAVAILABLE");
  const context: ChatMessage = {
    id: message.id,
    role: "user",
    parts: [{ type: "text", text: data.context }],
    metadata: { thinking: message.metadata?.thinking },
  };
  return {
    agent: target,
    messages: [context, ...history.slice(index + 1)],
    allowHandoff: false,
  };
}
