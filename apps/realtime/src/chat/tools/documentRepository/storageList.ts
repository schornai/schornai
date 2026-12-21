/* eslint-disable sort-keys */

import {
  THIS_CONVERSATION_MOUNT,
  agentToStoragePath,
} from "@schornio/aibox-package-database/storage/_utils/agentToStoragePath";
import {
  documentLink,
  documentLinkHint,
} from "@schornio/aibox-realtime/tools/documentLink";
import type { Agent } from "@schornio/aibox-database/agent/_types";
import type { DocumentRepository } from "@schornio/aibox-database/documentRepositories/_types";
import { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import type { ToolStorageList } from "@schornio/aibox-database/chat/_types";
import { list } from "@schornio/aibox-package-database/storage/list";
import { resolvePath } from "@schornio/aibox-package-utils/resolvePath";
import { tool } from "ai";
import { tryAsync } from "@schornio/aibox-package-utils/tryAsync";
import { z } from "zod/mini";

export function storageListTool(
  activityId: string,
  agentId: string,
  mounts: Agent["roles"][number]["documentRepositoryMounts"],
  mountedDocumentRepositories: DocumentRepository[],
  { supabase }: { supabase: SupabaseClient },
) {
  return tool({
    description:
      "Lists the contents (files and subdirectories) of a directory at the specified path. " +
      "Use path for tool calls. " +
      documentLinkHint,
    async execute(
      { path: pathInput }: ToolStorageList["input"],
      { abortSignal },
    ): Promise<ToolStorageList["output"]> {
      const path = resolvePath(pathInput);

      const resolveMount = (path: string) =>
        agentToStoragePath({
          activityId,
          agentId,
          mountedDocumentRepositories,
          mounts,
          path,
        });

      const storagePath = resolveMount(path);
      if (storagePath) {
        const { data } = await tryAsync(() =>
          list(
            storagePath.path,
            new StorageSession({
              storage: storagePath.storage,
              supabaseStorage: supabase.storage,
              abortSignal,
            }),
          ),
        );

        if (data) {
          return {
            ok: true,
            ...documentLink(storagePath.storage, storagePath.path),
            content: data.map((storageObject) => ({
              ...storageObject,
              ...documentLink(storagePath.storage, storageObject.path),
              path: `${path}/${storageObject.name}`,
            })),
            storage: storagePath.storage,
            storageParent: {
              folder: true,
              name: storagePath.path.split("/").at(-1) ?? "",
              path: storagePath.path,
            },
          };
        }
      }

      // Only a concrete mount can link to a repository. The virtual root and
      // this_conversation have no repository URL.
      const systemFolders = mounts.flatMap((mount) => {
        const mountPath = resolvePath(mount.mount);
        const parts = mountPath.split("/");
        const name = parts.pop();
        if (!name || parts.join("/") !== path) return [];
        const target = resolveMount(mountPath);
        return [
          {
            folder: true as const,
            name,
            path: mountPath,
            ...(target && documentLink(target.storage, target.path)),
          },
        ];
      });
      if (!path) {
        systemFolders.push({
          folder: true,
          name: THIS_CONVERSATION_MOUNT,
          path: THIS_CONVERSATION_MOUNT,
        });
      }
      if (systemFolders.length > 0) {
        return { ok: true, content: systemFolders };
      }

      return {
        ok: false,
        error:
          "Directory not found at the specified path or you do not have permission to access it. Please check the path and try again.",
      };
    },
    inputSchema: z.object({
      path: z
        .string()
        .check(
          z.describe(
            "The unique identifier/path of the directory content to be listed.",
          ),
        ),
    }),
  });
}
