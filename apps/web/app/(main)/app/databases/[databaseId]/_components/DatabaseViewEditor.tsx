"use client";

import type {
  DatabaseColumn,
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
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@schornio/aibox-package-ui/components/field";
import { Plus, Save } from "lucide-react";
import {
  type SavedDatabaseView,
  resolveView,
  viewFields,
} from "@schornio/aibox-package-database/database/views";
import { useId, useState } from "react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { DatabaseChoice } from "./DatabaseChoice";
import { Input } from "@schornio/aibox-package-ui/components/input";
import { databaseAppPath } from "@schornio/aibox-package-utils/appPaths";
import { saveDatabaseView } from "../_actions/saveDatabaseView";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";

const kinds = ["calendar", "kanban", "timeline", "gantt"] as const;
const options = (columns: { id: string; name: string }[]) =>
  columns.map(({ id, name }) => ({ label: name, value: id }));

export function DatabaseViewEditor({
  database,
  table,
  view,
  onClose,
}: {
  database: WorkspaceDatabase;
  table: DatabaseTable;
  view?: SavedDatabaseView;
  onClose: () => void;
}) {
  const { t } = useT("databaseTable");
  const router = useRouter();
  const nameId = useId();
  // Keep the original definition for conflict detection across realtime refreshes.
  const [expectedView] = useState(view);
  const [name, setName] = useState(view?.name ?? "");
  const [kind, setKind] = useState<SavedDatabaseView["kind"]>(
    view?.kind ?? "calendar",
  );
  const [tableId, setTableId] = useState(table.id);
  const [title, setTitle] = useState(view?.titleColumnId ?? "");
  const [start, setStart] = useState(
    view?.kind === "calendar"
      ? view.dateColumnId
      : view && "startColumnId" in view
        ? view.startColumnId
        : "",
  );
  const [end, setEnd] = useState(
    view && "endColumnId" in view ? view.endColumnId : "",
  );
  const [group, setGroup] = useState(
    view?.kind === "kanban" ? view.groupColumnId : "",
  );
  const [progress, setProgress] = useState(
    view?.kind === "gantt" ? (view.progressColumnId ?? "") : "",
  );
  const [predecessor, setPredecessor] = useState(
    view?.kind === "gantt" ? (view.predecessorColumnId ?? "") : "",
  );
  const action = useAction(saveDatabaseView, {
    onSuccess: ({ data, input }) => {
      onClose();
      router.push(databaseAppPath(database.id, input.tableId, data.id));
    },
  });
  const source = database.tables.find((item) => item.id === tableId);
  const columns = source?.columns ?? [];
  const dates = columns.filter(viewFields.date);
  const groups = columns.filter(viewFields.group);
  const ends = columns.filter((c) => c.id !== start && viewFields.end(c));
  const percentages = columns.filter(viewFields.progress);
  const predecessors = columns.filter((column) =>
    viewFields.predecessor(column, tableId),
  );
  const period = kind === "timeline" || kind === "gantt";
  const settings =
    kind === "calendar"
      ? { dateColumnId: start, kind }
      : kind === "kanban"
        ? { groupColumnId: group, kind }
        : {
            endColumnId: end,
            kind,
            startColumnId: start,
            ...(kind === "gantt" && progress
              ? { progressColumnId: progress }
              : {}),
            ...(kind === "gantt" && predecessor
              ? { predecessorColumnId: predecessor }
              : {}),
          };
  const draft = {
    ...settings,
    name: name.trim(),
    ...(title ? { titleColumnId: title } : {}),
  };
  const duplicate = source?.views?.some(
    (item) => item.id !== expectedView?.id && item.name === draft.name,
  );
  const ready =
    !!draft.name && !duplicate && !!resolveView(columns, draft, tableId);
  const pending = action.isPending;
  function columnChoice(
    label: string,
    value: string,
    items: DatabaseColumn[],
    setValue: (id: string) => void,
    placeholder = t("views.labelChoose"),
  ) {
    return (
      <DatabaseChoice
        label={label}
        value={value || "none"}
        disabled={pending}
        options={[{ label: placeholder, value: "none" }, ...options(items)]}
        onChange={(next) => {
          if (action.hasErrored) action.reset();
          setValue(next === "none" ? "" : next);
        }}
      />
    );
  }
  const timeId = dates.find((d) => d.id === start)?.timeColumnId;
  const linkedTime = columns.find((c) => c.id === timeId);
  const missing =
    kind === "kanban"
      ? !groups.length
      : !dates.length ||
        (period &&
          dates.length < 2 &&
          !columns.some((c) => c.type === "duration"));
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t(expectedView ? "views.labelEdit" : "views.labelNew")}
          </DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onChange={() => {
            if (action.hasErrored) action.reset();
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (ready && !pending)
              action.execute({
                databaseId: database.id,
                expectedView,
                tableId,
                view: draft,
              });
          }}
        >
          <FieldGroup>
            <Field data-invalid={!!duplicate}>
              <FieldLabel htmlFor={nameId}>{t("labelName")}</FieldLabel>
              <Input
                id={nameId}
                autoFocus
                required
                maxLength={200}
                disabled={pending}
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={!!duplicate}
              />
              {duplicate && (
                <FieldError>{t("views.errorDuplicate")}</FieldError>
              )}
            </Field>
            <DatabaseChoice
              label={t("views.labelSource")}
              value={tableId}
              disabled={pending || !!expectedView}
              options={options(database.tables)}
              onChange={(next) => {
                if (next === tableId) return;
                setTableId(next);
                setTitle("");
                setStart("");
                setEnd("");
                setGroup("");
                setProgress("");
                setPredecessor("");
              }}
            />
            <DatabaseChoice
              label={t("views.labelKind")}
              value={kind}
              disabled={pending}
              options={kinds.map((value) => ({
                label: t(`views.${value}`),
                value,
              }))}
              onChange={(next) =>
                setKind(kinds.find((value) => value === next) ?? kind)
              }
            />
            {missing ? (
              <FieldDescription role="status">
                {t(
                  kind === "kanban"
                    ? "views.descriptionGroup"
                    : period
                      ? "views.descriptionRange"
                      : "views.descriptionDate",
                )}
              </FieldDescription>
            ) : (
              <>
                {kind === "kanban" ? (
                  columnChoice(t("views.labelGroup"), group, groups, setGroup)
                ) : (
                  <>
                    {columnChoice(
                      t(period ? "views.labelStart" : "views.labelDate"),
                      start,
                      dates,
                      (next) => {
                        setStart(next);
                        if (next === end) setEnd("");
                      },
                    )}
                    {linkedTime && (
                      <FieldDescription>
                        {t("views.descriptionTime", { name: linkedTime.name })}
                      </FieldDescription>
                    )}
                    {period &&
                      columnChoice(t("views.labelEnd"), end, ends, setEnd)}
                    {kind === "gantt" &&
                      (!!percentages.length || !!progress) &&
                      columnChoice(
                        t("views.labelProgress"),
                        progress,
                        percentages,
                        setProgress,
                        t("views.labelNone"),
                      )}
                    {kind === "gantt" &&
                      (!!predecessors.length || !!predecessor) &&
                      columnChoice(
                        t("views.labelPredecessor"),
                        predecessor,
                        predecessors,
                        setPredecessor,
                        t("views.labelNoPredecessor"),
                      )}
                  </>
                )}
                {columnChoice(
                  t("views.labelTitle"),
                  title,
                  columns,
                  setTitle,
                  t("views.labelAuto"),
                )}
              </>
            )}
            {action.hasErrored && (
              <FieldError role="alert">{t("views.errorSave")}</FieldError>
            )}
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={onClose}
            >
              {t("labelCancel")}
            </Button>
            <ButtonAction
              type="submit"
              disabled={!ready}
              isPending={pending}
              hasErrored={action.hasErrored}
            >
              {expectedView ? <Save /> : <Plus />}
              {t(expectedView ? "labelSave" : "labelCreate")}
            </ButtonAction>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
