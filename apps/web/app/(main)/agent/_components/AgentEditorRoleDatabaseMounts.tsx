"use client";

import type {
  Agent,
  DatabaseMount,
} from "@schornio/aibox-package-database/agent/_types";
import {
  Field,
  FieldDescription,
  FieldGroup,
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
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { Plus } from "lucide-react";
import { ResourceRemovalDialog } from "../../../_components/ResourceRemovalDialog";
import { Separator } from "@schornio/aibox-package-ui/components/separator";
import { useAgentEditor } from "./AgentEditor";
import { useId } from "react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

function MountField<T extends string>({
  label,
  value,
  items,
  onChange,
  placeholder,
  invalid,
}: {
  label: string;
  value: T | null;
  items: { label: string; value: T }[];
  onChange: (value: T) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  const id = useId();
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => {
          if (next) onChange(next);
        }}
      >
        <SelectTrigger id={id} aria-invalid={invalid} className="w-full">
          <SelectValue placeholder={placeholder} />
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
    </Field>
  );
}

export function AgentEditorRoleDatabaseMounts({
  role,
}: {
  role: Agent["roles"][number];
}) {
  const router = useRouter();
  const { t } = useT("agent", {
    keyPrefix: "_components.AgentEditorRoleDatabaseMounts",
  });
  const { agent, hasValidationError, relations, setAgentRole } =
    useAgentEditor();
  const roleIndex = agent?.roles?.findIndex((item) => item.id === role.id);
  const databases = relations.databases ?? [];
  const mounts = role.databaseMounts ?? [];
  const permissions = (["read-only", "confirm-write", "write"] as const).map(
    (value) => ({
      label: t(`permission.${value}`),
      value,
    }),
  );
  function setMounts(databaseMounts: DatabaseMount[]) {
    setAgentRole(role.id, (previous) => ({ ...previous, databaseMounts }));
    if (!databaseMounts.length) router.push(`?view=roles#role-${role.id}`);
  }
  // An all-tables connection is exclusive. Narrow it first to assign
  // separate permissions within the same database.
  function available(database: (typeof databases)[number], editingId?: string) {
    const others = mounts.filter(
      (other) => other.id !== editingId && other.databaseId === database.id,
    );
    if (others.some((other) => !other.tableId)) return [];
    return [
      ...(others.length ? [] : [{ label: t("labelAll"), value: "all" }]),
      ...database.tables
        .filter((table) => !others.some((other) => other.tableId === table.id))
        .map((table) => ({ label: table.name, value: table.id })),
    ];
  }
  return (
    <ContainerMain>
      <FieldGroup>
        <FieldDescription>
          {databases.length ? t("description") : t("descriptionEmpty")}
        </FieldDescription>
        {role.toolPlatformAccess?.active && (
          <FieldDescription>{t("descriptionPlatform")}</FieldDescription>
        )}
        {mounts.map((mount, index) => {
          const selected = databases.find((db) => db.id === mount.databaseId);
          const tables = selected ? available(selected, mount.id) : [];
          const tableValue = mount.tableId ?? "all";
          const missingTable =
            selected && !tables.some(({ value }) => value === tableValue);
          const update = (change: Partial<DatabaseMount>) => {
            setMounts(
              mounts.map((item) =>
                item.id === mount.id ? { ...item, ...change } : item,
              ),
            );
          };
          return (
            <FieldGroup key={mount.id}>
              <MountField
                label={t("labelDatabase")}
                placeholder={
                  mount.databaseId ? t("labelUnavailable") : t("labelChoose")
                }
                invalid={Boolean(
                  !selected &&
                  (mount.databaseId ||
                    (roleIndex !== undefined &&
                      hasValidationError(
                        "roles",
                        roleIndex,
                        "databaseMounts",
                        index,
                        "databaseId",
                      ))),
                )}
                value={selected?.id ?? null}
                items={databases
                  .filter((db) => available(db, mount.id).length)
                  .map((db) => {
                    const workspace = relations.workspaces.find(
                      (item) => item.id === db.workspaceId,
                    );
                    return {
                      label: workspace
                        ? db.name + " · " + workspace.name
                        : db.name,
                      value: db.id,
                    };
                  })}
                onChange={(databaseId) => {
                  const db = databases.find((item) => item.id === databaseId);
                  if (!db || databaseId === mount.databaseId) return;
                  const first = available(db, mount.id)[0];
                  if (first)
                    update({
                      databaseId,
                      permission: "read-only",
                      tableId: first.value === "all" ? undefined : first.value,
                    });
                }}
              />
              {selected && (
                <>
                  <MountField
                    label={t("labelTable")}
                    value={missingTable ? null : tableValue}
                    items={tables}
                    invalid={missingTable}
                    placeholder={t("labelUnavailable")}
                    onChange={(choice) =>
                      update({ tableId: choice === "all" ? undefined : choice })
                    }
                  />
                  <MountField
                    label={t("labelPermission")}
                    value={mount.permission}
                    items={permissions}
                    onChange={(permission) => update({ permission })}
                  />
                </>
              )}
              <div className="flex justify-end">
                <ResourceRemovalDialog
                  label={t("labelRemove")}
                  title={t("labelRemove")}
                  description={t(
                    role.toolPlatformAccess?.active && mounts.length === 1
                      ? "descriptionRemoveLast"
                      : "descriptionRemove",
                  )}
                  cancel={t("labelCancel")}
                  hasErrored={false}
                  isPending={false}
                  onConfirm={() =>
                    setMounts(mounts.filter((item) => item.id !== mount.id))
                  }
                />
              </div>
              <Separator />
            </FieldGroup>
          );
        })}
        <div>
          <Button
            size="sm"
            disabled={
              mounts.some((item) => !item.databaseId) ||
              !databases.some((db) => available(db).length)
            }
            onClick={() =>
              setMounts([
                ...mounts,
                {
                  databaseId: "",
                  id: crypto.randomUUID(),
                  permission: "read-only",
                },
              ])
            }
          >
            <Plus data-icon="inline-start" />
            {t("labelAdd")}
          </Button>
        </div>
      </FieldGroup>
    </ContainerMain>
  );
}
