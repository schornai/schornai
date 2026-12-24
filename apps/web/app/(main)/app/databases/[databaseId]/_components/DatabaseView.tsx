"use client";

import { Activity, useEffect, useEffectEvent, useId, useState } from "react";
import {
  Database,
  Info,
  LockKeyhole,
  Pencil,
  Plus,
  Table2,
} from "lucide-react";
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
import {
  accessForTable,
  accessModesForTable,
} from "@schornio/aibox-package-database/database/rowAccess";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { DatabaseGrid } from "./DatabaseGrid";
import { DatabaseHistory } from "./DatabaseHistory";
import { DatabaseLoadState } from "./DatabaseLoadState";
import { DatabaseRevisionRoom } from "@/lib/DatabaseRevisionRoom";
import { DatabaseTableAccessFields } from "./DatabaseTableAccessFields";
import { Input } from "@schornio/aibox-package-ui/components/input";
import Link from "next/link";
import type { Preferences } from "@/lib/groupSortView/types";
import type { WorkspaceDatabase } from "@schornio/aibox-package-database/database/_types";
import { addTable } from "../_actions/addTable";
import { databaseAppPath } from "@schornio/aibox-package-utils/appPaths";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

function NewTable({
  databaseId,
  onClose,
}: {
  databaseId: string;
  onClose: () => void;
}) {
  const { t } = useT("databaseTable");
  const id = useId();
  const [access, setAccess] = useState(() => accessForTable({}));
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
      <DialogContent className="max-h-[90dvh] overflow-y-auto data-nested-dialog-open:opacity-40 data-nested-dialog-open:blur-xs sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("labelNewTable")}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const name = new FormData(event.currentTarget).get("name");
            if (typeof name === "string" && !create.isPending)
              create.execute({ databaseId, name, rowAccess: access });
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

function PendingTable({ retry }: { retry: () => void }) {
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 10_000);
    return () => clearTimeout(timer);
  }, []);
  return <DatabaseLoadState onRetry={timedOut ? retry : undefined} />;
}

export function DatabaseView({
  database,
  revision,
  tableId,
  userId,
  canWrite,
  canConfigure,
  preferences,
}: {
  database: WorkspaceDatabase;
  revision?: string;
  tableId?: string;
  userId: string;
  canWrite: boolean;
  canConfigure: boolean;
  preferences?: Preferences;
}) {
  const { t } = useT("databaseTable");
  const [creating, setCreating] = useState(false);
  const table =
    database.tables.find(({ id }) => id === tableId) ?? database.tables[0];
  const router = useRouter();
  const [current, setCurrent] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const visible = !revision || current === revision;
  const refresh = useEffectEvent(() => router.refresh());
  useEffect(() => {
    if (current && current !== revision) refresh();
  }, [current, revision]);
  let expiry = Infinity;
  for (const { lock } of table?.rows ?? [])
    if (lock) expiry = Math.min(expiry, Date.parse(lock.expiresAt));
  // Lease expiry is time-based. A renewal can extend it without changing
  // the visible lock holder or emitting another database notification.
  useEffect(() => {
    if (!visible || !Number.isFinite(expiry)) return;
    const timer = setTimeout(
      () => refresh(),
      Math.min(120000, Math.max(1000, expiry - Date.now() + 500)),
    );
    return () => clearTimeout(timer);
  }, [expiry, visible]);
  // Discard cached history and open editors when a refresh changes access.
  const viewKey = [
    database.id,
    table?.id,
    userId,
    table && JSON.stringify(accessModesForTable(table)),
    revision?.split(".")[0],
    canWrite,
    canConfigure,
  ].join(":");
  // Only a previously verified view may keep its drafts in memory. An
  // interruption hides it until the complete revision matches again.
  const [verifiedView, setVerifiedView] = useState<string>();
  const changedAccess =
    current && current.split(".")[0] !== revision?.split(".")[0];
  const keepDraft = !changedAccess && viewKey === verifiedView;
  function discardDrafts() {
    setVerifiedView(undefined);
    setCreating(false);
  }
  if (verifiedView && (changedAccess || viewKey !== verifiedView))
    discardDrafts();
  if (visible && verifiedView !== viewKey) setVerifiedView(viewKey);
  const path = databaseAppPath(database.id);
  return (
    <>
      {revision && (
        <DatabaseRevisionRoom
          key={attempt}
          databaseId={database.id}
          onRevision={setCurrent}
          onDenied={discardDrafts}
        />
      )}
      {!visible && (
        <PendingTable
          key={`pending-${attempt}`}
          retry={() => {
            setCurrent(null);
            setAttempt((value) => value + 1);
            router.refresh();
          }}
        />
      )}
      {visible && (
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
      )}
      {visible && table && (
        <TabsMainList stickyTop className="mb-3">
          {database.tables.map((item) => (
            <TabsMainTriggerBase
              key={item.id}
              isCurrentView={item.id === table.id}
              nativeButton={false}
              render={<Link href={databaseAppPath(database.id, item.id)} />}
            >
              {accessModesForTable(item).userRead !== "all" ||
              accessModesForTable(item).editorRead !== "all" ? (
                <LockKeyhole aria-label={t("labelReadRules")} />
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
      {(visible || keepDraft) && table && (
        <DatabaseGrid
          key={viewKey}
          database={database}
          table={table}
          userId={userId}
          canWrite={canWrite}
          canConfigure={canConfigure}
          preferences={preferences}
          suspended={visible ? undefined : current ? "refresh" : "interrupted"}
        />
      )}
      {visible && !table && (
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
      {(visible || keepDraft) && canConfigure && creating && (
        <Activity mode={visible ? "visible" : "hidden"}>
          <NewTable
            databaseId={database.id}
            onClose={() => setCreating(false)}
          />
        </Activity>
      )}
    </>
  );
}
