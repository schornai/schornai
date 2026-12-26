"use client";

import { Activity, useEffect, useEffectEvent, useId, useState } from "react";
import {
  CalendarDays,
  ChartNoAxesGantt,
  Columns3,
  Database,
  GalleryVerticalEnd,
  Info,
  LockKeyhole,
  PanelsTopLeft,
  Pencil,
  Plus,
  Table2,
} from "lucide-react";
import type {
  DatabaseTable,
  WorkspaceDatabase,
} from "@schornio/aibox-package-database/database/_types";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@schornio/aibox-package-ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@schornio/aibox-package-ui/components/dropdown-menu";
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
import { DatabaseViewContent } from "./DatabaseViewContent";
import { DatabaseViewEditor } from "./DatabaseViewEditor";
import { Input } from "@schornio/aibox-package-ui/components/input";
import Link from "next/link";
import type { Preferences } from "@/lib/groupSortView/types";
import { addTable } from "../_actions/addTable";
import { databaseAppPath } from "@schornio/aibox-package-utils/appPaths";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

const viewIcons = {
  calendar: CalendarDays,
  gantt: ChartNoAxesGantt,
  kanban: Columns3,
  timeline: GalleryVerticalEnd,
};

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
  database: incoming,
  revision,
  tableId,
  viewId,
  userId,
  canWrite,
  canConfigure,
  preferences,
}: {
  database: WorkspaceDatabase;
  revision?: string;
  tableId?: string;
  viewId?: string;
  userId: string;
  canWrite: boolean;
  canConfigure: boolean;
  preferences?: Preferences;
}) {
  const { t } = useT("databaseTable");
  const [creating, setCreating] = useState<"table" | "view">();
  const active =
    incoming.tables.find(({ id }) => id === tableId) ?? incoming.tables[0];
  const router = useRouter();
  const [current, setCurrent] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const verified = !revision || current === revision;
  const refresh = useEffectEvent(() => router.refresh());
  let expiry = Infinity;
  for (const { lock } of active?.rows ?? [])
    if (lock) expiry = Math.min(expiry, Date.parse(lock.expiresAt));
  // Lease expiry is time-based. A renewal can extend it without changing
  // the visible lock holder or emitting another database notification.
  useEffect(() => {
    if (!verified || !Number.isFinite(expiry)) return;
    const timer = setTimeout(
      () => refresh(),
      Math.min(120000, Math.max(1000, expiry - Date.now() + 500)),
    );
    return () => clearTimeout(timer);
  }, [expiry, verified]);
  // Discard cached history and open editors when a refresh changes access.
  const viewKey = [
    incoming.id,
    active?.id,
    active?.views?.find((item) => item.id === viewId)?.id,
    userId,
    active && JSON.stringify(accessModesForTable(active)),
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
    setCreating(undefined);
  }
  if (verifiedView && (changedAccess || viewKey !== verifiedView))
    discardDrafts();
  if (verified && verifiedView !== viewKey) setVerifiedView(viewKey);

  // Server props and socket revisions can arrive in either order. Preserve
  // the last verified snapshot across data-only refreshes on a continuous
  // connection, never across a change of identity, policy, tab or connection.
  const [confirmed, setConfirmed] = useState<{
    database: WorkspaceDatabase;
    revision: string;
    key: string;
  }>();
  if (verified && revision) {
    if (
      confirmed?.database !== incoming ||
      confirmed.revision !== revision ||
      confirmed.key !== viewKey
    )
      setConfirmed({ database: incoming, key: viewKey, revision });
  } else if (confirmed && (!keepDraft || !current || confirmed.key !== viewKey))
    setConfirmed(undefined);
  const background =
    !verified && !!current && keepDraft && confirmed?.key === viewKey;
  const [preview, setPreview] = useState<{
    table: DatabaseTable;
    revision?: string;
  }>();
  if (
    preview &&
    (!keepDraft ||
      (!verified && !background) ||
      (verified && revision !== preview.revision))
  )
    setPreview(undefined);
  // A local action already streams an updated page. Refresh on external
  // changes and if another edit overtakes the action's response.
  useEffect(() => {
    if (!current || current === revision) return;
    if (
      background &&
      (current === confirmed.revision || preview?.revision === revision)
    )
      return;
    refresh();
  }, [current, revision, background, confirmed, preview]);
  useEffect(() => {
    if (!background && !preview) return;
    const timer = setTimeout(() => {
      if (background) setConfirmed(undefined);
      setPreview(undefined);
    }, 5000);
    return () => clearTimeout(timer);
  }, [background, preview]);
  const visible = verified || background;
  const database = background ? confirmed.database : incoming;
  const table =
    preview?.table ??
    (background
      ? database.tables.find((item) => item.id === active?.id)
      : active);
  const view = table?.views?.find((item) => item.id === viewId);
  const path = databaseAppPath(database.id);
  return (
    <>
      {revision && (
        <DatabaseRevisionRoom
          key={attempt}
          databaseId={database.id}
          onRevision={(next) => {
            if (!next) {
              setConfirmed(undefined);
              setPreview(undefined);
            }
            setCurrent(next);
          }}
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
              isCurrentView={!view && item.id === table.id}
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
          {database.tables.flatMap(
            (item) =>
              item.views?.map((saved) => {
                const Icon = viewIcons[saved.kind];
                return (
                  <TabsMainTriggerBase
                    key={item.id + saved.id}
                    isCurrentView={
                      item.id === table.id && saved.id === view?.id
                    }
                    title={item.name + " · " + t(`views.${saved.kind}`)}
                    nativeButton={false}
                    render={
                      <Link
                        href={databaseAppPath(database.id, item.id, saved.id)}
                      />
                    }
                  >
                    <Icon />
                    {saved.name}
                  </TabsMainTriggerBase>
                );
              }) ?? [],
          )}
          {canConfigure && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <TabsMainTriggerBase
                    aria-label={t("views.labelAdd")}
                    title={t("views.labelAdd")}
                  />
                }
              >
                <Plus />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto min-w-44">
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={() => setCreating("table")}>
                    <Table2 />
                    {t("labelNewTable")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setCreating("view")}>
                    <PanelsTopLeft />
                    {t("views.labelNew")}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </TabsMainList>
      )}
      {(visible || keepDraft) && table && view && (
        <Activity mode={visible ? "visible" : "hidden"}>
          <DatabaseViewContent
            key={viewKey}
            database={database}
            table={table}
            view={view}
            previewing={!!preview}
            onPreview={(updatedTable, saved) => {
              const next = { revision, table: updatedTable };
              setPreview(next);
              void saved.then((ok) => {
                if (!ok || !revision)
                  setPreview((pending) =>
                    pending === next ? undefined : pending,
                  );
              });
            }}
            userId={userId}
            canConfigure={canConfigure}
            canWrite={canWrite}
          />
        </Activity>
      )}
      {(visible || keepDraft) && table && !view && (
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
            <Button onClick={() => setCreating("table")}>
              <Plus />
              {t("labelNewTable")}
            </Button>
          )}
        </Empty>
      )}
      {(visible || keepDraft) && canConfigure && creating && (
        <Activity mode={visible ? "visible" : "hidden"}>
          {creating === "view" && table ? (
            <DatabaseViewEditor
              database={database}
              table={table}
              onClose={() => setCreating(undefined)}
            />
          ) : (
            <NewTable
              databaseId={database.id}
              onClose={() => setCreating(undefined)}
            />
          )}
        </Activity>
      )}
    </>
  );
}
