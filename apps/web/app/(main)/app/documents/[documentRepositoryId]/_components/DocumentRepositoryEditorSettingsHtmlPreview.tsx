"use client";

import {
  defaultHtmlPreview,
  htmlPreviewSchema,
} from "@schornio/aibox-package-database/documentRepositories/_schema";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@schornio/aibox-package-ui/components/field";
import { ButtonDiscardChanges } from "@schornio/aibox-package-ui/components/button-discard-changes";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { Switch } from "@schornio/aibox-package-ui/components/switch";
import { Textarea } from "@schornio/aibox-package-ui/components/textarea";
import { composite } from "@schornio/aibox-package-utils/composite";
import { useDocumentRepositoryEditor } from "./DocumentRepositoryEditor";
import { useId } from "react";
import { useT } from "next-i18next/client";

export function DocumentRepositoryEditorSettingsHtmlPreview() {
  const { t } = useT("documentRepository", {
    keyPrefix: "_components.DocumentRepositoryEditorSettingsHtmlPreview",
  });
  const {
    defaultDocumentRepository,
    documentRepository,
    setDocumentRepository,
  } = useDocumentRepositoryEditor();
  const saved = defaultDocumentRepository?.htmlPreview ?? defaultHtmlPreview;
  const preview = documentRepository?.htmlPreview ?? defaultHtmlPreview;
  const invalid = !htmlPreviewSchema.safeParse(preview).success;
  const switchId = useId();
  const filesId = useId();

  function update(changes: Partial<typeof preview>) {
    setDocumentRepository((previous) => {
      const next = {
        ...(previous?.htmlPreview ?? defaultHtmlPreview),
        ...changes,
      };
      return {
        ...previous,
        htmlPreview:
          composite(next) === composite(saved)
            ? defaultDocumentRepository?.htmlPreview
            : next,
      };
    });
  }

  return (
    <ContainerMain id="html-preview" className="scroll-mt-32">
      <FieldSet>
        <FieldLegend>{t("labelLegend")}</FieldLegend>
        <FieldGroup>
          <Field orientation="horizontal">
            <Switch
              id={switchId}
              checked={preview.autoOpen}
              onCheckedChange={(autoOpen) => update({ autoOpen })}
            />
            <FieldContent>
              <FieldLabel htmlFor={switchId}>
                {t("labelAutoOpen")}
                <ButtonDiscardChanges
                  variant="inline"
                  objA={saved.autoOpen}
                  objB={preview.autoOpen}
                  onClick={() => update({ autoOpen: saved.autoOpen })}
                />
              </FieldLabel>
              <FieldDescription>{t("descriptionAutoOpen")}</FieldDescription>
            </FieldContent>
          </Field>
          <Field data-invalid={invalid}>
            <FieldLabel htmlFor={filesId}>
              {t("labelStartFiles")}
              <ButtonDiscardChanges
                variant="inline"
                objA={saved.startFiles}
                objB={preview.startFiles}
                onClick={() => update({ startFiles: saved.startFiles })}
              />
            </FieldLabel>
            <Textarea
              id={filesId}
              className="font-mono"
              spellCheck={false}
              aria-invalid={invalid}
              aria-describedby={
                invalid ? `${filesId}-error` : `${filesId}-help`
              }
              value={preview.startFiles.join("\n")}
              onChange={(event) =>
                update({ startFiles: event.currentTarget.value.split("\n") })
              }
            />
            <FieldDescription id={`${filesId}-help`}>
              {t("descriptionStartFiles")}
            </FieldDescription>
            {invalid && (
              <FieldError id={`${filesId}-error`}>
                {t("errorStartFiles")}
              </FieldError>
            )}
          </Field>
        </FieldGroup>
      </FieldSet>
    </ContainerMain>
  );
}
