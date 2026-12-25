import type { ModelMessage } from "ai";
import type { Agent } from "@schornio/aibox-database/agent/_types";
import type { ChatMessage } from "@schornio/aibox-database/chat/_types";
import { getChatModel } from "@schornio/aibox-realtime/models/getChatModel";
import { getReasoning } from "../_utils/getReasoning.ts";
import { selectRole } from "./selectRole.ts";

export async function prepareAgentRun(
  agent: Agent,
  messages: ModelMessage[],
  thinking: boolean,
  options: Parameters<typeof getChatModel>[1],
  chatMessages?: ChatMessage[],
  resumedRole?: Agent["roles"][number],
) {
  const role =
    resumedRole ??
    (await selectRole(
      agent,
      messages,
      { model: await getChatModel(agent.modelIdentifier, options), thinking },
      { abortSignal: options.abortSignal, chatMessages },
    ));
  return {
    role,
    settings: {
      instructions: role.prompt,
      messages,
      model: await getChatModel(
        role.modelIdentifierOverride ?? agent.modelIdentifier,
        options,
      ),
      reasoning: getReasoning(
        role.modelThinkingOverride ?? agent.modelThinking,
        thinking,
      ),
      abortSignal: options.abortSignal,
    } as const,
  };
}
