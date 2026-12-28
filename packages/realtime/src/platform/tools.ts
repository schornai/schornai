import {
  updateUserPermission,
  updateWorkspaceDescription,
  updateWorkspaceDocumentation,
} from "../documents/database/accessChanges.ts";
import { isExternalAIModel } from "@schornio/aibox-database/aiModel/_types";
import { addXRAGTools } from "./xragTools.ts";
import {
  calculate,
  calculatorInputSchema,
  calculatorDescription,
} from "../tools/calculate.ts";
import { currentDateTime } from "../tools/currentDateTime.ts";
import { addMonitoringTools } from "./monitoringTools.ts";
import { addAutomationTools } from "./automationTools.ts";
import { addWorkflowTools } from "./workflowTools.ts";
import { addProfileTools } from "./profileTools.ts";
import { addSettingsTools } from "./settingsTools.ts";
import { addAdminTools } from "./adminTools.ts";
import { addChatTools } from "./chatTools.ts";
import { z } from "zod";
import { platformRegistry, type PlatformContext } from "./registry.ts";
import { getWorkspaces } from "@schornio/aibox-database/workspace/getWorkspaces";
import { getAgents } from "@schornio/aibox-database/agent/getAgents";
import { getAgentById } from "@schornio/aibox-database/agent/getAgentById";
import { createAgent } from "@schornio/aibox-database/agent/createAgent";
import { updateAgent } from "@schornio/aibox-database/agent/updateAgent";
import { deleteAgent } from "@schornio/aibox-database/agent/deleteAgent";
import {
  agentSchema,
  createAgentInputSchema,
} from "@schornio/aibox-database/agent/_schemas";
import { addDatabaseTools } from "./databaseTools.ts";
import { documentAppPath } from "@schornio/aibox-package-utils/appPaths";
import { getDocumentRepositories } from "@schornio/aibox-database/documentRepositories/getDocumentRepositories";
import { getDocumentRepositoryById } from "@schornio/aibox-database/documentRepositories/getDocumentRepositoryById";
import { createDocumentRepository } from "@schornio/aibox-database/documentRepositories/createDocumentRepository";
import { updateDocumentRepository } from "@schornio/aibox-database/documentRepositories/updateDocumentRepository";
import { deleteDocumentRepository } from "@schornio/aibox-database/documentRepositories/deleteDocumentRepository";
import { documentRepositorySchema } from "@schornio/aibox-database/documentRepositories/_schema";
import { getTranscribers } from "@schornio/aibox-database/transcriber/getTranscribers";
import { getTranscriberById } from "@schornio/aibox-database/transcriber/getTranscriberById";
import { createTranscriber } from "@schornio/aibox-database/transcriber/createTranscriber";
import { updateTranscriber } from "@schornio/aibox-database/transcriber/updateTranscriber";
import { deleteTranscriber } from "@schornio/aibox-database/transcriber/deleteTranscriber";
import { transcriberSchema } from "@schornio/aibox-database/transcriber/_schemas";
import { getAIModels } from "@schornio/aibox-database/aiModel/getAIModels";
import { createWorkspace } from "@schornio/aibox-database/workspace/createWorkspace";
import { getUsers } from "@schornio/aibox-database/user/getUsers";
import { requireDatabaseMounts } from "@schornio/aibox-database/agent/requireDatabaseMounts";
import { addStorageTools } from "./storageTools.ts";

