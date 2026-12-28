"use client";
import {
  type RemovableModel,
  canRemoveModel,
  isOllamaModel,
} from "../modelSummary";
import { ResourceRemovalDialog } from "../../../_components/ResourceRemovalDialog";
import { deleteModel } from "../_actions/deleteModel";
import { deleteOllamaModel } from "../_actions/deleteOllamaModel";
import { isExternalModelType } from "@schornio/aibox-package-database/aiModel/_schema";
import { useAction } from "next-safe-action/hooks";
import { useRef } from "react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

export function ModelRemove({
  model,
  disabled,
}: {
  model: RemovableModel;
  disabled?: boolean;
}) {
  const { t } = useT("settings", { keyPrefix: "models" });
  const router = useRouter();
  const callbacks = {
    onSuccess: () => {
      router.push("/models");
      router.refresh();
    },
  };
  const removeEntry = useAction(deleteModel, callbacks);
  const removeOllama = useAction(deleteOllamaModel, callbacks);
  const confirmed = useRef<{ digest: string; id: string } | undefined>(
    undefined,
  );
  if (!canRemoveModel(model)) return null;
  const ollama = isOllamaModel(model);
  const remove = ollama ? removeOllama : removeEntry;
  const usage = model.usage;
  return (
    <ResourceRemovalDialog
      label={t("labelDelete")}
      title={t("labelDeleteConfirm", { name: model.name })}
      description={
        ollama && usage ? (
          <span className="flex max-h-[45dvh] flex-col gap-3 overflow-y-auto wrap-anywhere">
            <span>
              {t("descriptionDeleteOllama", { identifier: model.identifier })}
            </span>
            {usage.agents.length > 0 && (
              <span>
                <strong className="block">{t("labelAffectedAgents")}</strong>
                {usage.agents.join(", ")}
              </span>
            )}
            {usage.indexes.length > 0 && (
              <span>
                <strong className="block">{t("labelAffectedIndexes")}</strong>
                {usage.indexes.join(", ")}
              </span>
            )}
            {(usage.agents.length > 0 || usage.indexes.length > 0) && (
              <span>{t("descriptionAffectedModels")}</span>
            )}
          </span>
        ) : (
          t(
            isExternalModelType(model.type)
              ? "descriptionDeleteExternal"
              : "descriptionDeleteLocal",
          )
        )
      }
      cancel={t("labelCancel")}
      errorMessage={t(ollama ? "errorDeleteOllama" : "errorDelete")}
      onOpen={() => {
        // A refresh while this dialog is open must not retarget confirmation.
        confirmed.current = model.ollama?.digest
          ? { digest: model.ollama.digest, id: model.id }
          : undefined;
        remove.reset();
      }}
      disabled={disabled}
      hasErrored={remove.hasErrored}
      isPending={remove.isPending}
      onConfirm={() => {
        if (ollama) {
          if (confirmed.current) removeOllama.execute(confirmed.current);
        } else removeEntry.execute({ id: model.id });
      }}
    />
  );
}
