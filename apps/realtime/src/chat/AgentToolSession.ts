import { supportTools } from "./tools/support/tools.ts";
import {
  getPlatformApprovals,
  platformPolicyCeiling,
} from "@schornio/aibox-database/mcp/platformAgentPolicy";
import type { PlatformContext } from "@schornio/aibox-realtime/platform/registry";
import { createPlatformTools } from "@schornio/aibox-realtime/platform/tools";
import {
  platformAgentTools,
  platformAgentApprovals,
} from "@schornio/aibox-realtime/platform/agentTools";
import { getConnectionCredentials } from "@schornio/aibox-database/connections/getConnectionCredentials";
import {
  storageTransferFileTool,
  storageTransferFileToolApproval,
} from "./tools/documentRepository/storageTransferFile.ts";
import type { UserClaims } from "@schornio/aibox-database/auth/_types";
/* eslint-disable sort-keys */
import type { ToolApprovalConfiguration, ToolSet } from "ai";
import {
  storageWriteFileTool,
  storageWriteFileToolApproval,
} from "./tools/documentRepository/storageWriteFile.ts";
import type { Agent } from "@schornio/aibox-database/agent/_types";
import { MCPToolSession } from "./MCPToolSession.ts";
import type { ServerRealtimeWebsocketProvider } from "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { getDocumentRepositorityByIdentifiers } from "@schornio/aibox-database/documentRepositories/getDocumentRepositorityByIdentifiers";
import { storageListTool } from "./tools/documentRepository/storageList.ts";
import { storageReadFiletTool } from "./tools/documentRepository/storageReadFile.ts";
import { storageSearchTool } from "./tools/documentRepository/storageSearch.ts";

import {
  webFetchTool,
  webFetchToolApproval,
  type WebFetchContext,
} from "./tools/web/webFetch.ts";
import { databaseTools } from "./tools/database/tools.ts";
import { webSearchTool } from "./tools/web/webSearch.ts";

type AgentRole = Agent["roles"][number];
type AuthorizeTools = (
  ceiling?: PlatformContext["level"],
) => Promise<
  Pick<
    PlatformContext,
    | "claims"
    | "level"
    | "supabase"
    | "databaseEditorWorkspaces"
    | "chatTaskAuthorization"
  >
>;

export class AgentToolSession {
  #userId: string;
  #userClaims: UserClaims;
  #authorizeTools: AuthorizeTools;
  #activityId: string;
  #agentId: string;
  #mcp: MCPToolSession;
  #databaseTools?: ReturnType<typeof databaseTools>;
  #mountedDocumentRepositoriesPromise: ReturnType<
    typeof getDocumentRepositorityByIdentifiers
  >;
  #role: AgentRole;
  #serverToken: `Worker ${string}`;
  #supabase: SupabaseClient;
  #supabaseServiceRole: SupabaseClient;
  #websocketProvider: ServerRealtimeWebsocketProvider;

  constructor(
    activityId: string,
    agentId: string,
    role: AgentRole,
    {
      abortSignal,
      actingAgentId = agentId,
      userId,
      userClaims,
      authorizeTools,
      serverToken,
      supabase,
      supabaseServiceRole,
      websocketProvider,
    }: {
      abortSignal: AbortSignal;
      // Files stay on the original activity. Credentials belong to the acting role.
      actingAgentId?: string;
      userId: string;
      userClaims: UserClaims;
      authorizeTools: AuthorizeTools;
      serverToken: `Worker ${string}`;
      supabase: SupabaseClient;
      supabaseServiceRole: SupabaseClient;
      websocketProvider: ServerRealtimeWebsocketProvider;
    },
  ) {
    this.#userId = userId;
    this.#userClaims = userClaims;
    this.#authorizeTools = authorizeTools;
    this.#activityId = activityId;
    this.#agentId = agentId;
    this.#role = role;
    this.#serverToken = serverToken;
    this.#supabase = supabase;
    this.#supabaseServiceRole = supabaseServiceRole;
    this.#websocketProvider = websocketProvider;

    this.#mcp = new MCPToolSession(
      role.mcps ?? [],
      userId,
      supabaseServiceRole,
      actingAgentId,
      abortSignal,
      role.id,
    );

