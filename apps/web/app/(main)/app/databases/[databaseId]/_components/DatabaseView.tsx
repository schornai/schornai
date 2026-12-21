"use client";

import {
  Database,
  Info,
  LockKeyhole,
  Pencil,
  Plus,
  Table2,
} from "lucide-react";
import type {
  DatabaseTable,
  WorkspaceDatabase,
} from "@schornio/aibox-package-database/database/_types";
import {
  DatabaseTableAccessFields,
  type TableAccess,
} from "./DatabaseTableAccessFields";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@schornio/aibox-package-ui/components/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@schornio/aibox-package-ui/components/empty";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@schornio/aibox-package-ui/components/field";
import {
  HeaderMain,
  HeaderMainAsideContent,
  HeaderMainContent,
} from "@schornio/aibox-package-ui/components/header-main";
import {
  TabsMainList,
  TabsMainTriggerBase,
} from "../../../../../_components/TabsMain";
import { useEffect, useEffectEvent, useId, useState } from "react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { DatabaseGrid } from "./DatabaseGrid";
import { DatabaseHistory } from "./DatabaseHistory";
import { Input } from "@schornio/aibox-package-ui/components/input";
import Link from "next/link";
import type { Preferences } from "@/lib/groupSortView/types";
import { RealtimeRoom } from "@/lib/RealtimeRoom";
import { addTable } from "../_actions/addTable";
import { databaseAppPath } from "@schornio/aibox-package-utils/appPaths";
import { getDatabaseDocumentName } from "@schornio/aibox-package-database/database/_realtime";
import { getDatabaseUpdates } from "@schornio/aibox-realtime/documents/database/_schema";
import { useAction } from "next-safe-action/hooks";
import { useHocuspocusProvider } from "@hocuspocus/provider-react";
import { useRealtimeMap } from "@/lib/useRealtimeMap";
import { useRealtimeRoomConnected } from "@/lib/useRealtimeRoomConnected";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

function Updates({ table }: { table?: DatabaseTable }) {
  const provider = useHocuspocusProvider();
  const revision = useRealtimeMap(getDatabaseUpdates(provider.document)).get(
    "revision",
  );
  const connected = useRealtimeRoomConnected();
  const router = useRouter();
  const { t } = useT("databaseTable");
  const refresh = useEffectEvent(() => router.refresh());
  useEffect(() => {
    if (connected) refresh();
  }, [connected, revision]);
  // A closed browser cannot release a lease. Its expiry does not itself produce a realtime event.
  useEffect(() => {
    let expiry = Infinity;
    for (const { lock } of table?.rows ?? [])
      if (lock) expiry = Math.min(expiry, Date.parse(lock.expiresAt));
    if (!Number.isFinite(expiry)) return;
    const timer = setTimeout(
      () => refresh(),
      Math.min(120000, Math.max(1000, expiry - Date.now() + 500)),
    );
    return () => clearTimeout(timer);
  }, [table]);
  return connected ? null : (
    <p role="status" className="text-muted-foreground text-center text-sm">
      {t("descriptionConnecting")}
    </p>
  );
}

