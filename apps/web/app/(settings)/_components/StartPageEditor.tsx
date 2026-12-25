"use client";

import { useId, useState } from "react";
import {
  BotMessageSquare,
  House,
  LayoutDashboard,
  Lock,
  Settings,
} from "lucide-react";
import { useT } from "next-i18next/client";
import { useAction } from "next-safe-action/hooks";
import type { StartPageSettings } from "@schornio/aibox-package-database/config/startPage";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@schornio/aibox-package-ui/components/alert";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@schornio/aibox-package-ui/components/combobox";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@schornio/aibox-package-ui/components/field";
import {
  HeaderMain,
  HeaderMainContent,
} from "@schornio/aibox-package-ui/components/header-main";
import { Switch } from "@schornio/aibox-package-ui/components/switch";
import { savePersonalStartPage } from "../me/start-page/_actions/savePersonalStartPage";
import { saveSystemStartPage } from "../settings/start-page/_actions/saveSystemStartPage";

export function StartPageEditor({
  agents,
  personal,
  system,
  scope,
}: StartPageSettings & { scope: "personal" | "system" }) {
  const { t } = useT("settings", { keyPrefix: "startPage" });
  const choiceId = useId();
  const switchId = useId();
  const isPersonal = scope === "personal";
  const locked = isPersonal && !system.allowUserOverride;
  const initialAgentId = isPersonal ? personal.agentId : system.agentId;
  const initial = initialAgentId
    ? `agent:${initialAgentId}`
    : isPersonal
      ? personal.mode
      : "dashboard";
  const [draftChoice, setChoice] = useState<string>();
  const [draftOverride, setAllowUserOverride] = useState<boolean>();
  const choice = draftChoice ?? initial;
  const allowUserOverride = draftOverride ?? system.allowUserOverride;
  function resetDraft() {
    setChoice(undefined);
    setAllowUserOverride(undefined);
  }
  const personalAction = useAction(savePersonalStartPage, {
    onSuccess: resetDraft,
  });
  const systemAction = useAction(saveSystemStartPage, {
    onSuccess: resetDraft,
  });
  const action = isPersonal ? personalAction : systemAction;

  const dashboard = {
    value: "dashboard",
    label: t("labelDashboard"),
    Icon: LayoutDashboard,
    agentId: null,
  };
  const agentOptions = agents.map(({ id, name, workspaceName }) => ({
    value: `agent:${id}`,
    agentId: id,
    label: workspaceName ? `${name} · ${workspaceName}` : name,
    Icon: BotMessageSquare,
  }));
  const systemDefault =
    agentOptions.find(({ agentId }) => agentId === system.agentId) ?? dashboard;
  const options = [dashboard, ...agentOptions];
  if (isPersonal) {
    options.unshift({
      value: "system",
      label: `${t("labelSystemChoice")} · ${systemDefault.label}`,
      Icon: Settings,
      agentId: null,
    });
  }
  const selected = options.find(({ value }) => value === choice);
  const dirty =
    choice !== initial || allowUserOverride !== system.allowUserOverride;

  function save() {
    if (locked || !dirty || !selected || action.isPending) return;
    if (!isPersonal) {
      systemAction.execute({ agentId: selected.agentId, allowUserOverride });
    } else if (selected.agentId) {
      personalAction.execute({ mode: "agent", agentId: selected.agentId });
    } else {
      personalAction.execute({
        mode: choice === "system" ? "system" : "dashboard",
        agentId: null,
      });
    }
  }

  return (
    <>
      <HeaderMain>
        <HeaderMainContent>
          <House />
          {t(isPersonal ? "labelPersonalTitle" : "labelSystemTitle")}
        </HeaderMainContent>
      </HeaderMain>
      <ContainerMain size="narrow">
        {locked ? (
          <Alert role="status">
            <Lock />
            <AlertTitle>{systemDefault.label}</AlertTitle>
            <AlertDescription>{t("descriptionLocked")}</AlertDescription>
          </Alert>
        ) : (
          <FieldGroup>
            <Field data-invalid={!selected} data-disabled={action.isPending}>
              <FieldLabel htmlFor={choiceId}>
                {t(isPersonal ? "labelPersonalChoice" : "labelSystemChoice")}
              </FieldLabel>
              <Combobox<(typeof options)[number]>
                items={options}
                value={selected ?? null}
                disabled={action.isPending}
                isItemEqualToValue={(item, value) => item.value === value.value}
                onValueChange={(option) => {
                  if (option) {
                    setChoice(option.value);
                    action.reset();
                  }
                }}
              >
                <ComboboxTrigger
                  id={choiceId}
                  render={<Button variant="outline" size="lg" />}
                  aria-invalid={!selected}
                >
                  {selected && <selected.Icon data-icon="inline-start" />}
                  <span className="flex-1 truncate text-start">
                    {selected?.label ?? t("labelUnavailable")}
                  </span>
                </ComboboxTrigger>
                <ComboboxContent className="min-w-(--anchor-width)">
                  <ComboboxInput
                    showTrigger={false}
                    placeholder={t("labelSearch")}
                    aria-label={t("labelSearch")}
                  />
                  <ComboboxEmpty>{t("labelNoResults")}</ComboboxEmpty>
                  <ComboboxList>
                    {(option: (typeof options)[number]) => (
                      <ComboboxItem key={option.value} value={option}>
                        <option.Icon />
                        <span className="wrap-anywhere">{option.label}</span>
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
              {!selected ? (
                <FieldError>{t("descriptionUnavailable")}</FieldError>
              ) : (
                <FieldDescription>
                  {t(
                    !agents.length
                      ? "descriptionNoAgents"
                      : isPersonal
                        ? "descriptionPersonal"
                        : "descriptionSystem",
                  )}
                </FieldDescription>
              )}
            </Field>
            {!isPersonal && (
              <Field orientation="horizontal" data-disabled={action.isPending}>
                <FieldContent>
                  <FieldLabel htmlFor={switchId}>
                    {t("labelAllowOverride")}
                  </FieldLabel>
                  <FieldDescription>
                    {t("descriptionAllowOverride")}
                  </FieldDescription>
                </FieldContent>
                <Switch
                  id={switchId}
                  checked={allowUserOverride}
                  disabled={action.isPending}
                  onCheckedChange={(checked) => {
                    setAllowUserOverride(checked);
                    action.reset();
                  }}
                />
              </Field>
            )}
            {action.hasErrored && <FieldError>{t("errorSave")}</FieldError>}
            <Field orientation="horizontal" className="justify-end">
              <Button
                variant="ghost"
                disabled={!dirty || action.isPending}
                onClick={() => {
                  resetDraft();
                  action.reset();
                }}
              >
                {t("labelReset")}
              </Button>
              <ButtonAction
                disabled={!dirty || !selected}
                isPending={action.isPending}
                hasErrored={action.hasErrored}
                hasSucceeded={action.hasSucceeded}
                onClick={save}
              >
                {t("labelSave")}
              </ButtonAction>
            </Field>
          </FieldGroup>
        )}
      </ContainerMain>
    </>
  );
}
