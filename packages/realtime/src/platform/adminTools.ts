import {
  deleteUser,
  deleteWorkspace,
  toggleAdmin,
  updateWorkspaceAutoJoin,
  updateWorkspaceSSOMapping,
} from "../documents/database/accessChanges.ts";
import { connectionInputSchema } from "@schornio/aibox-database/connections/connectionInputSchema";
import { getLocalModelStatus } from "@schornio/aibox-database/aiModel/getLocalModelStatus";
import { getModelUsage } from "@schornio/aibox-database/aiModel/getModelUsage";
import { manageLocalModels } from "../server/manageLocalModels.ts";
import { saveConnectionSettings } from "@schornio/aibox-database/connections/saveConnectionSettings";
import { listArtifacts } from "@schornio/aibox-database/xrag/listArtifacts";
import { publishArtifact } from "@schornio/aibox-database/xrag/publishArtifact";
import { getArtifactPublication } from "@schornio/aibox-database/xrag/getArtifactPublication";
import { z } from "zod";
import type { PlatformContext, platformRegistry } from "./registry.ts";
import { externalModelInputSchema } from "@schornio/aibox-database/aiModel/externalModelInputSchema";
import { createExternalAIModel } from "@schornio/aibox-database/aiModel/createExternalAIModel";
import { updateExternalAIModel } from "@schornio/aibox-database/aiModel/updateExternalAIModel";
import { updateAIModelMetadata } from "@schornio/aibox-database/aiModel/updateAIModelMetadata";
import { deleteAIModel } from "@schornio/aibox-database/aiModel/deleteAIModel";
import { updateUserProfileName } from "@schornio/aibox-database/user/updateUserProfileName";
import { listConnections } from "@schornio/aibox-database/connections/listConnections";
import { deleteConnection } from "@schornio/aibox-database/connections/deleteConnection";

