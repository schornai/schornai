"use client";

import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import { ChevronsUpDown, Database, Pencil } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@schornio/aibox-package-ui/components/collapsible";
import { Button } from "@schornio/aibox-package-ui/components/button";
import type { DatabaseCatalog } from "@schornio/aibox-package-database/database/_types";
import type { DatabaseMount } from "@schornio/aibox-package-database/agent/_types";
import { InfoActions } from "../../../_components/InfoActions";
import { InfoTitle } from "../../../_components/InfoTitle";
import Link from "next/link";
import { useState } from "react";
import { useT } from "next-i18next/client";

export function AgentInfoRoleDatabases({
  mounts,
  databases,
  editAgentPathname,
  editRoleId,
}: {
  mounts: DatabaseMount[];
  databases?: DatabaseCatalog;
  editAgentPathname?: string;
  editRoleId?: string;
}) {
  const { t } = useT("agent", {
    keyPrefix: "_components.AgentEditorRoleDatabaseMounts",
  });
  const [open, setOpen] = useState(false);
  const connections = mounts.map((mount) => {
    const db = databases?.find((item) => item.id === mount.databaseId);
    return {
      ...mount,
      databaseName: db?.name ?? (mount.databaseId || t("labelChoose")),
      tableName: mount.tableId
        ? (db?.tables.find((item) => item.id === mount.tableId)?.name ??
          mount.tableId)
        : t("labelAll"),
    };
  });
  const names = new Map(
    connections.map(({ databaseId, databaseName }) => [
      databaseId,
      databaseName,
    ]),
  );

  return (
    <Alert>
      <Database />
      <Collapsible open={open} onOpenChange={setOpen}>
        <InfoTitle>
          <CollapsibleTrigger className="flex-1 text-left">
            {t("labelTitle")}
          </CollapsibleTrigger>
          <InfoActions>
            {editRoleId && (
              <Button
                aria-label={t("labelEdit")}
                nativeButton={false}
                render={
                  <Link
                    href={`${editAgentPathname ?? ""}?view=roles&role-${editRoleId}=databaseMounts#role-${editRoleId}`}
                  />
                }
                size="icon-xs"
                variant="ghost"
              >
                <Pencil />
              </Button>
            )}
            <CollapsibleTrigger
              aria-label={t("labelToggleDetails")}
              render={
                <Button size="icon-xs" variant="ghost">
                  <ChevronsUpDown />
                </Button>
              }
            />
          </InfoActions>
        </InfoTitle>
        <AlertDescription className="wrap-anywhere">
          {!open && (
            <ul>
              {Array.from(names, ([id, name]) => (
                <li key={id}>
                  <strong>{name}</strong>
                </li>
              ))}
            </ul>
          )}
          <CollapsibleContent>
            <dl className="flex flex-col gap-2 pt-2">
              {connections.map(
                ({ id, databaseName, tableName, permission }) => (
                  <div
                    key={id}
                    className="flex flex-wrap justify-between gap-2"
                  >
                    <dt>
                      {databaseName} · {tableName}
                    </dt>
                    <dd>{t(`permission.${permission}`)}</dd>
                  </div>
                ),
              )}
            </dl>
          </CollapsibleContent>
        </AlertDescription>
      </Collapsible>
    </Alert>
  );
}