function NewTable({
  databaseId,
  onClose,
}: {
  databaseId: string;
  onClose: () => void;
}) {
  const { t } = useT("databaseTable");
  const id = useId();
  const [access, setAccess] = useState<TableAccess>({
    editorsReadOnly: false,
    ownRowsOnly: false,
  });
  const router = useRouter();
  const create = useAction(addTable, {
    onSuccess: ({ data }) => {
      onClose();
      router.push(databaseAppPath(databaseId, data.id));
    },
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !create.isPending) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("labelNewTable")}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const name = new FormData(event.currentTarget).get("name");
            if (typeof name === "string" && !create.isPending)
              create.execute({ databaseId, name, ...access });
          }}
        >
          <FieldGroup>
            <Field data-invalid={create.hasErrored}>
              <FieldLabel htmlFor={id}>{t("labelName")}</FieldLabel>
              <Input
                id={id}
                autoFocus
                name="name"
                required
                disabled={create.isPending}
                maxLength={200}
                aria-invalid={create.hasErrored}
              />
              {create.hasErrored && <FieldError>{t("errorTable")}</FieldError>}
            </Field>
            <DatabaseTableAccessFields
              value={access}
              onChange={setAccess}
              disabled={create.isPending}
            />
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={create.isPending}
            >
              {t("labelCancel")}
            </Button>
            <ButtonAction
              type="submit"
              isPending={create.isPending}
              hasErrored={create.hasErrored}
            >
              <Plus />
              {t("labelCreate")}
            </ButtonAction>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DatabaseView({
  database,
  tableId,
  canWrite,
  canConfigure,
  preferences,
}: {
  database: WorkspaceDatabase;
  tableId?: string;
  canWrite: boolean;
  canConfigure: boolean;
  preferences?: Preferences;
}) {
  const { t } = useT("databaseTable");
  const [creating, setCreating] = useState(false);
  const table =
    database.tables.find(({ id }) => id === tableId) ?? database.tables[0];
  // Discard cached history and open editors when a refresh changes access.
  const viewKey =
    table &&
    [
      table.id,
      !!table.ownRowsOnly,
      !!table.editorsReadOnly,
      canWrite,
      canConfigure,
    ].join(":");
  const path = databaseAppPath(database.id);
  return (
    <>
      <HeaderMain appColor={database.color}>
        <HeaderMainContent>
          <Database />
          {database.name}
        </HeaderMainContent>
        <HeaderMainAsideContent>
          {table && canWrite && (
            <DatabaseHistory
              key={viewKey}
              databaseId={database.id}
              table={table}
              canConfigure={canConfigure}
            />
          )}
          {canConfigure && (
            <Button
              nativeButton={false}
              render={<Link href={path + "/edit"} />}
              variant="ghost"
              size="icon"
              aria-label={t("labelEditDatabase")}
              title={t("labelEditDatabase")}
            >
              <Pencil />
            </Button>
          )}
          <Button
            nativeButton={false}
            render={<Link href={path + "/info"} />}
            variant="ghost"
            size="icon"
            aria-label={t("labelInfo")}
            title={t("labelInfo")}
          >
            <Info />
          </Button>
        </HeaderMainAsideContent>
      </HeaderMain>
      {table && (
        <TabsMainList stickyTop className="mb-3">
          {database.tables.map((item) => (
            <TabsMainTriggerBase
              key={item.id}
              isCurrentView={item.id === table.id}
              nativeButton={false}
              render={<Link href={databaseAppPath(database.id, item.id)} />}
            >
              {item.ownRowsOnly ? (
                <LockKeyhole aria-label={t("labelOwnRowsOnly")} />
              ) : (
                <Table2 />
              )}
              {item.name}
            </TabsMainTriggerBase>
          ))}
          {canConfigure && (
            <TabsMainTriggerBase
              aria-label={t("labelNewTable")}
              title={t("labelNewTable")}
              onClick={() => setCreating(true)}
            >
              <Plus />
            </TabsMainTriggerBase>
          )}
        </TabsMainList>
      )}
      <RealtimeRoom name={getDatabaseDocumentName(database.id)}>
        <Updates table={table} />
      </RealtimeRoom>
      {table ? (
        <DatabaseGrid
          key={viewKey}
          database={database}
          table={table}
          canWrite={canWrite}
          canConfigure={canConfigure}
          preferences={preferences}
        />
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Table2 />
            </EmptyMedia>
            <EmptyTitle>{t("labelEmptyDatabase")}</EmptyTitle>
            <EmptyDescription>
              {t(canConfigure ? "descriptionFirstTable" : "descriptionNoTable")}
            </EmptyDescription>
          </EmptyHeader>
          {canConfigure && (
            <Button onClick={() => setCreating(true)}>
              <Plus />
              {t("labelNewTable")}
            </Button>
          )}
        </Empty>
      )}
      {canConfigure && creating && (
        <NewTable databaseId={database.id} onClose={() => setCreating(false)} />
      )}
    </>
  );
}
