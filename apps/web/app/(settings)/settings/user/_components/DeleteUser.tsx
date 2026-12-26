"use client";

import { ResourceRemovalDialog } from "../../../../_components/ResourceRemovalDialog";
import { deleteUser } from "../_actions/deleteUser";
import { useAction } from "next-safe-action/hooks";
import { useT } from "next-i18next/client";

export function DeleteUser({
  userId,
  name,
  isSSO,
}: {
  userId: string;
  name: string;
  isSSO: boolean;
}) {
  const { t } = useT("settings", { keyPrefix: "_components.DeleteUser" });
  const remove = useAction(deleteUser);
  return (
    <ResourceRemovalDialog
      label={t("labelDelete")}
      title={t("labelConfirm", { name })}
      description={
        isSSO
          ? `${t("descriptionDelete")} ${t("descriptionSSO")}`
          : t("descriptionDelete")
      }
      cancel={t("labelCancel")}
      errorMessage={t("errorDelete")}
      onOpen={remove.reset}
      hasErrored={remove.hasErrored}
      isPending={remove.isPending}
      onConfirm={() => remove.execute({ userId })}
    />
  );
}
