"use client";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@schornio/aibox-package-ui/components/field";
import type { DatabaseTable } from "@schornio/aibox-package-database/database/_types";
import { Switch } from "@schornio/aibox-package-ui/components/switch";
import { useId } from "react";
import { useT } from "next-i18next/client";

export type TableAccess = Required<
  Pick<DatabaseTable, "ownRowsOnly" | "editorsReadOnly">
>;

const fields = [
  [
    "ownRowsOnly",
    "labelOwnRowsOnly",
    "descriptionOwnRowsOnly",
    "descriptionSharedRows",
  ],
  [
    "editorsReadOnly",
    "labelEditorsReadOnly",
    "descriptionEditorsReadOnly",
    "descriptionEditorsWrite",
  ],
] as const;

export function DatabaseTableAccessFields({
  value,
  onChange,
  disabled,
}: {
  value: TableAccess;
  onChange: (access: TableAccess) => void;
  disabled?: boolean;
}) {
  const { t } = useT("databaseTable");
  const id = useId();
  return (
    <>
      {fields.map(([field, label, enabled, inactive]) => (
        <Field key={field} orientation="horizontal" data-disabled={disabled}>
          <FieldContent className="min-w-0 wrap-anywhere">
            <FieldLabel htmlFor={id + field}>{t(label)}</FieldLabel>
            <FieldDescription id={id + field + "-description"}>
              {t(value[field] ? enabled : inactive)}
            </FieldDescription>
          </FieldContent>
          <Switch
            id={id + field}
            aria-describedby={id + field + "-description"}
            checked={value[field]}
            onCheckedChange={(checked) =>
              onChange({ ...value, [field]: checked })
            }
            disabled={disabled}
          />
        </Field>
      ))}
    </>
  );
}