    this.#mountedDocumentRepositoriesPromise = (async () => {
      return role.documentRepositoryMounts.length > 0
        ? await getDocumentRepositorityByIdentifiers(
            role.documentRepositoryMounts.map(
              (mount) => mount.documentRepositoryIdentifier,
            ),
            {
              abortSignal,
              supabase,
            },
          )
        : [];
    })();
  }

  async tools(): Promise<ToolSet> {
    const mountedDocumentRepositories =
      await this.#mountedDocumentRepositoriesPromise;

    const web = this.#role.toolWebAccess;
    const fetchEnabled =
      web?.active && ["on", "ask"].includes(web.webFetch ?? "off");
    const documentRepositoryTools: ToolSet =
      this.#role.documentRepositoryMounts.length > 0 || fetchEnabled
        ? {
            "storage-list": storageListTool(
              this.#activityId,
              this.#agentId,
              this.#role.documentRepositoryMounts,
              mountedDocumentRepositories,
              { supabase: this.#supabase },
            ),
            "storage-read-file": storageReadFiletTool(
              this.#activityId,
              this.#agentId,
              this.#role.documentRepositoryMounts,
              mountedDocumentRepositories,
              { supabase: this.#supabase },
            ),
            ...(this.#role.documentRepositoryMounts.length > 0
              ? {
                  "storage-write-file": storageWriteFileTool(
                    this.#activityId,
                    this.#agentId,
                    this.#role.documentRepositoryMounts,
                    mountedDocumentRepositories,
                    {
                      createServiceClient: () => this.#supabaseServiceRole,
                      authenticatedUser: {
                        userId: this.#userId,
                        userClaims: this.#userClaims,
                      },
                      serverToken: this.#serverToken,
                      supabase: this.#supabase,
                      websocketProvider: this.#websocketProvider,
                    },
                  ),
                  "storage-copy-file": storageTransferFileTool(
                    false,
                    {
                      activityId: this.#activityId,
                      agentId: this.#agentId,
                      mounts: this.#role.documentRepositoryMounts,
                      mountedDocumentRepositories,
                    },
                    {
                      createServiceClient: () => this.#supabaseServiceRole,
                      authenticatedUser: {
                        userId: this.#userId,
                        userClaims: this.#userClaims,
                      },
                      serverToken: this.#serverToken,
                      supabase: this.#supabase,
                      websocketProvider: this.#websocketProvider,
                    },
                  ),
                  "storage-move-file": storageTransferFileTool(
                    true,
                    {
                      activityId: this.#activityId,
                      agentId: this.#agentId,
                      mounts: this.#role.documentRepositoryMounts,
                      mountedDocumentRepositories,
                    },
                    {
                      createServiceClient: () => this.#supabaseServiceRole,
                      authenticatedUser: {
                        userId: this.#userId,
                        userClaims: this.#userClaims,
                      },
                      serverToken: this.#serverToken,
                      supabase: this.#supabase,
                      websocketProvider: this.#websocketProvider,
                    },
                  ),
                  "storage-search": storageSearchTool(
                    this.#role.documentRepositoryMounts,
                    mountedDocumentRepositories,
                    {
                      supabase: this.#supabase,
                      supabaseServiceRole: this.#supabaseServiceRole,
                    },
                  ),
                }
              : {}),
          }
        : {};

    return {
      ...(await this.#getDatabaseTools()).tools,
      ...supportTools(this.#role, {
        userId: this.#userId,
        activityId: this.#activityId,
        serverToken: this.#serverToken,
        websocketProvider: this.#websocketProvider,
      }),
      ...platformAgentTools(this.#platformTools()),
      ...(this.#role.mcps?.length ? { mcp: this.#mcp.tool() } : {}),
      ...documentRepositoryTools,
      ...(fetchEnabled
        ? {
            "web-fetch": webFetchTool(
              web!,
              this.#webFetchContext(mountedDocumentRepositories),
            ),
          }
        : {}),
      ...(web?.active && ["on", "ask"].includes(web.webSearch ?? "off")
        ? {
            "web-search": webSearchTool(web, undefined, async () =>
              web.webSearchConnectionId
                ? getConnectionCredentials(web.webSearchConnectionId, {
                    supabase: this.#supabaseServiceRole,
                  })
                : null,
            ),
          }
        : {}),
    };
  }

  async toolApproval(): Promise<ToolApprovalConfiguration<ToolSet, unknown>> {
    const mountedDocumentRepositories =
      await this.#mountedDocumentRepositoriesPromise;
    return {
      ...(await this.#getDatabaseTools()).approvals,
      ...platformAgentApprovals(this.#platformTools()),
      ...(this.#role.mcps?.length ? { mcp: this.#mcp.approval } : {}),
      "web-fetch": this.#role.toolWebAccess
        ? webFetchToolApproval(
            this.#role.toolWebAccess,
            this.#webFetchContext(mountedDocumentRepositories),
          )
        : "approved",
      "web-search":
        this.#role.toolWebAccess?.webSearch === "ask"
          ? "user-approval"
          : "approved",
      "storage-copy-file": storageTransferFileToolApproval(false, {
        activityId: this.#activityId,
        agentId: this.#agentId,
        mounts: this.#role.documentRepositoryMounts,
        mountedDocumentRepositories,
      }),
      "storage-move-file": storageTransferFileToolApproval(true, {
        activityId: this.#activityId,
        agentId: this.#agentId,
        mounts: this.#role.documentRepositoryMounts,
        mountedDocumentRepositories,
      }),
      "storage-write-file": storageWriteFileToolApproval(
        this.#activityId,
        this.#agentId,
        this.#role.documentRepositoryMounts,
        mountedDocumentRepositories,
      ),
    };
  }

  #getDatabaseTools() {
    return (this.#databaseTools ??= databaseTools(
      this.#role.databaseMounts,
      {
        activityId: this.#activityId,
        agentId: this.#agentId,
        userId: this.#userId,
        claims: this.#userClaims,
        supabase: this.#supabase,
        supabaseServiceRole: this.#supabaseServiceRole,
      },
      this.#authorizeTools,
    ));
  }

  #platformTools() {
    const access = this.#role.toolPlatformAccess;
    if (!access?.active) return [];
    const approvals = getPlatformApprovals(access);
    const context: PlatformContext = {
      activityId: this.#activityId,
      agentId: this.#agentId,
      hasDatabaseMounts: Boolean(this.#role.databaseMounts?.length),
      userId: this.#userId,
      getSsoConfig: () => {
        const supabaseUrl = process.env.SUPABASE_URL;
        const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!supabaseUrl || !supabaseServiceRoleKey)
          throw new Error("SSO_NOT_CONFIGURED");
        return { supabaseUrl, supabaseServiceRoleKey };
      },
      claims: this.#userClaims,
      level: platformPolicyCeiling(approvals),
      approvals,
      supabase: this.#supabase,
      supabaseServiceRole: this.#supabaseServiceRole,
      serverToken: this.#serverToken,
      websocketProvider: this.#websocketProvider,
    };
    // Discovery and approval use the role at the start of this input. Bind
    // execution to a new client after rechecking the same role and ceiling.
    return createPlatformTools(context).map((definition) => ({
      ...definition,
      execute: async (input: unknown) => {
        const fresh = await this.#authorizeTools(context.level);
        const [tool] = createPlatformTools(
          { ...context, ...fresh },
          definition.name,
        );
        if (!tool) throw new Error("NOT_AUTHORIZED");
        return tool.execute(input);
      },
    }));
  }

  #webFetchContext(
    mountedDocumentRepositories: WebFetchContext["mountedDocumentRepositories"],
  ): WebFetchContext {
    return {
      activityId: this.#activityId,
      agentId: this.#agentId,
      mounts: this.#role.documentRepositoryMounts,
      mountedDocumentRepositories,
      createServiceClient: () => this.#supabaseServiceRole,
      userId: this.#userId,
      userClaims: this.#userClaims,
      serverToken: this.#serverToken,
      supabase: this.#supabase,
      websocketProvider: this.#websocketProvider,
    };
  }

  async [Symbol.asyncDispose]() {
    await this.#mcp[Symbol.asyncDispose]();
  }
}
