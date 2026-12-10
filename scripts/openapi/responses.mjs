// Public wire shapes. Heterogeneous chat parts and provider-specific metadata keep their own fields.
import { z } from "zod";
import { machineReportSchema } from "../../packages/realtime/src/documents/services/_schema.ts";
import { themeSchema } from "../../packages/database/src/config/theme.ts";
import { transcriptionSchema } from "../../packages/database/src/storage/_schemas.ts";

const str = { type: "string" },
  num = { type: "number" },
  bool = { type: "boolean" },
  obj = { type: "object" };
const uri = { type: "string", format: "uri" },
  date = { type: "string", format: "date-time" };
const nullable = (schema) => ({ anyOf: [schema, { type: "null" }] });
const array = (items) => ({ type: "array", items });
const ref = (name) => ({ $ref: "#/components/schemas/" + name });
const object = (properties, optional = []) => ({
  type: "object",
  properties,
  required: Object.keys(properties).filter((key) => !optional.includes(key)),
});
const field = (key, schema = str) => object({ [key]: schema });
const enumeration = (...values) => ({ type: "string", enum: values });
const jsonSchema = (schema) => {
  const { $schema, ...value } = z.toJSONSchema(schema, { io: "input" });
  return value;
};

export function responseContracts(catalog) {
  const input = (name) =>
    catalog.find((tool) => tool.name === "platform_" + name).inputSchema;
  const property = (name, key) => input(name).properties[key];
  const schemas = {
    Agent: property("agent_update", "agent"),
    Repository: property("repository_update", "repository"),
    Transcriber: property("transcriber_update", "transcriber"),
    Workspace: object(
      {
        id: str,
        name: str,
        description: str,
        createdAt: date,
        autoJoin: bool,
        documentation: str,
        samlMappingEditor: str,
        samlMappingUser: str,
        samlMappingWorkspaceAdmin: str,
      },
      [
        "documentation",
        "samlMappingEditor",
        "samlMappingUser",
        "samlMappingWorkspaceAdmin",
      ],
    ),
    Profile: object(
      {
        id: str,
        signInMethod: enumeration("email", "sso"),
        email: str,
        firstName: str,
        lastName: str,
        name: str,
        avatarUrl: str,
        ownAvatarUrl: str,
        lastSignInAt: date,
      },
      [
        "email",
        "firstName",
        "lastName",
        "name",
        "avatarUrl",
        "ownAvatarUrl",
        "lastSignInAt",
      ],
    ),
    Storage: property("files_list", "storage"),
    StorageObject: object(
      {
        name: str,
        path: str,
        file: bool,
        folder: bool,
        createdAtISO: date,
        updatedAtISO: date,
        size: num,
        type: str,
        readableContent: {},
      },
      [
        "file",
        "folder",
        "createdAtISO",
        "updatedAtISO",
        "size",
        "type",
        "readableContent",
      ],
    ),
    Transcription: jsonSchema(transcriptionSchema),
    Theme: jsonSchema(themeSchema),
    Automation: {
      allOf: [
        input("automation_save"),
        object({ id: str, createdAt: date, nextRunAt: nullable(date) }),
      ],
    },
    ChatSnapshot: object({
      messages: array(
        object(
          {
            id: str,
            role: enumeration("system", "assistant", "user"),
            parts: array(field("type")),
            metadata: obj,
          },
          ["metadata"],
        ),
      ),
      state: obj,
    }),
    Activity: object(
      {
        id: str,
        label: str,
        pinned: bool,
        labelUserInput: bool,
        state: enumeration("idle", "running", "success", "error"),
        createdAtISO: date,
        updatedAtISO: date,
        content: field("type"),
        deleteAtISO: date,
        stateTimeoutISO: date,
      },
      ["content", "deleteAtISO", "stateTimeoutISO"],
    ),
    Machine: {
      allOf: [
        jsonSchema(machineReportSchema),
        object({ id: str, receivedAt: date }),
      ],
    },
    Processing: object({ status: str, taskId: str }, ["taskId"]),
    Error: field("error"),
  };
  const id = field("id"),
    workspaceId = field("workspaceId"),
    userId = field("userId"),
    saved = field("saved", bool);
  const empty = { type: "object", maxProperties: 0 };
  const exportResult = object({ name: str, url: uri });
  const imported = object({
    workspaceId: nullable(str),
    documentFileCount: num,
    publications: array(str),
    imported: array(object({ kind: str, originId: str, localId: str })),
  });
  const searchHit = object({
    digest: nullable(str),
    digestOffset: num,
    file: ref("StorageObject"),
  });
  const avatar = nullable(object({ url: uri, expiresIn: num }, ["expiresIn"]));
  const contracts = {
    workspaces_list: array(ref("Workspace")),
    workspace_get: ref("Workspace"),
    workspace_create: workspaceId,
    workspace_update: workspaceId,
    workspace_documentation_update: workspaceId,
    workspace_autojoin_update: workspaceId,
    workspace_sso_mapping_update: workspaceId,
    agents_list: array(ref("Agent")),
    agent_get: ref("Agent"),
    agent_create: field("agentId"),
    agent_update: id,
    agent_delete: id,
    repositories_list: array({
      allOf: [ref("Repository"), field("canUpload", bool)],
    }),
    repository_get: ref("Repository"),
    repository_create: field("documentRepositoryId"),
    repository_update: id,
    repository_delete: id,
    transcribers_list: array(ref("Transcriber")),
    transcriber_get: ref("Transcriber"),
    transcriber_create: id,
    transcriber_update: id,
    transcriber_delete: id,
    models_list: array(
      object({
        id: str,
        identifier: str,
        name: str,
        description: str,
        type: str,
        config: obj,
      }),
    ),
    model_create: id,
    model_connection_update: id,
    model_metadata_update: id,
    model_delete: id,
    models_discover: object({
      models: array(
        object({ id: str, name: str, contextSize: num }, ["contextSize"]),
      ),
      manual: bool,
    }),
    activities_list: array(ref("Activity")),
    activity_create: object({ activityId: str, storage: ref("Storage") }),
    activity_delete: field("activityId"),
    activity_update: field("activityId"),
    chat_read: ref("ChatSnapshot"),
    chat_send: object({
      activityId: str,
      agentId: str,
      messageId: str,
      status: str,
    }),
    chat_voice_send: object({ activityId: str, status: str }),
    chat_expiration_get: object({
      expiresAt: nullable(date),
      seconds: nullable(num),
    }),
    chat_retry: object({ agentId: str, activityId: str, status: str }),
    chat_abort: object({ agentId: str, activityId: str, status: str }),
    chat_drafts: array(object({ id: str, state: str, content: field("type") })),
    chat_draft_update: field("messageId"),
    chat_draft_files: field("messageId"),
    chat_submit_batch: field("status"),
    chat_tool_approval: field("status"),
    chat_file_select: object(
      { file: obj, copied: bool, processing: {}, error: str },
      ["file", "copied", "processing", "error"],
    ),
    chat_draft_state: object({
      messageId: str,
      state: enumeration("paused", "queued"),
    }),
    profile_avatar_download: avatar,
    user_avatar_download: avatar,
    storage_changes: array(
      object(
        {
          id: str,
          target: ref("StorageObject"),
          state: enumeration(
            "uploading",
            "processing",
            "created",
            "removed",
            "error",
          ),
          progress: num,
        },
        ["progress"],
      ),
    ),
    files_list: array(ref("StorageObject")),
    file_inspect: ref("StorageObject"),
    file_read: {
      anyOf: [
        object({ type: { const: "mdc" }, current: str, versions: array(obj) }),
        {
          allOf: [ref("Transcription"), field("type", { const: "transcript" })],
        },
        field("status", { const: "content_unavailable" }),
      ],
    },
    documents_search: object({
      documentsByKeywords: array(searchHit),
      documentsBySemantic: array(searchHit),
    }),
    file_write: object(
      { status: str, file: ref("StorageObject"), indexQueued: bool },
      ["file", "indexQueued"],
    ),
    file_transfer: object({
      file: ref("StorageObject"),
      storage: ref("Storage"),
      processing: str,
    }),
    folder_create: field("path"),
    file_delete: field("path"),
    file_process: ref("Processing"),
    file_upload: object({ path: str, processing: ref("Processing") }),
    file_upload_url: field("url", uri),
    file_download: object({ url: uri, expiresIn: num }),
    transcription_segment_update: object(
      { status: str, transcription: ref("Transcription") },
      ["transcription"],
    ),
    automations_list: array(ref("Automation")),
    automation_get: ref("Automation"),
    automation_save: id,
    automation_delete: id,
    automation_run: id,
    automation_runs: array(
      object({
        id: str,
        activity_id: str,
        state: str,
        event: {},
        error_code: nullable(str),
        created_at: date,
        finished_at: nullable(date),
      }),
    ),
    permissions_get: object({
      claims: {
        anyOf: [
          { const: "admin" },
          array(object({ organization_id: str, role: str })),
        ],
      },
      accessLevel: str,
    }),
    profile_get: ref("Profile"),
    profile_name_update: userId,
    profile_avatar_update: saved,
    profile_password_reset: saved,
    favorites_get: input("favorites_update"),
    favorites_update: saved,
    view_preferences_get: {
      description:
        "Stored JSON view preferences, or an empty object for a new view.",
    },
    view_preferences_update: saved,
    personal_mcp_connections: array(field("server_url")),
    personal_mcp_disconnect: field("disconnected", bool),
    personal_mcp_grants: array(
      object({
        id: str,
        name: str,
        level: str,
        resource: uri,
        createdAt: date,
        expiresAt: nullable(date),
      }),
    ),
    personal_mcp_revoke: field("revoked", bool),
    asset_upload: object({ bucket: str, path: str, reference: str }),
    asset_upload_url: object({
      bucket: str,
      path: str,
      signedUrl: uri,
      token: str,
    }),
    appearance_get: object(
      {
        theme: ref("Theme"),
        welcomeMessage: { type: "object", additionalProperties: str },
        defaultModel: object({ modelIdentifier: str, version: str }),
      },
      ["welcomeMessage", "defaultModel"],
    ),
    theme_get: object(
      {
        theme: nullable(str),
        welcomeMessage: nullable(str),
        accessMessage: nullable(str),
      },
      ["theme", "welcomeMessage", "accessMessage"],
    ),
    theme_update: saved,
    connections_list: array(
      object({
        id: str,
        name: str,
        kind: str,
        client_id: nullable(str),
        issuer: nullable(str),
        market: nullable(str),
      }),
    ),
    connection_save: id,
    connection_delete: id,
    sso_get: object({
      id: str,
      domains: array(str),
      saml: obj,
      created_at: date,
      updated_at: date,
      disabled: nullable(bool),
    }),
    sso_create: saved,
    sso_mapping_update: saved,
    sso_delete: field("deleted", bool),
    sso_metadata: object({ configured: bool, xml: str }, ["xml"]),
    users_list: array(ref("Profile")),
    user_get: object({
      profile: ref("Profile"),
      isAdmin: bool,
      workspaces: array({ allOf: [ref("Workspace"), field("userRole")] }),
    }),
    workspace_users: array({
      allOf: [
        ref("Profile"),
        object({ workspaceRole: str }, ["workspaceRole"]),
      ],
    }),
    user_create: object({ expires: date, passwordResetKey: str, userId: str }),
    user_name_update: userId,
    user_avatar_update: userId,
    user_admin_update: userId,
    user_permission_update: object({ userId: str, workspaceId: str }),
    user_reset_key: object({ expires: date, passwordResetKey: str }),
    user_access_message: object({
      email: str,
      resetUrl: uri,
      subject: str,
      body: str,
    }),
    services_status: array(ref("Machine")),
    tasks_list: array(object({ id: str, type: str, state: str })),
    artifacts_list: object({
      artifacts: array(
        object({ id: str, name: str, size: num, createdAt: date, xrag: obj }),
      ),
      nextOffset: nullable(num),
    }),
    artifact_delete: id,
    artifact_publish: id,
    artifact_publication_get: object({
      id: str,
      state: str,
      artifactId: nullable(str),
    }),
    xrag_transfer_list: array(
      object({
        id: str,
        path: str,
        name: str,
        createdAt: date,
        size: nullable(num),
      }),
    ),
    xrag_transfer_delete: empty,
    xrag_import_status: nullable(
      enumeration(
        "inspecting",
        "inspection_failed",
        "ready",
        "preparing",
        "applying",
        "rolling_back",
        "committed",
        "rolled_back",
      ),
    ),
    xrag_upload_url: object({
      path: str,
      token: str,
      url: uri,
      resumable: object({
        endpoint: uri,
        chunkSize: num,
        headers: field("x-signature"),
        metadata: object({
          bucketName: str,
          objectName: str,
          contentType: str,
        }),
      }),
    }),
    xrag_export: object({ name: str, path: str, url: uri, size: num }),
    xrag_inspect: {
      anyOf: [
        field("uploadId"),
        object({
          digest: str,
          isCollection: bool,
          entries: array(
            object({
              archiveId: str,
              kind: str,
              name: str,
              description: str,
              size: num,
              needsWorkspace: bool,
            }),
          ),
        }),
      ],
    },
    xrag_preview: object({
      digest: str,
      externalModels: array(
        object({
          sourceIdentifier: str,
          provider: nullable(str),
          modelId: str,
          candidates: array(object({ name: str, identifier: str })),
          selectedIdentifier: nullable(str),
        }),
      ),
      entries: array(
        object({
          id: str,
          kind: str,
          name: str,
          size: num,
          revision: nullable(str),
        }),
      ),
    }),
    xrag_import: imported,
    xrag_import_admin: imported,
    xrag_identity_get: field("globalId"),
    xrag_identity_set: field("globalId"),
    xrag_saved_package_list: array(
      object({
        id: str,
        name: str,
        xrag_package_items: array(
          object({ kind: str, resource_id: str, name: str }),
        ),
      }),
    ),
    xrag_saved_package_create: id,
    xrag_saved_package_add: empty,
    xrag_saved_package_remove: empty,
    xrag_saved_package_delete: empty,
    xrag_saved_package_export: field("jobId"),
    xrag_export_jobs: array(
      object({
        id: str,
        package_id: nullable(str),
        name: str,
        state: str,
        attempts: num,
        bytes_uploaded: num,
        total_bytes: nullable(num),
        created_at: date,
        updated_at: date,
      }),
    ),
    xrag_export_cancel: empty,
    xrag_export_delete: empty,
    xrag_export_download: exportResult,
    xrag_related_objects: array(object({ kind: str, id: str, name: str })),
    calculate: object({ expression: str, result: num }),
    current_date_time: object({
      iso: date,
      timeZone: str,
      local: str,
      unixMilliseconds: num,
    }),
  };
  contracts.chat_expiration_set = contracts.chat_expiration_get;
  for (const name of [
    "file_write",
    "file_transfer",
    "folder_create",
    "file_delete",
    "file_process",
    "file_upload",
    "file_upload_url",
    "transcription_segment_update",
  ])
    contracts["activity_" + name] = contracts[name];
  return { schemas, contracts };
}
