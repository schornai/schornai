import {
  platformInvocationLevel,
  type PlatformApprovalPolicy,
  type PlatformApprovalMode,
} from "@schornio/aibox-database/mcp/platformAgentPolicy";
import { z } from "zod";
import type { $ZodType } from "zod/v4/core";
import { parse } from "zod/v4/core";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import type { UserClaims } from "@schornio/aibox-database/auth/_types";
import {
  includesPlatformAccess,
  requirePlatformAccess,
  type PlatformAccessLevel,
} from "@schornio/aibox-database/mcp/platformAccess";
import type { ServerRealtimeWebsocketProvider } from "../server/ServerRealtimeWebsocketProvider.ts";

export type PlatformContext = {
  /** Trusted native chat and agent. Never supplied by tool arguments or external clients. */
  activityId?: string;
  agentId?: string;
  /** Native agents with explicit table restrictions use only their scoped tools. */
  hasDatabaseMounts?: boolean;
  getSsoConfig?: () => import("@schornio/aibox-database/sso/_types").ServiceRoleConfig;
  /** HTTP clients reach private Storage downloads through the public app origin. */
  xragUploadUrls?: (
    path: string,
    token: string,
  ) => { url: string; resumableEndpoint: string };
  xragDownloadUrl?: (signedUrl: string) => string;
  approvals?: PlatformApprovalPolicy;
  userId: string;
  claims: UserClaims;
  /** Additional restrictions only, retained for nested chat delegations. */
  databaseEditorWorkspaces?: string[];
  level: PlatformAccessLevel;
  supabase: SupabaseClient;
  /** Server-only; tool handlers must authorize the exact resource before use. */
  supabaseServiceRole: SupabaseClient;
  serverToken: `Worker ${string}`;
  websocketProvider: ServerRealtimeWebsocketProvider;
};
export type PlatformTool = {
  name: string;
  description: string;
  level: PlatformAccessLevel;
  readOnly: boolean;
  inputSchema: Record<string, unknown>;
  approval?: (input: unknown) => PlatformApprovalMode;
  execute: (input: unknown) => Promise<unknown>;
};

export function platformRegistry(
  context: PlatformContext,
  selectedTool?: string,
) {
  const tools: PlatformTool[] = [];
  function add<T>(
    name: string,
    description: string,
    level: PlatformAccessLevel,
    readOnly: boolean,
    schema: $ZodType<T>,
    run: (input: T) => Promise<unknown>,
  ) {
    if (
      (selectedTool !== undefined && selectedTool !== name) ||
      context.approvals?.[level] === "off" ||
      !includesPlatformAccess(context.level, level)
    )
      return;
    try {
      requirePlatformAccess(context.claims, context.level, level);
    } catch {
      return;
    }
    tools.push({
      name,
      description,
      level,
      readOnly,
      inputSchema: z.toJSONSchema(schema, { io: "input" }),
      approval: context.approvals
        ? (input) => {
            const mode =
              context.approvals![
                platformInvocationLevel(name, level, input, context.userId)
              ];
            // Account and workspace deletions are irreversible for other people.
            // Delegation can cross into another agent's tool policy. A saved
            // XRAG package can include entire databases outside a role's grants.
            if (
              mode !== "off" &&
              (name === "platform_user_delete" ||
                name === "platform_workspace_delete" ||
                name === "platform_automation_save" ||
                name === "platform_xrag_import" ||
                name === "platform_xrag_import_admin" ||
                name === "platform_automation_run" ||
                (context.hasDatabaseMounts &&
                  (name === "platform_chat_send" ||
                    name === "platform_chat_voice_send" ||
                    name === "platform_chat_submit_batch" ||
                    name === "platform_chat_retry" ||
                    name === "platform_xrag_saved_package_export" ||
                    name === "platform_xrag_export_download")) ||
                (name === "platform_chat_tool_approval" &&
                  input &&
                  typeof input === "object" &&
                  "approved" in input &&
                  input.approved === true))
            )
              return "ask";
            return mode === "ask" && readOnly ? "auto" : mode;
          }
        : undefined,
      execute: async (raw) => {
        const required = platformInvocationLevel(
          name,
          level,
          raw,
          context.userId,
        );
        if (context.approvals?.[required] === "off")
          throw new Error("PLATFORM_TOOL_DISABLED");
        requirePlatformAccess(context.claims, context.level, required);
        requirePlatformAccess(context.claims, context.level, level);
        const input = parse(schema, raw);
        return await run(input);
      },
    });
  }
  function workspace(level: PlatformAccessLevel, id: string) {
    if (!id) throw new Error("NOT_AUTHORIZED");
    requirePlatformAccess(context.claims, context.level, level, id);
  }
  return { tools, add, workspace };
}
