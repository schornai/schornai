"use client";

import { Columns3, GripVertical, RotateCcw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@schornio/aibox-package-ui/components/dialog";
import { columnLayout, displayedLayout } from "./tableDisplay";
import { useId, useState } from "react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import type { ColumnLayout } from "@schornio/aibox-package-database/config/viewPreferences";
import type { DatabaseColumn } from "@schornio/aibox-package-database/database/_types";
import { DragDropProvider } from "@dnd-kit/react";
import { Switch } from "@schornio/aibox-package-ui/components/switch";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { move } from "@dnd-kit/helpers";
import { useSortable } from "@dnd-kit/react/sortable";
import { useT } from "next-i18next/client";

function ColumnOption({
  column,
  index,
  hidden,
  onToggle,
  timeName,
  separateTime,
  onSeparateTime,
}: {
  column: DatabaseColumn;
  index: number;
  hidden: boolean;
  onToggle: () => void;
  timeName?: string;
  separateTime?: boolean;
  onSeparateTime: (separate: boolean) => void;
}) {
  const { t } = useT("databaseTable");
  const switchId = useId();
  const { ref, handleRef, isDragging } = useSortable({ id: column.id, index });
  return (
    <li
      ref={ref}
      className={cn(
        "bg-popover flex flex-wrap items-center gap-2 rounded-md border p-1.5 pe-3",
        isDragging && "border-ring shadow-md",
      )}
    >
      <Button
        ref={handleRef}
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground cursor-grab touch-none active:cursor-grabbing"
        aria-label={t("labelMoveColumn", { name: column.name })}
      >
        <GripVertical />
      </Button>
      <label
        htmlFor={switchId}
        className={cn(
          "min-w-0 flex-1 cursor-pointer wrap-anywhere",
          hidden && "text-muted-foreground",
        )}
      >
        {column.name}
      </label>
      <Switch id={switchId} checked={!hidden} onCheckedChange={onToggle} />
      {timeName && (
        <label className="flex w-full cursor-pointer items-center justify-between gap-2 ps-10 pb-1 text-sm">
          <span className="text-muted-foreground min-w-0 wrap-anywhere">
            {t("labelSeparateTime", { name: timeName })}
          </span>
          <Switch checked={!!separateTime} onCheckedChange={onSeparateTime} />
        </label>
      )}
    </li>
  );
}

export function DatabaseColumnView({
  columns,
  layout,
  onApply,
}: {
  columns: DatabaseColumn[];
  layout: ColumnLayout;
  onApply: (layout: ColumnLayout) => void;
}) {
  const { t } = useT("databaseTable");
  const [draft, setDraft] = useState<ColumnLayout>();
  const items = columnLayout(columns, draft ?? layout);
  const { byId, items: options, merged } = displayedLayout(columns, items);
  const applied = draft ? displayedLayout(columns, layout).items : options;
  const hidden = applied.filter((item) => item.hidden).length;
  const update = (id: string, patch: Partial<ColumnLayout[number]>) =>
    setDraft(
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  return (
    <Dialog
      open={!!draft}
      onOpenChange={(open) => setDraft(open ? layout : undefined)}
    >
      <DialogTrigger
        render={
          <Button variant="outline" size="sm" disabled={!columns.length} />
        }
      >
        <Columns3 />
        {t("labelView")}
        {hidden > 0 && (
          <span className="text-muted-foreground tabular-nums">
            {applied.length - hidden}/{applied.length}
          </span>
        )}
      </DialogTrigger>
      <DialogContent className="flex max-h-[85dvh] flex-col">
        <DialogHeader>
          <DialogTitle>{t("labelView")}</DialogTitle>
          <DialogDescription>{t("descriptionView")}</DialogDescription>
        </DialogHeader>
        <DragDropProvider
          onDragEnd={(event) => {
            if (event.canceled) return;
            const reordered = move(options, event);
            let index = 0;
            setDraft(
              items.map((item) =>
                merged.has(item.id) ? item : reordered[index++]!,
              ),
            );
          }}
        >
          <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain p-1">
            {options.map(({ id, hidden, separateTime }, index) => {
              const column = byId.get(id)!;
              return (
                <ColumnOption
                  key={id}
                  column={column}
                  index={index}
                  hidden={hidden}
                  timeName={
                    column.timeColumnId && byId.get(column.timeColumnId)?.name
                  }
                  separateTime={separateTime}
                  onSeparateTime={(separateTime) =>
                    update(id, { separateTime })
                  }
                  onToggle={() => update(id, { hidden: !hidden })}
                />
              );
            })}
          </ul>
        </DragDropProvider>
        <DialogFooter>
          <Button
            variant="ghost"
            className="sm:me-auto"
            onClick={() => setDraft(columnLayout(columns))}
          >
            <RotateCcw />
            {t("labelDefaultColumns")}
          </Button>
          <Button variant="outline" onClick={() => setDraft(undefined)}>
            {t("labelCancel")}
          </Button>
          <Button
            onClick={() => {
              onApply(items);
              setDraft(undefined);
            }}
          >
            {t("labelApply")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
