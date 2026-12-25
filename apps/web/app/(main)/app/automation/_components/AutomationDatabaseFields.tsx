"use client";

import { useId } from "react";
import { useT } from "next-i18next/client";
import {
  databaseEventTypeSchema,
  type AutomationTrigger,
} from "@schornio/aibox-package-database/automation/_schemas";
import type { DatabaseCatalog } from "@schornio/aibox-package-database/database/_types";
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
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@schornio/aibox-package-ui/components/select";
import { Switch } from "@schornio/aibox-package-ui/components/switch";
import type { WorkspaceClaim } from "../../../../_models/getWorkspaceClaims";

type DatabaseTrigger = Extract<AutomationTrigger, { type: "database" }>;

export function AutomationDatabaseFields({
  trigger,
  databases,
  workspaces,
  invalidTable,
  invalidEvents,
  onChange,
}: {
  trigger: DatabaseTrigger;
  databases: DatabaseCatalog;
  workspaces?: WorkspaceClaim[];
  invalidTable?: boolean;
  invalidEvents?: boolean;
  onChange: (trigger: DatabaseTrigger) => void;
}) {
  const { t } = useT("automation");
  const id = useId();
  const tables = databases.flatMap((database) => {
    const workspace = workspaces?.find(
      (item) => item.id === database.workspaceId,
    );
    return database.tables.map((table) => ({
      value: table.id,
      databaseId: database.id,
      label: [workspace?.name, database.name, table.name]
        .filter(Boolean)
        .join(" · "),
    }));
  });
  const selected = tables.find(
    (table) =>
      table.value === trigger.tableId &&
      table.databaseId === trigger.databaseId,
  );
  const missing = Boolean(trigger.tableId && !selected);
  return (
    <>
      <Field data-invalid={invalidTable || missing}>
        <FieldLabel htmlFor={id}>{t("labelDatabaseTable")}</FieldLabel>
        <Select
          items={tables}
          value={selected?.value ?? null}
          disabled={!tables.length}
          onValueChange={(value) => {
            const table = tables.find((item) => item.value === value);
            if (table)
              onChange({
                ...trigger,
                databaseId: table.databaseId,
                tableId: table.value,
              });
          }}
        >
          <SelectTrigger
            id={id}
            className="w-full"
            aria-invalid={invalidTable || missing}
            aria-describedby={
              invalidTable || missing ? `${id}-table-error` : undefined
            }
          >
            <SelectValue
              placeholder={t(
                tables.length
                  ? "labelChooseDatabaseTable"
                  : "labelNoDatabaseTables",
              )}
            />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            <SelectGroup>
              {tables.map((table) => (
                <SelectItem key={table.value} value={table.value}>
                  {table.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {(invalidTable || missing) && (
          <FieldError id={`${id}-table-error`}>
            {t(missing ? "errorDatabaseUnavailable" : "errorDatabaseTable")}
          </FieldError>
        )}
      </Field>
      <FieldSet>
        <FieldLegend>{t("labelDatabaseEvents")}</FieldLegend>
        <FieldDescription>{t("descriptionDatabaseEvents")}</FieldDescription>
        <FieldGroup className="grid gap-3 sm:grid-cols-3">
          {databaseEventTypeSchema.options.map((event) => (
            <Field orientation="horizontal" key={event}>
              <Switch
                id={`${id}-${event}`}
                checked={trigger.events.includes(event)}
                aria-invalid={invalidEvents}
                aria-describedby={
                  invalidEvents ? `${id}-events-error` : undefined
                }
                onCheckedChange={(checked) =>
                  onChange({
                    ...trigger,
                    events: checked
                      ? [...trigger.events, event]
                      : trigger.events.filter((item) => item !== event),
                  })
                }
              />
              <FieldLabel htmlFor={`${id}-${event}`}>
                {t(`rowEvents.${event}`)}
              </FieldLabel>
            </Field>
          ))}
        </FieldGroup>
        {invalidEvents && (
          <FieldError id={`${id}-events-error`}>
            {t("errorDatabaseEvents")}
          </FieldError>
        )}
      </FieldSet>
    </>
  );
}
