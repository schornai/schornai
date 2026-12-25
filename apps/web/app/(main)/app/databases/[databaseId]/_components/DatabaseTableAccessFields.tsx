"use client";

import type {
  DatabaseColumn,
  DatabaseTable,
} from "@schornio/aibox-package-database/database/_types";
import {
  FieldDescription,
  FieldGroup,
} from "@schornio/aibox-package-ui/components/field";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { DatabaseChoice } from "./DatabaseChoice";
import { DatabaseFilters } from "./DatabaseFilters";
import { Funnel } from "lucide-react";
import type { RowAccess } from "@schornio/aibox-package-database/database/rowAccess";
import { useState } from "react";
import { useT } from "next-i18next/client";

const fields = ["userRead", "editorRead", "editorWrite"] as const;
const modes = ["all", "own", "none", "filter"] as const;

export function DatabaseTableAccessFields({
  value,
  onChange,
  columns = [],
  tables = [],
  disabled,
}: {
  value: RowAccess;
  onChange: (access: RowAccess) => void;
  columns?: DatabaseColumn[];
  tables?: DatabaseTable[];
  disabled?: boolean;
}) {
  const { t } = useT("databaseTable");
  const [editing, edit] = useState<keyof RowAccess>();
  const rule = editing && value[editing];
  const options = modes.map((mode) => ({
    label: t(`accessModes.${mode}`),
    value: mode,
  }));
  return (
    <FieldGroup className="gap-4">
      {fields.map((field) => {
        const current = value[field];
        const label = t(`accessRules.${field}`);
        return (
          <div className="flex flex-wrap items-end gap-2" key={field}>
            <div className="min-w-44 flex-1">
              <DatabaseChoice
                label={label}
                disabled={disabled}
                options={options}
                value={current.mode}
                onChange={(mode) => {
                  if (mode === "filter") edit(field);
                  else if (mode === "all" || mode === "none" || mode === "own")
                    onChange({ ...value, [field]: { mode } });
                }}
              />
            </div>
            {current.mode === "filter" && (
              <Button
                type="button"
                variant="outline"
                disabled={disabled}
                aria-label={t("labelEditAccessFilter", { name: label })}
                onClick={() => edit(field)}
              >
                <Funnel data-icon="inline-start" />
                {t("labelFilter")} ({current.filters.length})
              </Button>
            )}
          </div>
        );
      })}
      <FieldDescription>{t("descriptionAccessRules")}</FieldDescription>
      {(value.editorRead.mode === "none" ||
        value.editorRead.mode === "filter") && (
        <FieldDescription>{t("descriptionRestrictedHistory")}</FieldDescription>
      )}
      {editing && rule && (
        <DatabaseFilters
          accessLabel={t("labelEditAccessFilter", {
            name: t(`accessRules.${editing}`),
          })}
          columns={columns}
          tables={tables}
          filters={rule.mode === "filter" ? rule.filters : []}
          onApply={(filters) => {
            onChange({ ...value, [editing]: { filters, mode: "filter" } });
            edit(undefined);
          }}
          onClose={() => edit(undefined)}
        />
      )}
    </FieldGroup>
  );
}
