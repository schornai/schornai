/** Stable HTTP resource names. The platform registry owns validation and authorization. */
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Location = "repository" | "chat" | "transcription";
export type RestRoute = {
  method: Method;
  path: string;
  operation: string;
  status?: number;
  location?: Location;
  /** PUT accepts the resource itself and takes its id from the URL. */
  entity?: "agent" | "repository" | "transcriber";
};

function route(
  method: Method,
  path: string,
  operation: string,
  options?: Partial<Pick<RestRoute, "status" | "entity" | "location">>,
): RestRoute {
  return { method, path, operation: "platform_" + operation, ...options };
}

const chat = "agents/:agentId/chats/:activityId";
const storageRoots: [string, Location][] = [
  ["repositories/:repositoryId", "repository"],
  [chat, "chat"],
  ["transcribers/:transcriberId/transcriptions/:activityId", "transcription"],
];

export const restRoutes: RestRoute[] = [
  route("GET", "workspaces", "workspaces_list"),
  route("POST", "workspaces", "workspace_create", { status: 201 }),
  route("GET", "workspaces/:workspaceId", "workspace_get"),
  route("PATCH", "workspaces/:workspaceId", "workspace_update"),
  route(
    "PUT",
    "workspaces/:workspaceId/documentation",
    "workspace_documentation_update",
  ),
  route(
    "PUT",
    "workspaces/:workspaceId/auto-join",
    "workspace_autojoin_update",
  ),
  route(
    "PUT",
    "workspaces/:workspaceId/sso-mapping",
    "workspace_sso_mapping_update",
  ),
  route("GET", "workspaces/:workspaceId/users", "workspace_users"),
  route(
    "PUT",
    "workspaces/:workspaceId/users/:userId/permission",
    "user_permission_update",
  ),
  route("GET", "agents", "agents_list"),
  route("POST", "agents", "agent_create", { status: 201 }),
  route("GET", "agents/:id", "agent_get"),
  route("PUT", "agents/:id", "agent_update", { entity: "agent" }),
  route("DELETE", "agents/:id", "agent_delete"),
  route("GET", "repositories", "repositories_list"),
  route("POST", "repositories", "repository_create", { status: 201 }),
  route("GET", "repositories/:id", "repository_get"),
  route("PUT", "repositories/:id", "repository_update", {
    entity: "repository",
  }),
  route("DELETE", "repositories/:id", "repository_delete"),
  route("POST", "repositories/:repositoryId/search", "documents_search"),
  route("GET", "transcribers", "transcribers_list"),
  route("POST", "transcribers", "transcriber_create", { status: 201 }),
  route("GET", "transcribers/:id", "transcriber_get"),
  route("PUT", "transcribers/:id", "transcriber_update", {
    entity: "transcriber",
  }),
  route("DELETE", "transcribers/:id", "transcriber_delete"),

  route("GET", "activities", "activities_list"),
  route("POST", "activities", "activity_create", { status: 201 }),
  route("PATCH", "activities/:activityId", "activity_update"),
  route("DELETE", "activities/:activityId", "activity_delete"),
  route("POST", "agents/:agentId/chats", "chat_send", { status: 202 }),
  route("GET", chat, "chat_read"),
  { method: "GET", path: chat + "/events", operation: "chatEvents" },
  route("GET", chat + "/expiration", "chat_expiration_get"),
  route("PUT", chat + "/expiration", "chat_expiration_set"),
  route("POST", chat + "/messages", "chat_send", { status: 202 }),
  route("POST", chat + "/voice-messages", "chat_voice_send", { status: 202 }),
  route("POST", chat + "/abort", "chat_abort"),
  route("POST", chat + "/retry", "chat_retry", { status: 202 }),
  route("GET", chat + "/drafts", "chat_drafts"),
  route("POST", chat + "/drafts", "chat_draft_update", { status: 201 }),
  route("PATCH", chat + "/drafts/:messageId", "chat_draft_update"),
  route("PUT", chat + "/drafts/:messageId/state", "chat_draft_state"),
  route("PUT", chat + "/drafts/:messageId/files", "chat_draft_files"),
  route("POST", chat + "/submissions", "chat_submit_batch", { status: 202 }),
  route("PUT", chat + "/approvals/:approvalId", "chat_tool_approval", {
    status: 202,
  }),
  route("POST", chat + "/file-selections", "chat_file_select"),

  route("POST", "file-transfers", "file_transfer"),
  route("POST", "activity-file-transfers", "activity_file_transfer"),
  route("POST", "assets", "asset_upload", { status: 201 }),
  route("POST", "assets/uploads", "asset_upload_url", { status: 201 }),
  route("GET", "favorites", "favorites_get"),
  route("PUT", "favorites", "favorites_update"),
  route("GET", "me", "profile_get"),
  route("GET", "me/permissions", "permissions_get"),
  route("PUT", "me/name", "profile_name_update"),
  route("GET", "me/avatar", "profile_avatar_download"),
  route("PUT", "me/avatar", "profile_avatar_update"),
  route("POST", "password-resets", "profile_password_reset"),
  route("GET", "me/views/:id", "view_preferences_get"),
  route("PUT", "me/views/:id", "view_preferences_update"),
  route("GET", "me/connections", "personal_mcp_connections"),
  route("DELETE", "me/connections", "personal_mcp_disconnect"),
  route("GET", "me/grants", "personal_mcp_grants"),
  route("DELETE", "me/grants/:grantId", "personal_mcp_revoke"),

  route("GET", "automations", "automations_list"),
  route("POST", "automations", "automation_save"),
  route("GET", "automations/:id", "automation_get"),
  route("PUT", "automations/:id", "automation_save"),
  route("DELETE", "automations/:id", "automation_delete"),
  route("GET", "automations/:id/runs", "automation_runs"),
  route("POST", "automations/:id/runs", "automation_run", { status: 202 }),
  route("GET", "models", "models_list"),
  route("POST", "models", "model_create", { status: 201 }),
  route("PATCH", "models/:id", "model_metadata_update"),
  route("PUT", "models/:id/connection", "model_connection_update"),
  route("DELETE", "models/:id", "model_delete"),
  route("POST", "model-discovery", "models_discover"),
  route("GET", "users", "users_list"),
  route("POST", "users", "user_create", { status: 201 }),
  route("GET", "users/:userId", "user_get"),
  route("PUT", "users/:userId/name", "user_name_update"),
  route("GET", "users/:userId/avatar", "user_avatar_download"),
  route("PUT", "users/:userId/avatar", "user_avatar_update"),
  route("PUT", "users/:userId/admin", "user_admin_update"),
  route("POST", "users/:userId/reset-keys", "user_reset_key"),
  route("POST", "invitation-messages", "user_access_message"),
  route("GET", "connections", "connections_list"),
  route("POST", "connections", "connection_save"),
  route("PUT", "connections/:id", "connection_save"),
  route("DELETE", "connections/:id", "connection_delete"),
  route("GET", "appearance", "appearance_get"),
  route("GET", "settings/theme", "theme_get"),
  route("PUT", "settings/theme", "theme_update"),
  route("GET", "settings/sso", "sso_get"),
  route("POST", "settings/sso", "sso_create", { status: 201 }),
  route("DELETE", "settings/sso", "sso_delete"),
  route("PUT", "settings/sso/mapping", "sso_mapping_update"),
  route("GET", "settings/sso/metadata", "sso_metadata"),
  route("GET", "services", "services_status"),
  route("GET", "tasks", "tasks_list"),
  route("GET", "artifacts", "artifacts_list"),
  route("DELETE", "artifacts/:id", "artifact_delete"),
  route("POST", "artifact-publications", "artifact_publish", { status: 202 }),
  route("GET", "artifact-publications/:id", "artifact_publication_get"),

  route("GET", "xrag/transfers", "xrag_transfer_list"),
  route("DELETE", "xrag/transfers", "xrag_transfer_delete"),
  route("POST", "xrag/uploads", "xrag_upload_url", { status: 201 }),
  route("GET", "xrag/uploads/:uploadId/status", "xrag_import_status"),
  route("POST", "xrag/inspections", "xrag_inspect"),
  route("POST", "xrag/previews", "xrag_preview"),
  route("POST", "xrag/imports", "xrag_import"),
  route("POST", "xrag/admin-imports", "xrag_import_admin"),
  route("POST", "xrag/exports", "xrag_export"),
  route("POST", "xrag/identities/:kind/:id", "xrag_identity_get"),
  route("PUT", "xrag/identities/:kind/:id", "xrag_identity_set"),
  route("GET", "xrag/objects/:kind/:id/related", "xrag_related_objects"),
  route("GET", "xrag/packages", "xrag_saved_package_list"),
  route("POST", "xrag/packages", "xrag_saved_package_create", { status: 201 }),
  route("DELETE", "xrag/packages/:packageId", "xrag_saved_package_delete"),
  route("POST", "xrag/packages/:packageId/items", "xrag_saved_package_add"),
  route(
    "POST",
    "xrag/packages/:packageId/item-removals",
    "xrag_saved_package_remove",
  ),
  route(
    "POST",
    "xrag/packages/:packageId/exports",
    "xrag_saved_package_export",
    { status: 202 },
  ),
  route("GET", "xrag/export-jobs", "xrag_export_jobs"),
  route("DELETE", "xrag/export-jobs/:jobId", "xrag_export_delete"),
  route("POST", "xrag/export-jobs/:jobId/cancellation", "xrag_export_cancel"),
  route("GET", "xrag/export-jobs/:jobId/download", "xrag_export_download"),
  route("GET", "time", "current_date_time"),
  route("POST", "calculations", "calculate"),
];

