"use client";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@schornio/aibox-package-ui/components/alert-dialog";
import {
  ArrowDownToLine,
  CirclePlus,
  Database,
  Ellipsis,
  Settings2,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuTrigger,
} from "@schornio/aibox-package-ui/components/dropdown-menu";
import { DynamicIcon, type IconName } from "lucide-react/dynamic";
import {
  type EditorAction,
  EditorActions,
} from "../../../../_components/EditorActions";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@schornio/aibox-package-ui/components/field";
import {
  HeaderMain,
  HeaderMainAsideContent,
} from "@schornio/aibox-package-ui/components/header-main";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@schornio/aibox-package-ui/components/select";
import {
  TabsMainContent,
  TabsMainList,
  TabsMainTrigger,
} from "../../../../_components/TabsMain";
import { useEffect, useId, useState } from "react";
import { AppColorPicker } from "../../../../_components/AppColorPicker";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { ButtonDiscardChanges } from "@schornio/aibox-package-ui/components/button-discard-changes";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { DatabaseInfo } from "./DatabaseInfo";
import type { DatabaseSummary } from "@schornio/aibox-package-database/database/_types";
import { DialogPickerIcons } from "../../../../_components/DialogPickerIcons";
import { EditorHeaderTitle } from "../../../../_components/EditorHeaderTitle";
import { Input } from "@schornio/aibox-package-ui/components/input";
import { Textarea } from "@schornio/aibox-package-ui/components/textarea";
import type { Theme } from "../../../../_models/systemConfigTheme";
import type { WorkspaceClaim } from "../../../../_models/getWorkspaceClaims";
import { XRAGIdentitySettings } from "../../../../_components/xrag/XRAGIdentitySettings";
import { composite } from "@schornio/aibox-package-utils/composite";
import { deleteDatabase } from "../_actions/deleteDatabase";
import { saveDatabase } from "../_actions/saveDatabase";
import { saveDatabaseSchema } from "@schornio/aibox-package-database/database/_schema";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

const databaseIcons: IconName[] = [
  "database",
  "table-2",
  "layers",
  "folder",
  "clipboard-list",
  "boxes",
  "network",
  "chart-column",
];

