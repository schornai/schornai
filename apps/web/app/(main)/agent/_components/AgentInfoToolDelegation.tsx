"use client";

import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import { UsersRound, Pencil, ChevronsUpDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@schornio/aibox-package-ui/components/collapsible";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { InfoActions } from "../../../_components/InfoActions";
import { InfoTitle } from "../../../_components/InfoTitle";
import type { Agent } from "@schornio/aibox-package-database/agent/_types";
import Link from "next/link";
import { useT } from "next-i18next/client";

export function AgentInfoToolDelegation({
  scope,
  editAgentPathname,
  editRoleId,
}: {
  scope: NonNullable<Agent["roles"][number]["toolDelegation"]>["scope"];
  editAgentPathname?: string;
  editRoleId?: string;
}) {
  const { t } = useT("agent", {
    keyPrefix: "_components.AgentEditorRoleDelegation",
  });

  return (
    <Alert>
      <UsersRound />
      <Collapsible>
        <InfoTitle>
          <CollapsibleTrigger className="flex-1 text-left">
            {t("labelTitle")}
          </CollapsibleTrigger>
          <InfoActions>
            {editRoleId && (
              <Button
                aria-label={t("labelEdit")}
                nativeButton={false}
                render={
                  <Link
                    href={`${editAgentPathname ?? ""}?view=roles&role-${editRoleId}=tool-delegation#role-${editRoleId}`}
                  />
                }
                size="icon-xs"
                variant="ghost"
              >
                <Pencil />
              </Button>
            )}
            <CollapsibleTrigger
              render={
                <Button size="icon-xs" variant="ghost">
                  <ChevronsUpDown />
                </Button>
              }
            />
          </InfoActions>
        </InfoTitle>
        <AlertDescription>
          <strong>{t(`scope.${scope}`)}</strong>
          <CollapsibleContent>
            <AlertDescription className="pt-3">
              {t("description")}
            </AlertDescription>
          </CollapsibleContent>
        </AlertDescription>
      </Collapsible>
    </Alert>
  );
}
