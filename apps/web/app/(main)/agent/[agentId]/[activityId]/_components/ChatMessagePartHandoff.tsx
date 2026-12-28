"use client";

import { ArrowRightLeft } from "lucide-react";
import { DynamicIcon, type IconName } from "lucide-react/dynamic";
import { useT } from "next-i18next/client";
import type { ChatMessage } from "@schornio/aibox-package-database/chat/_types";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@schornio/aibox-package-ui/components/collapsible";
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@schornio/aibox-package-ui/components/marker";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { Skeleton } from "@schornio/aibox-package-ui/components/skeleton";
import { ResourceInfoLayout } from "../../../../../_components/ResourceInfoLayout";
import { AgentInfo } from "../../../_components/AgentInfo";
import { AgentCardSkeleton } from "../../../_components/AgentCardSkeleton";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { useAction } from "next-safe-action/hooks";
import { Suspense, useContext } from "react";
import { ChatAgentsContext } from "./chatAgents";
import { loadAgentInfo } from "../_actions/loadAgentInfo";

function AgentInfoSkeleton() {
  return (
    <ContainerMain aria-busy="true">
      <ResourceInfoLayout card={<AgentCardSkeleton />}>
        {[
          ["w-20"],
          ["w-40"],
          ["w-16", "w-36"],
          ["w-32"],
          ["w-24", "w-20"],
          ["w-44", "w-2/3"],
        ].map(([titleWidth, detailWidth]) => (
          <div
            key={titleWidth}
            aria-hidden="true"
            className="grid grid-cols-[1rem_minmax(0,1fr)_1rem] items-center gap-x-2 gap-y-1.5 rounded-lg border px-2.5 py-3"
          >
            <Skeleton className="size-3.5 rounded-full" />
            <Skeleton className={`h-3.5 max-w-full ${titleWidth}`} />
            <Skeleton className="size-3.5" />
            {detailWidth && (
              <Skeleton
                className={`col-start-2 h-3.5 max-w-full ${detailWidth}`}
              />
            )}
          </div>
        ))}
      </ResourceInfoLayout>
    </ContainerMain>
  );
}

export function ChatMessagePartHandoff({
  part,
}: {
  part: Extract<
    ChatMessage["parts"][number],
    { type: "data-agentHandoff" | "tool-agent-handoff" }
  >;
}) {
  const { t } = useT("agent", {
    keyPrefix: "_components.ChatMessagePartHandoff",
  });
  const agents = useContext(ChatAgentsContext);
  const { execute, result, isPending, hasErrored } = useAction(loadAgentInfo);
  if (part.type === "data-agentHandoff") {
    const { agentId, agentName } = part.data;
    const target = agents?.byId.get(agentId);
    const info = result.data?.agent?.id === agentId ? result.data : undefined;
    const icon = (
      <MarkerIcon>
        <DynamicIcon
          name={(target?.icon?.iconName ?? "bot-message-square") as IconName}
        />
      </MarkerIcon>
    );
    if (!agents || !target)
      return (
        <Marker variant="separator" role="status">
          {icon}
          <MarkerContent>{agentName}</MarkerContent>
        </Marker>
      );
    return (
      <Collapsible
        onOpenChange={(open) => {
          if (open && !isPending) execute({ agentId });
        }}
      >
        <Marker variant="separator" aria-live="polite">
          <CollapsibleTrigger className="hover:text-foreground inline-flex min-w-0 items-center gap-2 rounded-md focus-visible:ring-2">
            {icon}
            <span className="truncate">{agentName}</span>
          </CollapsibleTrigger>
        </Marker>
        <CollapsibleContent className="pt-3">
          {hasErrored ? (
            <p role="alert" className="text-destructive text-center">
              {t("errorInfo")}
            </p>
          ) : info ? (
            <Suspense fallback={<AgentInfoSkeleton />}>
              <AgentInfo
                {...info}
                editDefaultAgent={info.agent}
                editAgentPathname={`/agent/${info.agent.id}/edit`}
                favorites={agents.favorites}
              />
            </Suspense>
          ) : (
            <AgentInfoSkeleton />
          )}
          <CollapsibleTrigger
            render={
              <Button
                className="w-full aria-expanded:bg-transparent"
                size="xs"
                variant="ghost"
              >
                {t("labelClose")}
              </Button>
            }
          />
        </CollapsibleContent>
      </Collapsible>
    );
  }
  const failed =
    part.state === "output-error" ||
    part.state === "output-denied" ||
    part.output?.ok === false;
  return (
    <Marker variant="separator" role="status" aria-live="polite">
      <MarkerIcon>
        <ArrowRightLeft />
      </MarkerIcon>
      <MarkerContent className={failed ? undefined : "shimmer"}>
        {failed ? t("errorHandoff") : t("labelPending")}
      </MarkerContent>
    </Marker>
  );
}
