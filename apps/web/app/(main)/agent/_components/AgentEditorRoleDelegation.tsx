"use client";

import { useId } from "react";
import { useT } from "next-i18next/client";
import type { Agent } from "@schornio/aibox-package-database/agent/_types";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import {
  Field,
  FieldGroup,
  FieldDescription,
  FieldLabel,
} from "@schornio/aibox-package-ui/components/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@schornio/aibox-package-ui/components/select";
import { AgentEditorRoleRemoveTool } from "./AgentEditorRoleRemoveTool";
import { useAgentEditor } from "./AgentEditor";

export function AgentEditorRoleDelegation({
  role,
}: {
  role: Agent["roles"][number];
}) {
  const { setAgentRole } = useAgentEditor();
  const { t } = useT("agent", {
    keyPrefix: "_components.AgentEditorRoleDelegation",
  });
  const id = useId();
  const scope = role.toolDelegation?.scope ?? "workspace";

  return (
    <ContainerMain>
      <FieldGroup>
        <FieldDescription>{t("description")}</FieldDescription>
        <Field>
          <FieldLabel htmlFor={id}>{t("labelScope")}</FieldLabel>
          <Select
            value={scope}
            onValueChange={(value) => {
              if (value !== "workspace" && value !== "user") return;
              setAgentRole(role.id, (previous) => ({
                ...previous,
                toolDelegation: { active: true, scope: value },
              }));
            }}
          >
            <SelectTrigger id={id}>
              <SelectValue>{t(`scope.${scope}`)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {(["workspace", "user"] as const).map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`scope.${value}`)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldDescription>{t("descriptionScope")}</FieldDescription>
        </Field>
        <Field orientation="horizontal">
          <AgentEditorRoleRemoveTool roleId={role.id} tool="toolDelegation" />
        </Field>
      </FieldGroup>
    </ContainerMain>
  );
}
