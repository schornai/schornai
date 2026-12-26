import {
  requireTranscriber,
  TranscriberConfigurationError,
} from "@schornio/aibox-package-database/transcriber/requireTranscriber";
import type { VoiceTranscriberStatus } from "@/lib/voiceTranscriberStatus";
import { getChatExpiration } from "@schornio/aibox-package-database/chat/getChatExpiration";
import { isChatDeleted } from "@schornio/aibox-package-database/chat/isChatDeleted";
import { getChatDocumentName } from "@schornio/aibox-realtime/documents/chat/_utils";
import { ensureActivity } from "@/lib/ensureActivity";
import { getCurrentUser } from "@schornio/aibox-package-database/user/getCurrentUser";
import { ChatComposeMessage } from "./_components/ChatComposeMessage";
import { ChatComposeMessageContext } from "./_components/ChatComposeMessageContext";
import { getChatAgents } from "../../../../_models/getChatAgents";
import { ChatContext } from "./_components/ChatContext";
import { ChatMessageItems } from "./_components/ChatMessageItems";
import { ContainerChat } from "./_components/ContainerChat";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { HeaderAgent } from "../_components/HeaderAgent";
import { MessageScrollerContent } from "@schornio/aibox-package-ui/components/message-scroller";
import { TabsChat } from "./_components/TabsChat";
import { TabsMainContent } from "../../../../_components/TabsMain";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/createSupabaseServiceRoleClient";
import { getAgentWorkspaceId } from "@schornio/aibox-package-database/agent/getAgentWorkspaceId";
import { getAgentById } from "@schornio/aibox-package-database/agent/getAgentById";
import { notFound, redirect } from "next/navigation";
import { getAgentDatabases } from "@schornio/aibox-package-database/agent/getAgentDatabases";
import { tryAsync } from "@schornio/aibox-package-utils/tryAsync";
import { getWorkspaceClaims } from "../../../../_models/getWorkspaceClaims";
import { hasPermission } from "@/lib/hasPermission";
import { getT } from "next-i18next/server";
import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";

export default async function Page(
  props: PageProps<"/agent/[agentId]/[activityId]">,
) {
  const [{ agentId, activityId }, supabase] = await Promise.all([
    props.params,
    createSupabaseServerClient(),
  ]);

  const { claims } = await getWorkspaceClaims();
  const workspaceId = await getAgentWorkspaceId(agentId, {
    supabase: createSupabaseServiceRoleClient(),
  });
  if (!workspaceId) notFound();
  const workspace = claims.find((item) => item.id === workspaceId);
  if (!hasPermission({ claim: workspace?.claim, permission: "user" })) {
    const { t } = await getT("agent", {
      keyPrefix: "_components.ChatComposeMessage",
    });
    return (
      <ContainerMain>
        <Alert variant="destructive">
          <AlertDescription>{t("errorNoAccess")}</AlertDescription>
        </Alert>
      </ContainerMain>
    );
  }
  const { data: agent } = await tryAsync(() =>
    getAgentById(agentId, { supabase }),
  );
  if (!agent) notFound();
  const [user, voiceStatus, databases] = await Promise.all([
    getCurrentUser({ supabaseAuth: supabase.auth }),
    agent.transcriberIdentifier
      ? requireTranscriber(agent.transcriberIdentifier, { supabase })
          .then(() => "ready" as const)
          .catch((error: unknown): VoiceTranscriberStatus =>
            error instanceof TranscriberConfigurationError
              ? error.code
              : "TRANSCRIBER_CHECK_FAILED",
          )
      : ("TRANSCRIBER_REQUIRED" as const),
    getAgentDatabases(agent, { supabase }, { approvalsOnly: true }),
  ]);
  const expiration = await (async () => {
    try {
      await ensureActivity(
        user.id,
        { type: "activity", activityId, agentId },
        { publishActivity: false },
      );
      return await getChatExpiration({ agentId, activityId }, { supabase });
    } catch (error) {
      // Expiry can fence the chat during initialization or the subsequent read.
      if (
        await isChatDeleted(getChatDocumentName({ agentId, activityId }), {
          supabase: createSupabaseServiceRoleClient(),
        })
      )
        redirect("/activity");
      throw error;
    }
  })();
  const agents = await getChatAgents(agent);
  return (
    <ChatContext activityId={activityId} agentId={agentId} agents={agents}>
      <ChatComposeMessageContext
        activityId={activityId}
        agentId={agentId}
        modelThinking={agent.modelThinking}
        additionalFunctions={agent.additionalFunctions}
        expiration={expiration}
        voiceStatus={voiceStatus}
      >
        <ContainerChat>
          <HeaderAgent agentId={agentId} />

          <TabsChat
            activityId={activityId}
            agentId={agentId}
            pathSegment="chat"
            hasDocumentation={Boolean(agent.documentation?.trim())}
          />

          <ContainerMain className="flex flex-1 flex-col">
            <TabsMainContent view="default">
              <MessageScrollerContent className="h-auto min-h-0 flex-1">
                <ChatMessageItems
                  agentId={agentId}
                  activityId={activityId}
                  agentColor={agent.color}
                  agentIcon={agent.icon}
                />
              </MessageScrollerContent>
            </TabsMainContent>
          </ContainerMain>
        </ContainerChat>

        <ChatComposeMessage
          agentColor={agent.color}
          databases={databases}
          mcpServers={agent.roles.flatMap((role) =>
            (role.mcps ?? []).map(({ id, name, url }) => ({
              id,
              name,
              host: URL.parse(url)?.host,
            })),
          )}
          recommendedMessages={agent.recommendedMessages}
        />
      </ChatComposeMessageContext>
    </ChatContext>
  );
}