for (const [prefix, location] of storageRoots) {
  const writer = location === "repository" ? "" : "activity_";
  restRoutes.push(
    route("GET", prefix + "/files", "files_list", { location }),
    route("GET", prefix + "/file-changes", "storage_changes", { location }),
    route("GET", prefix + "/file-info", "file_inspect", { location }),
    route("GET", prefix + "/file-content", "file_read", { location }),
    route("GET", prefix + "/downloads", "file_download", { location }),
    route("POST", prefix + "/uploads", writer + "file_upload_url", {
      location,
      status: 201,
    }),
    route("POST", prefix + "/files", writer + "file_upload", {
      location,
      status: 201,
    }),
    route("PUT", prefix + "/file-content", writer + "file_write", { location }),
    route("DELETE", prefix + "/files", writer + "file_delete", { location }),
    route("POST", prefix + "/folders", writer + "folder_create", {
      location,
      status: 201,
    }),
    route("POST", prefix + "/file-processing", writer + "file_process", {
      location,
    }),
    route(
      "PATCH",
      prefix + "/transcript-segments",
      writer + "transcription_segment_update",
      { location },
    ),
  );
}

export function matchRestRoute(segments: string[]) {
  return restRoutes.flatMap((route) => {
    const pattern = route.path.split("/");
    if (pattern.length !== segments.length) return [];
    const ids: Record<string, string> = {};
    for (const [i, part] of pattern.entries()) {
      const value = segments[i]!;
      if (part.startsWith(":")) {
        if (!value || value.length > 255 || /[\/\\\x00-\x1f]/.test(value))
          return [];
        ids[part.slice(1)] = value;
      } else if (part !== value) return [];
    }
    return [{ route, ids }];
  });
}

export function operationInput(
  route: RestRoute,
  ids: Record<string, string>,
  fields: Record<string, unknown>,
) {
  if (
    Object.keys(ids).some((key) => Object.hasOwn(fields, key)) ||
    (route.location && ("storage" in fields || "repositoryId" in fields))
  )
    throw new Error("INVALID_REQUEST");
  if (route.entity) return { [route.entity]: { ...fields, id: ids.id } };
  if (route.location === "chat" || route.location === "transcription")
    return {
      ...fields,
      storage: {
        ...ids,
        type: route.location === "chat" ? "activity" : "activity-transcription",
      },
    };
  return { ...fields, ...ids };
}
