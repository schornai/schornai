"use server";

import { z } from "zod/mini";
import { getAgentDatabases } from "@schornio/aibox-package-database/agent/getAgentDatabases";
import { getAgentById } from "@schornio/aibox-package-database/agent/getAgentById";
import { getDocumentRepositorityByIdentifiers } from "@schornio/aibox-package-database/documentRepositories/getDocumentRepositorityByIdentifiers";
import { getAgentInfoTranscriber } from "../../../../../_models/getAgentInfoTranscriber";
import { getAIModels } from "../../../../../_models/getAIModels";
import { getWorkspaceClaims } from "../../../../../_models/getWorkspaceClaims";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { serverActionClient } from "@/lib/serverActionClient";
import { hasPermission } from "@/lib/hasPermission";

// The chat needs icons and colors up front. Load the live configuration of
// just the selected agent on expansion, with the viewer's own permissions.
export const loadAgentInfo = serverActionClient
  .inputSchema(z.object({ agentId: z.string().check(z.minLength(1)) }))
  .action(async ({ parsedInput: { agentId } }) => {
    const supabase = await createSupabaseServerClient();
    const [agent, { claims }] = await Promise.all([
      getAgentById(agentId, { supabase }),
      getWorkspaceClaims(),
    ]);
    const workspace = claims.find((entry) => entry.id === agent.workspaceId);
    if (
      !workspace ||
      !hasPermission({ claim: workspace.claim, permission: "user" })
    )
      throw new Error("NOT_AUTHORIZED");
    const mounts = agent.roles.flatMap((role) =>
      role.documentRepositoryMounts.map(
        (mount) => mount.documentRepositoryIdentifier,
      ),
    );
    const identifiers = new Set([
      agent.modelIdentifier,
      ...agent.roles.map((role) => role.modelIdentifierOverride),
    ]);
    const [repositories, models, transcriber, databases] = await Promise.all([
      mounts.length
        ? getDocumentRepositorityByIdentifiers(mounts, { supabase })
        : [],
      getAIModels(),
      getAgentInfoTranscriber(agent.transcriberIdentifier, supabase),
      getAgentDatabases(agent, { supabase }),
    ]);
    return {
      agent,
      workspace,
      transcriber,
      databases,
      editable: hasPermission({
        claim: workspace.claim,
        permission: "workspace-admin",
      }),
      documentRepositoryMap: new Map(
        repositories.map((repo) => [repo.identifier, repo]),
      ),
      modelMap: new Map(
        models
          .filter((model) => identifiers.has(model.identifier))
          .map((model) => [model.identifier, model]),
      ),
    };
  });