export function createPlatformTools(
  context: PlatformContext,
  selectedTool?: string,
) {
  const registry = platformRegistry(context, selectedTool);
  addAutomationTools(context, registry);
  if (!context.hasDatabaseMounts) addDatabaseTools(context, registry);
  addXRAGTools(context, registry);
  const { add, workspace } = registry;
  const { supabase, supabaseServiceRole } = context;
  const id = z.object({ id: z.string().min(1) });
  const empty = z.object({});
  add(
    "platform_workspaces_list",
    "List workspaces accessible to the current user.",
    "user",
    true,
    empty,
    () => getWorkspaces({ supabase }),
  );
  add(
    "platform_agents_list",
    "List accessible agents and their configurations. Use agent IDs to start chats.",
    "user",
    true,
    empty,
    () => getAgents({ supabase }),
  );
  add(
    "platform_agent_get",
    "Read an accessible agent configuration.",
    "user",
    true,
    id,
    async ({ id }) => getAgentById(id, { supabase }),
  );
  add(
    "platform_repositories_list",
    "List accessible document repositories, workspace IDs and HTML preview settings. Use each repository's root-relative appUrl unchanged when linking to it. Use id for file tools and identifier for agent mounts. If htmlPreview is absent, folders do not open a preview automatically.",
    "user",
    true,
    empty,
    async () =>
      (await getDocumentRepositories({ supabase })).map((repository) => ({
        ...repository,
        appUrl: documentAppPath(repository.id),
      })),
  );
  add(
    "platform_transcribers_list",
    "List accessible transcriber configurations.",
    "user",
    true,
    empty,
    () => getTranscribers({ supabase }),
  );
  add(
    "platform_models_list",
    "List public model metadata. Global administrators may request external connection settings with includeConnectionDetails. Direct admin clients receive these by default. Credentials and HTTP headers are never returned.",
    "user",
    true,
    z.object({ includeConnectionDetails: z.boolean().optional() }),
    async ({ includeConnectionDetails }) => {
      const showConnection =
        includeConnectionDetails ??
        (context.claims === "admin" &&
          context.level === "admin" &&
          (!context.approvals || context.approvals.admin === "auto"));
      const includeUnavailable =
        context.level === "admin" && context.claims === "admin";
      return (
        await getAIModels({
          supabase,
          ...(includeUnavailable && { includeUnavailable }),
        })
      )
        .filter(
          (model) =>
            !("availability" in model.config) ||
            model.config.availability !== "missing",
        )
        .map((model) => {
          if (!isExternalAIModel(model)) return model;
          const { provider, modelId, baseUrl, region } = model.config;
          return {
            ...model,
            config: {
              ...(model.type === "external_llm_v1" && {
                contextSize: model.config.contextSize,
              }),
              ...(model.type === "external_embedding_v1" && {
                embeddingVectorSize: model.config.embeddingVectorSize,
              }),
              ...(showConnection && { provider, modelId, baseUrl, region }),
            },
          };
        });
    },
  );

  add(
    "platform_agent_create",
    "Create an agent with an optional workspace-unique globalId (defaults to its title), optionally cloning retained MCP credentials with copyFromAgentId. Keep source role/MCP IDs and URLs unchanged for credential copying. Null header values retain secrets server-side. Requires workspace administrator access to both source and target. Role toolDelegation enables handoffs of a single reply within the workspace or to any agent accessible to the chat user. For a role's databaseMounts omit tableId to include future tables, or specify individual tables with non-overlapping grants. Connections replace that role's platform database tools.",
    "workspace",
    false,
    createAgentInputSchema,
    async ({ agent, copyFromAgentId, globalId }) => {
      workspace("workspace", agent.workspaceId);
      let copyFrom;
      if (copyFromAgentId) {
        const source = await getAgentById(copyFromAgentId, { supabase });
        workspace("workspace", source.workspaceId);
        copyFrom = { agentId: source.id, workspaceId: source.workspaceId };
      }
      await requireDatabaseMounts(agent, { supabase });
      return createAgent(agent, { supabaseServiceRole, copyFrom, globalId });
    },
  );
  add(
    "platform_agent_update",
    "Update an agent, including role toolDelegation (active, scope workspace or user). Both saved and target workspaces require administrator access. Null MCP header values preserve credentials. A role's non-overlapping databaseMounts replace its platform database tools. Omit tableId to include all current and future tables.",
    "workspace",
    false,
    z.object({ agent: agentSchema }),
    async ({ agent }) => {
      const saved = await getAgentById(agent.id, { supabase });
      workspace("workspace", saved.workspaceId);
      workspace("workspace", agent.workspaceId);
      await requireDatabaseMounts(agent, { supabase });
      await updateAgent(agent, {
        supabaseServiceRole,
        expectedWorkspaceId: saved.workspaceId,
      });
      return { id: agent.id };
    },
  );
  add(
    "platform_agent_delete",
    "Permanently delete an agent.",
    "workspace",
    false,
    id,
    async ({ id }) => {
      workspace(
        "workspace",
        (await getAgentById(id, { supabase })).workspaceId,
      );
      await deleteAgent(id, { supabase });
      return { id };
    },
  );
  add(
    "platform_repository_create",
    "Create a document repository in an administered workspace. Use the returned documentRepositoryId for file tools and the returned appUrl unchanged for links. Optional htmlPreview.autoOpen shows the first matching file in each folder. Supply startFiles in priority order as distinct, case-sensitive .html or .htm filenames without paths.",
    "workspace",
    false,
    z.object({ repository: documentRepositorySchema }),
    async ({ repository }) => {
      workspace("workspace", repository.workspaceId);
      const { documentRepositoryId } = await createDocumentRepository(
        repository,
        { supabase },
      );
      return {
        appUrl: documentAppPath(documentRepositoryId),
        documentRepositoryId,
      };
    },
  );
  add(
    "platform_repository_update",
    "Replace a document repository configuration in authorized source and target workspaces. Use the returned appUrl unchanged for links. Preserve htmlPreview unless changing it. autoOpen shows the first match in startFiles, an ordered list of distinct, case-sensitive .html or .htm filenames without paths.",
    "workspace",
    false,
    z.object({ repository: documentRepositorySchema }),
    async ({ repository }) => {
      workspace(
        "workspace",
        (await getDocumentRepositoryById(repository.id, { supabase }))
          .workspaceId,
      );
      workspace("workspace", repository.workspaceId);
      await updateDocumentRepository(repository, { supabase });
      return { appUrl: documentAppPath(repository.id), id: repository.id };
    },
  );
  add(
    "platform_repository_delete",
    "Delete a document repository.",
    "workspace",
    false,
    id,
    async ({ id }) => {
      workspace(
        "workspace",
        (await getDocumentRepositoryById(id, { supabase })).workspaceId,
      );
      await deleteDocumentRepository(id, { supabase });
      return { id };
    },
  );
  add(
    "platform_transcriber_create",
    "Create a transcriber in an administered workspace.",
    "workspace",
    false,
    z.object({ transcriber: transcriberSchema }),
    async ({ transcriber }) => {
      workspace("workspace", transcriber.workspaceId);
      await createTranscriber(transcriber, { supabase });
      return { id: transcriber.id };
    },
  );
  add(
    "platform_transcriber_update",
    "Update a transcriber; authorize both source and target workspace.",
    "workspace",
    false,
    z.object({ transcriber: transcriberSchema }),
    async ({ transcriber }) => {
      workspace(
        "workspace",
        (await getTranscriberById(transcriber.id, { supabase })).workspaceId,
      );
      workspace("workspace", transcriber.workspaceId);
      await updateTranscriber(transcriber, { supabase });
      return { id: transcriber.id };
    },
  );
  add(
    "platform_transcriber_delete",
    "Delete a transcriber.",
    "workspace",
    false,
    id,
    async ({ id }) => {
      workspace(
        "workspace",
        (await getTranscriberById(id, { supabase })).workspaceId,
      );
      await deleteTranscriber(id, { supabase });
      return { id };
    },
  );
  add(
    "platform_workspace_update",
    "Update workspace name and description.",
    "workspace",
    false,
    z.object({
      workspaceId: z.string().min(1),
      name: z.string(),
      description: z.string(),
    }),
    async ({ workspaceId, ...input }) => {
      workspace("workspace", workspaceId);
      await updateWorkspaceDescription(workspaceId, input, {
        supabaseServiceRole,
      });
      return { workspaceId };
    },
  );
  add(
    "platform_workspace_documentation_update",
    "Update workspace documentation.",
    "workspace",
    false,
    z.object({ workspaceId: z.string().min(1), documentation: z.string() }),
    async ({ workspaceId, documentation }) => {
      workspace("workspace", workspaceId);
      await updateWorkspaceDocumentation(
        workspaceId,
        { documentation },
        { supabaseServiceRole },
      );
      return { workspaceId };
    },
  );
  add(
    "platform_workspace_create",
    "Create a workspace; global administrator required.",
    "admin",
    false,
    z.object({ name: z.string().min(1), description: z.string() }),
    (input) => createWorkspace(input, { supabaseServiceRole }),
  );
  add(
    "platform_users_list",
    "List user profiles; global administrator required.",
    "admin",
    true,
    empty,
    () => getUsers({ supabaseServiceRole }),
  );
  add(
    "platform_user_permission_update",
    "Assign or remove a user's workspace role; global administrator required.",
    "admin",
    false,
    z.object({
      userId: z.uuid(),
      workspaceId: z.string().min(1),
      role: z.enum(["user", "editor", "workspace-admin", "none"]),
    }),
    async (input) => {
      await updateUserPermission(input, { supabaseServiceRole });
      return { userId: input.userId, workspaceId: input.workspaceId };
    },
  );
  add(
    "platform_calculate",
    calculatorDescription,
    "user",
    true,
    calculatorInputSchema,
    async ({ expression }) => ({ expression, result: calculate(expression) }),
  );
  add(
    "platform_current_date_time",
    "Read the current date and time in an optional IANA time zone (default UTC).",
    "user",
    true,
    z.object({ timeZone: z.string().max(100).optional() }),
    async ({ timeZone }) => currentDateTime(timeZone),
  );
  addStorageTools(context, registry);
  addChatTools(context, registry);
  addAdminTools(context, registry);
  addSettingsTools(context, registry);
  addProfileTools(context, registry);
  addWorkflowTools(context, registry);
  addMonitoringTools(context, registry);
  return registry.tools;
}
