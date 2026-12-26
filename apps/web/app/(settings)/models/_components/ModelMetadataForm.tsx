"use client";
import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@schornio/aibox-package-ui/components/collapsible";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@schornio/aibox-package-ui/components/field";
import { type RemovableModel, canRemoveModel } from "../modelSummary";
import { useId, useState } from "react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { Input } from "@schornio/aibox-package-ui/components/input";
import { MarkdownProse } from "@schornio/aibox-package-ui/components/markdown-prose";
import { ModelRemove } from "./ModelRemove";
import { Textarea } from "@schornio/aibox-package-ui/components/textarea";
import { Type } from "lucide-react";
import { updateModelMetadata } from "../_actions/updateModelMetadata";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

export function ModelMetadataForm({
  model,
}: {
  model: RemovableModel & { description: string | null };
}) {
  const { t } = useT("settings", { keyPrefix: "models" });
  const id = useId();
  const router = useRouter();
  const [name, setName] = useState(model.name);
  const [description, setDescription] = useState(model.description ?? "");
  const save = useAction(updateModelMetadata, {
    onSuccess: () => router.refresh(),
  });
  const pending = save.isPending;
  return (
    <>
      <ContainerMain>
        <form
          onChange={save.reset}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (pending) return;
            save.execute({ description, id: model.id, name });
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${id}-name`}>{t("fields.name")}</FieldLabel>
              <Input
                id={`${id}-name`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={500}
                disabled={pending}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-docs`}>
                {t("fields.documentation")}
              </FieldLabel>
              <FieldDescription>
                {t("descriptionDocumentation")}
              </FieldDescription>
              <Collapsible>
                <div className="mb-1 flex justify-end">
                  <CollapsibleTrigger
                    render={<Button type="button" variant="ghost" size="xs" />}
                  >
                    <Type /> {t("labelPreview")}
                  </CollapsibleTrigger>
                </div>
                <div className="flex flex-col gap-3 lg:flex-row">
                  <Field className="flex-1">
                    <Textarea
                      id={`${id}-docs`}
                      className="min-h-[20ch] font-mono"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      maxLength={100_000}
                      disabled={pending}
                    />
                  </Field>
                  <CollapsibleContent className="min-w-0 flex-1">
                    <MarkdownProse className="mx-auto rounded-md border p-3">
                      {description}
                    </MarkdownProse>
                  </CollapsibleContent>
                </div>
              </Collapsible>
            </Field>
          </FieldGroup>
          {save.hasErrored && (
            <Alert variant="destructive">
              <AlertDescription>{t("errorUpdate")}</AlertDescription>
            </Alert>
          )}
          <ButtonAction
            className="self-start"
            type="submit"
            disabled={pending}
            isPending={save.isPending}
            hasErrored={save.hasErrored}
            hasSucceeded={save.hasSucceeded}
          >
            {t("labelSave")}
          </ButtonAction>
        </form>
      </ContainerMain>
      {canRemoveModel(model) && (
        <>
          <hr className="my-10" />
          <ContainerMain>
            <section
              className="flex flex-col gap-3"
              aria-labelledby={`${id}-delete-title`}
            >
              <h2 id={`${id}-delete-title`} className="text-lg font-medium">
                {t("labelDelete")}
              </h2>
              <p className="text-muted-foreground text-sm">
                {t("descriptionDeleteAgents")}
              </p>
              <p className="text-muted-foreground text-sm">
                {t("descriptionDeleteAgentsTip")}
              </p>
              <div>
                <ModelRemove model={model} disabled={pending} />
              </div>
            </section>
          </ContainerMain>
        </>
      )}
    </>
  );
}