export function DatabaseEditor({
  initial,
  workspaces,
  theme,
  defaultColor,
}: {
  initial?: DatabaseSummary;
  workspaces: WorkspaceClaim[];
  theme: Theme;
  defaultColor?: DatabaseSummary["color"];
}) {
  const { t } = useT("database");
  const router = useRouter();
  const fieldId = useId();
  const [original] = useState<DatabaseSummary>(
    () =>
      initial ?? {
        color: defaultColor,
        description: "",
        icon: { iconName: "database", type: "icon-lucide" },
        id: "",
        name: "",
        workspaceId: workspaces.length === 1 ? workspaces[0]!.id : "",
      },
  );
  const [draft, setDraft] = useState(original);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const save = useAction(saveDatabase, {
    onSuccess: ({ data }) => {
      if (data?.id) router.push(`/app/databases/${data.id}`);
    },
  });
  const remove = useAction(deleteDatabase, {
    onSuccess: () => {
      setConfirmDelete(false);
      router.push("/app/databases");
    },
  });
  const pending = save.isPending || remove.isPending;
  const changed = composite(original) !== composite(draft);
  const parsed = saveDatabaseSchema.safeParse({ ...draft, id: initial?.id });
  const invalid = (field: keyof DatabaseSummary) =>
    showErrors &&
    !parsed.success &&
    parsed.error.issues.some((issue) => issue.path[0] === field);
  useEffect(() => {
    if (!changed) return;
    const prevent = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [changed]);
  function submit() {
    if (pending) return;
    if (!parsed.success) {
      setShowErrors(true);
      router.push("?view=settings");
      return;
    }
    save.execute(parsed.data);
  }
  const saveProps = {
    disabled: pending || Boolean(initial && !changed),
    hasErrored: save.hasErrored,
    isPending: save.isPending,
    onClick: submit,
  };
  const SaveIcon = initial ? ArrowDownToLine : CirclePlus;
  const saveLabel = t(initial ? "labelSave" : "labelCreate");
  const actions: EditorAction[] = [
    { ...saveProps, icon: SaveIcon, label: saveLabel },
  ];
  if (initial)
    actions.push({
      destructive: true,
      disabled: pending,
      icon: X,
      label: t("labelDelete"),
      onClick: () => setConfirmDelete(true),
    });
  const items = workspaces.map(({ id, name }) => ({ label: name, value: id }));
  const workspace = workspaces.find((item) => item.id === draft.workspaceId);
  const setIcon = (iconName: IconName) =>
    setDraft({ ...draft, icon: { iconName, type: "icon-lucide" } });
  return (
    <>
      <HeaderMain appColor={draft.color}>
        <EditorHeaderTitle
          title={t(initial ? "labelType" : "labelNew")}
          name={draft.name}
          icon={<Database />}
        >
          <ButtonDiscardChanges
            objA={original}
            objB={draft}
            aria-label={t("labelDiscard")}
            disabled={pending}
            onClick={() => {
              setDraft(original);
              setShowErrors(false);
              save.reset();
            }}
          />
        </EditorHeaderTitle>
        <HeaderMainAsideContent>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" />}>
              <Ellipsis />
              <span className="sr-only sm:not-sr-only">
                {t("labelOptions")}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <EditorActions actions={actions} display="menu" />
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </HeaderMainAsideContent>
      </HeaderMain>
      <TabsMainList stickyTop>
        <TabsMainTrigger view="default">
          <Database />
          {t("labelOverview")}
        </TabsMainTrigger>
        <TabsMainTrigger view="settings">
          <Settings2 />
          {t("labelSettings")}
        </TabsMainTrigger>
        <ButtonAction size="sm" {...saveProps}>
          <SaveIcon />
          {saveLabel}
        </ButtonAction>
      </TabsMainList>
      {save.hasErrored && (
        <ContainerMain>
          <FieldError>{t("errorSave")}</FieldError>
        </ContainerMain>
      )}
      <TabsMainContent view="default">
        <DatabaseInfo database={draft} workspace={workspace} preview />
        {!initial && (
          <ContainerMain className="mt-6 flex justify-center">
            <Button
              variant="outline"
              onClick={() => router.push("?view=settings")}
            >
              <Settings2 />
              {t("labelConfigure")}
            </Button>
          </ContainerMain>
        )}
        <EditorActions actions={actions} display="overview" />
      </TabsMainContent>
      <TabsMainContent view="settings">
        <ContainerMain>
          <FieldSet disabled={pending}>
            <FieldLegend>{t("labelSettings")}</FieldLegend>
            <FieldGroup>
              <Field data-invalid={invalid("name")}>
                <FieldLabel htmlFor={fieldId}>
                  {t("labelName")}{" "}
                  <ButtonDiscardChanges
                    variant="inline"
                    objA={original.name}
                    objB={draft.name}
                    onClick={() => setDraft({ ...draft, name: original.name })}
                  />
                </FieldLabel>
                <Input
                  id={fieldId}
                  required
                  value={draft.name}
                  maxLength={200}
                  aria-invalid={invalid("name")}
                  onChange={(event) =>
                    setDraft({ ...draft, name: event.currentTarget.value })
                  }
                />
                {invalid("name") && <FieldError>{t("errorName")}</FieldError>}
              </Field>
              <Field>
                <FieldLabel htmlFor={fieldId + "-description"}>
                  {t("labelDescription")}{" "}
                  <ButtonDiscardChanges
                    variant="inline"
                    objA={original.description}
                    objB={draft.description}
                    onClick={() =>
                      setDraft({ ...draft, description: original.description })
                    }
                  />
                </FieldLabel>
                <Textarea
                  id={fieldId + "-description"}
                  maxLength={10000}
                  value={draft.description}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      description: event.currentTarget.value,
                    })
                  }
                />
              </Field>
              <Field
                id="workspace"
                className="scroll-mt-32"
                data-invalid={invalid("workspaceId")}
              >
                <FieldLabel htmlFor={fieldId + "-workspace"}>
                  {t("labelWorkspace")}
                </FieldLabel>
                <Select
                  disabled={Boolean(initial) || pending}
                  items={items}
                  value={draft.workspaceId || null}
                  onValueChange={(workspaceId) =>
                    setDraft({ ...draft, workspaceId: workspaceId ?? "" })
                  }
                >
                  <SelectTrigger
                    id={fieldId + "-workspace"}
                    aria-invalid={invalid("workspaceId")}
                  >
                    <SelectValue placeholder={t("labelPickWorkspace")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {items.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {invalid("workspaceId") && (
                  <FieldError>{t("labelPickWorkspace")}</FieldError>
                )}
                <FieldDescription>{t("descriptionWorkspace")}</FieldDescription>
              </Field>
            </FieldGroup>
          </FieldSet>
        </ContainerMain>
        <hr className="my-10" />
        <ContainerMain>
          <FieldSet disabled={pending}>
            <FieldLegend>{t("labelAppearance")}</FieldLegend>
            <FieldGroup>
              <Field>
                <FieldLabel>
                  {t("labelIcon")}{" "}
                  <ButtonDiscardChanges
                    variant="inline"
                    objA={original.icon}
                    objB={draft.icon}
                    onClick={() => setDraft({ ...draft, icon: original.icon })}
                  />
                </FieldLabel>
                <ul className="flex flex-wrap justify-center gap-5">
                  {databaseIcons.map((name) => (
                    <li key={name}>
                      <Button
                        size="icon"
                        title={name}
                        aria-pressed={draft.icon?.iconName === name}
                        variant={
                          draft.icon?.iconName === name ? undefined : "outline"
                        }
                        onClick={() => setIcon(name)}
                      >
                        <DynamicIcon name={name} />
                      </Button>
                    </li>
                  ))}
                </ul>
                <DialogPickerIcons
                  value={draft.icon?.iconName}
                  onValueChange={setIcon}
                />
              </Field>
              <Field>
                <FieldLabel>
                  {t("labelColor")}{" "}
                  <ButtonDiscardChanges
                    variant="inline"
                    objA={original.color}
                    objB={draft.color}
                    onClick={() =>
                      setDraft({ ...draft, color: original.color })
                    }
                  />
                </FieldLabel>
                <AppColorPicker
                  colors={theme.colors}
                  value={draft.color}
                  onValueChange={(color) => setDraft({ ...draft, color })}
                />
              </Field>
            </FieldGroup>
          </FieldSet>
        </ContainerMain>
        {initial && (
          <>
            <hr className="my-10" />
            <XRAGIdentitySettings kind="database" id={initial.id} />
          </>
        )}
      </TabsMainContent>
      {initial && (
        <AlertDialog
          open={confirmDelete}
          onOpenChange={(open) => {
            if (!remove.isPending) setConfirmDelete(open);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("labelDelete")}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("descriptionDelete", { name: initial.name })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={remove.isPending}>
                {t("labelCancel")}
              </AlertDialogCancel>
              <ButtonAction
                isPending={remove.isPending}
                hasErrored={remove.hasErrored}
                disabled={pending}
                variant="destructive"
                onClick={() => remove.execute({ databaseId: initial.id })}
              >
                <X />
                {t("labelDelete")}
              </ButtonAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