export function addAdminTools(
  context: PlatformContext,
  registry: ReturnType<typeof platformRegistry>,
) {
  const { add } = registry;
  const { supabaseServiceRole } = context;
  const options = { supabase: supabaseServiceRole };
  add(
    "platform_model_create",
    "Register an external language, embedding or transcription model. Embedding models require embeddingVectorSize. API keys are write-only and never returned.",
    "admin",
    false,
    externalModelInputSchema,
    async (input) => {
      if (input.provider !== "openai-compatible" && !input.apiKey)
        throw new Error("MODEL_API_KEY_REQUIRED");
      return { id: await createExternalAIModel(input, options) };
    },
  );
  add(
    "platform_model_connection_update",
    "Update an external model connection using its registered modelType and, for embeddings, its original embeddingVectorSize. Empty API key retains its existing secret.",
    "admin",
    false,
    externalModelInputSchema.safeExtend({ id: z.string().min(1) }),
    async (input) => {
      await updateExternalAIModel(input, options);
      return { id: input.id };
    },
  );
  add(
    "platform_model_metadata_update",
    "Update model name and description.",
    "admin",
    false,
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      description: z.string(),
    }),
    async (input) => ({ id: await updateAIModelMetadata(input, options) }),
  );
  add(
    "platform_local_models_refresh",
    "Refresh the configured local runtime inventory and worker capabilities. Does not download models.",
    "admin",
    false,
    z.strictObject({}),
    async () => {
      await manageLocalModels({ action: "refresh-local-models" }, context);
      return getLocalModelStatus(options);
    },
  );
  add(
    "platform_local_model_usage",
    "List agent and document index names affected by removing this Ollama model. Check before asking for deletion confirmation.",
    "admin",
    true,
    z.strictObject({ id: z.string().min(1) }),
    ({ id }) => getModelUsage(id, options),
  );
  add(
    "platform_local_model_delete",
    "Permanently remove this model tag from the connected Ollama installation, shared with other apps. Confirm the model and affected resources first. Requires its current id and config.digest from platform_models_list.",
    "admin",
    false,
    z.strictObject({
      confirm: z.literal(true),
      digest: z.string().min(1),
      id: z.string().min(1),
    }),
    async ({ id, digest }) => {
      await manageLocalModels(
        { action: "delete-local-model", digest, id },
        context,
      );
      return { id };
    },
  );
  add(
    "platform_model_delete",
    "Remove an external or MLX model registry entry. Ollama requires platform_local_model_delete.",
    "admin",
    false,
    z.object({ id: z.string().min(1) }),
    async ({ id }) => {
      await deleteAIModel(id, options);
      return { id };
    },
  );
  add(
    "platform_workspace_delete",
    "Permanently delete a workspace and all its contents, including everyone's chats and transcriptions. Wait for any XRAG import to finish. Set confirmDeletion to true only after explicit confirmation.",
    "admin",
    false,
    z.object({
      workspaceId: z.string().min(1),
      confirmDeletion: z.literal(true),
    }),
    async ({ workspaceId }) => {
      await deleteWorkspace(workspaceId, {
        actorId: context.userId,
        supabaseServiceRole,
      });
      return { workspaceId };
    },
  );
  add(
    "platform_workspace_autojoin_update",
    "Set automatic membership for a workspace. Global administrator required.",
    "admin",
    false,
    z.object({ workspaceId: z.string().min(1), autoJoin: z.boolean() }),
    async ({ workspaceId, autoJoin }) => {
      await updateWorkspaceAutoJoin(
        workspaceId,
        { autoJoin },
        { supabaseServiceRole },
      );
      return { workspaceId };
    },
  );
  add(
    "platform_workspace_sso_mapping_update",
    "Set trusted SAML group mappings for workspace roles. Global administrator required.",
    "admin",
    false,
    z.object({
      workspaceId: z.string().min(1),
      samlMappingUser: z.string().optional(),
      samlMappingEditor: z.string().optional(),
      samlMappingWorkspaceAdmin: z.string().optional(),
    }),
    async ({ workspaceId, ...input }) => {
      await updateWorkspaceSSOMapping(workspaceId, input, {
        supabaseServiceRole,
      });
      return { workspaceId };
    },
  );
  add(
    "platform_user_delete",
    "Permanently delete another user's account and private activities. Shared activities and workspace resources remain. Set confirmDeletion to true only after explicit confirmation.",
    "admin",
    false,
    z.object({ userId: z.uuid(), confirmDeletion: z.literal(true) }),
    async ({ userId }) => {
      await deleteUser(userId, {
        actorId: context.userId,
        supabaseServiceRole,
      });
      return { userId };
    },
  );
  add(
    "platform_user_admin_update",
    "Promote or demote an email user's global administrator role. SSO roles remain provider-managed.",
    "admin",
    false,
    z.object({
      userId: z.uuid(),
      operation: z.enum(["promoteToAdmin", "demoteFromAdmin"]),
    }),
    async ({ userId, operation }) => {
      await toggleAdmin(operation, userId, { supabaseServiceRole });
      return { userId };
    },
  );
  add(
    "platform_user_name_update",
    "Update a user's first and last name.",
    "admin",
    false,
    z.object({ userId: z.uuid(), firstName: z.string(), lastName: z.string() }),
    async ({ userId, ...input }) => {
      await updateUserProfileName(userId, input, { supabaseServiceRole });
      return { userId };
    },
  );
  add(
    "platform_connections_list",
    "List shared provider connection metadata without credentials.",
    "admin",
    true,
    z.object({}),
    () => listConnections(options),
  );
  add(
    "platform_connection_delete",
    "Delete a shared provider connection.",
    "admin",
    false,
    z.object({ id: z.uuid() }),
    async ({ id }) => {
      await deleteConnection(id, options);
      return { id };
    },
  );
  add(
    "platform_connection_save",
    "Create or edit a shared OAuth, Brave or Staan connection. Secrets are write-only. OAuth apps require an explicit issuer URL. Client ID, secret and a configured issuer cannot change; a missing legacy issuer may be supplied once.",
    "admin",
    false,
    connectionInputSchema,
    (input) => saveConnectionSettings(input, options),
  );
  add(
    "platform_artifacts_list",
    "List published artifacts with pagination.",
    "admin",
    true,
    z.object({ offset: z.number().int().min(0).default(0) }),
    ({ offset }) => listArtifacts(offset, options),
  );
  add(
    "platform_artifact_publish",
    "Queue validation/publication of an uploaded XRAG package. Returns a publication job ID, not an artifact ID. Check platform_artifact_publication_get for completion.",
    "admin",
    false,
    z.object({
      actionFileName: z
        .string()
        .min(1)
        .max(310)
        .regex(/^(?:uploads\/[0-9a-f-]{36}\/)?[^/\\]+$/i)
        .refine((value) => value !== "." && value !== ".."),
    }),
    async ({ actionFileName }) => {
      return { id: await publishArtifact(actionFileName, options) };
    },
  );
  add(
    "platform_artifact_publication_get",
    "Read a publication job: queued, processing, published or error. Published jobs include the artifact digest; this does not confirm installation on machines.",
    "admin",
    true,
    z.object({ id: z.uuid() }),
    ({ id }) => getArtifactPublication(id, options),
  );
}
