"use client";

import { ResourceRemovalDialog } from "../../../../_components/ResourceRemovalDialog";
import { deleteWorkspace } from "../_actions/deleteWorkspace";
import { useAction } from "next-safe-action/hooks";
import { useT } from "next-i18next/client";

export function DeleteWorkspace({
  workspaceId,
  name,
}: {
  workspaceId: string;
  name: string;
}) {
  const { t } = useT("settings", { keyPrefix: "_components.DeleteWorkspace" });
  const remove = useAction(deleteWorkspace);
  return (
    <ResourceRemovalDialog
      label={t("labelDelete")}
      title={t("labelConfirm", { name })}
      description={t("descriptionDelete")}
      cancel={t("labelCancel")}
      errorMessage={t("errorDelete")}
      onOpen={remove.reset}
      hasErrored={remove.hasErrored}
      isPending={remove.isPending}
      onConfirm={() => remove.execute({ workspaceId })}
    />
  );
}
