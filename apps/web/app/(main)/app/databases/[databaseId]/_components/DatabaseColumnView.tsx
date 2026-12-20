"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@schornio/aibox-package-ui/components/dialog";
import { Columns3, GripVertical, RotateCcw } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import type { ColumnLayout } from "@schornio/aibox-package-database/config/viewPreferences";
import type { DatabaseColumn } from "@schornio/aibox-package-database/database/_types";
import { DragDropProvider } from "@dnd-kit/react";
import { Switch } from "@schornio/aibox-package-ui/components/switch";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { columnLayout } from "./tableDisplay";
import { move } from "@dnd-kit/helpers";
import { useSortable } from "@dnd-kit/react/sortable";
import { useT } from "next-i18next/client";

function ColumnOption({
  column,
  index,
  hidden,
  onToggle,
}: {
  column: DatabaseColumn;
  index: number;
  hidden: boolean;
  onToggle: () => void;
}) {
  const { t } = useT("databaseTable");
  const switchId = useId();
  const { ref, handleRef, isDragging } = useSortable({ id: column.id, index });
  return (
    <li
      ref={ref}
      className={cn(
        "bg-popover flex items-center gap-2 rounded-md border p-1.5 pe-3",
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
  const byId = new Map(columns.map((column) => [column.id, column]));
  const items = columnLayout(columns, draft ?? layout);
  const hidden = layout.filter((item) => item.hidden).length;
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
            {columns.length - hidden}/{columns.length}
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
            if (!event.canceled) setDraft(move(items, event));
          }}
        >
          <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain p-1">
            {items.map(({ id, hidden }, index) => (
              <ColumnOption
                key={id}
                column={byId.get(id)!}
                index={index}
                hidden={hidden}
                onToggle={() =>
                  setDraft(
                    items.map((item) =>
                      item.id === id ? { ...item, hidden: !hidden } : item,
                    ),
                  )
                }
              />
            ))}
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
