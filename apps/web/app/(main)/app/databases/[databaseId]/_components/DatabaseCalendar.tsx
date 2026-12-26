"use client";

import {
  type CalendarPeriod,
  adjacentPeriod,
  calendarEntries,
  localToday,
  monthDays,
  weekDays,
} from "./calendarDates";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type {
  DatabaseColumn,
  DatabaseRow,
  DatabaseTable,
} from "@schornio/aibox-package-database/database/_types";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@schornio/aibox-package-ui/components/dialog";
import {
  DragDropProvider,
  PointerSensor,
  useDraggable,
  useDroppable,
} from "@dnd-kit/react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@schornio/aibox-package-ui/components/field";
import {
  Fragment,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@schornio/aibox-package-ui/components/tabs";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { Input } from "@schornio/aibox-package-ui/components/input";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { useT } from "next-i18next/client";

type CalendarProps = {
  table: DatabaseTable;
  dateColumn: DatabaseColumn;
  label: (row: DatabaseRow) => string;
  canMove: (row: DatabaseRow) => boolean;
  onMove: (row: DatabaseRow, values: DatabaseRow["values"]) => Promise<boolean>;
  isPending?: boolean;
  hasErrored?: boolean;
  initialDate?: string;
};

function Entry({
  row,
  label,
  prefix,
  onOpen,
}: {
  row: DatabaseRow;
  label: string;
  prefix: string;
  onOpen?: () => void;
}) {
  const { ref, isDragging } = useDraggable({ disabled: !onOpen, id: row.id });
  const title = [prefix, label].filter(Boolean).join(" · ");
  const className = cn(
    "bg-primary/10 text-foreground border-primary/60 flex w-full min-w-0 items-center gap-1 rounded border-s-2 px-1.5 py-1 text-start text-xs",
    onOpen &&
      "hover:bg-primary/20 focus-visible:ring-ring cursor-grab touch-none select-none focus-visible:ring-2 active:cursor-grabbing",
    isDragging && "bg-popover shadow-md",
  );
  const content = (
    <>
      {prefix && (
        <span className="shrink-0 font-semibold tabular-nums">{prefix}</span>
      )}
      <span className="truncate">{label}</span>
    </>
  );
  return onOpen ? (
    <button
      ref={ref}
      type="button"
      className={className}
      title={title}
      onClick={onOpen}
    >
      {content}
    </button>
  ) : (
    <div title={title} className={className}>
      {content}
    </div>
  );
}

type Slot = { day: string; hour?: number | null };
function DropSlot({
  day,
  hour,
  className,
  children,
}: Slot & {
  className: string;
  children: ReactNode;
}) {
  const { ref, isDropTarget } = useDroppable({
    data: { day, hour },
    id: day + "/" + String(hour),
  });
  return (
    <div
      ref={ref}
      className={cn(
        "min-w-0",
        className,
        isDropTarget && "bg-primary/15 ring-primary ring-2 ring-inset",
      )}
    >
      {children}
    </div>
  );
}

export function DatabaseCalendar({
  table,
  dateColumn,
  label,
  canMove,
  onMove,
  isPending,
  hasErrored,
  initialDate,
}: CalendarProps) {
  const { t, i18n } = useT("databaseTable");
  const field = useId();
  const { byDay, clock, drop, entryDate, initialDay, move } = calendarEntries(
    table.rows,
    dateColumn,
  );
  const today = initialDate ?? localToday();
  const [day, setDay] = useState(() => initialDay(today));
  const [period, setPeriod] = useState<CalendarPeriod>("month");
  const [editing, setEditing] = useState<DatabaseRow>();
  // Keep the original values for conflict detection, but discard the draft
  // when the row is no longer visible after a realtime refresh.
  if (editing && !table.rows.some((row) => row.id === editing.id))
    setEditing(undefined);
  const schedule = useRef<HTMLDivElement>(null);
  const firstHour = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const viewport = schedule.current;
    const hour = firstHour.current;
    if (viewport)
      viewport.scrollTop = hour
        ? hour.offsetTop - viewport.clientHeight / 2
        : 0;
  }, [day, period]);
  const timeId = dateColumn.timeColumnId;
  const week = weekDays(day);
  const month = day.slice(0, 7);
  const year = day.slice(0, 4);
  const undated = byDay.get("");
  const formatter = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { timeZone: "UTC", ...options });
  const full = formatter({ dateStyle: "full" });
  const weekday = formatter({ weekday: "short" });
  const monthName = formatter({ month: "long" });
  const date = formatter({ dateStyle: "medium" });
  const heading = {
    day: full.format(new Date(day)),
    month: formatter({ month: "long", year: "numeric" }).format(new Date(day)),
    week: date.formatRange(new Date(week[0]!), new Date(week[6]!)),
    year,
  }[period];

  function openDay(target: string) {
    setDay(target);
    setPeriod("day");
  }
  async function save(form: FormData) {
    if (!editing || isPending || !canMove(editing)) return;
    const target = form.get("day");
    const time = form.get("time") ?? "";
    if (typeof target !== "string" || typeof time !== "string") return;
    const values = move(editing, target, time);
    if (!values || (await onMove(editing, values))) {
      setDay(target);
      setEditing(undefined);
    }
  }
  function entry(row: DatabaseRow) {
    const prefix =
      period === "year" && entryDate(row)
        ? date.format(new Date(entryDate(row)))
        : clock(row);
    return (
      <Entry
        key={row.id}
        row={row}
        prefix={prefix}
        label={label(row)}
        onOpen={canMove(row) && !isPending ? () => setEditing(row) : undefined}
      />
    );
  }

  function renderMonth(key: string) {
    const compact = period === "year";
    const days = monthDays(key);
    const rows = compact
      ? days.flatMap((value) =>
          value.startsWith(key) ? (byDay.get(value) ?? []) : [],
        )
      : [];
    function openMonth() {
      setDay(key + "-01");
      setPeriod("month");
    }
    return (
      <div
        key={key}
        className={cn(
          "flex flex-col overflow-hidden rounded-xl border",
          compact ? "gap-1 p-2" : "min-w-2xl",
        )}
      >
        {compact && (
          <Button
            variant="ghost"
            size="sm"
            className="justify-between"
            onClick={openMonth}
          >
            {monthName.format(new Date(key + "-01"))}
            {!!rows.length && (
              <span className="text-muted-foreground tabular-nums">
                {rows.length}
              </span>
            )}
          </Button>
        )}
        <div className="grid grid-cols-7">
          {week.map((value) => (
            <div
              key={value}
              className={cn(
                "text-muted-foreground text-center text-xs font-medium",
                !compact && "bg-muted/50 py-2",
              )}
            >
              {weekday.format(new Date(value))}
            </div>
          ))}
          {days.map((value, index) => {
            const outside = !value.startsWith(key);
            if ((compact && outside) || value.length !== 10)
              return <div key={index} />;
            const entries = byDay.get(value) ?? [];
            return (
              <DropSlot
                key={value}
                day={value}
                className={cn(
                  "flex flex-col items-center",
                  !compact && "min-h-28 gap-1 border-t p-1",
                  !compact && index % 7 !== 0 && "border-s",
                  !compact && (outside || index % 7 > 4) && "bg-muted/40",
                  outside && "text-muted-foreground",
                )}
              >
                <button
                  type="button"
                  title={full.format(new Date(value))}
                  aria-label={full.format(new Date(value))}
                  aria-current={value === today ? "date" : undefined}
                  className={cn(
                    "hover:bg-muted focus-visible:ring-ring size-7 cursor-pointer rounded-full text-xs tabular-nums focus-visible:ring-2",
                    compact &&
                      entries.length > 0 &&
                      "bg-primary/15 font-bold underline underline-offset-2",
                    value === today &&
                      "bg-primary text-primary-foreground hover:bg-primary/85",
                  )}
                  onClick={() => openDay(value)}
                >
                  {Number(value.slice(-2))}
                </button>
                {!compact && entries.slice(0, 3).map(entry)}
                {!compact && entries.length > 3 && (
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => openDay(value)}
                  >
                    {t("calendar.labelMore", { count: entries.length - 3 })}
                  </Button>
                )}
              </DropSlot>
            );
          })}
        </div>
        {rows.slice(0, 2).map(entry)}
        {rows.length > 2 && (
          <Button size="xs" variant="ghost" onClick={openMonth}>
            {t("calendar.labelMore", { count: rows.length - 2 })}
          </Button>
        )}
      </div>
    );
  }

  function renderSchedule() {
    const days =
      period === "day" ? [day] : week.filter((value) => value.length === 10);
    const slots = days.map((value) =>
      Map.groupBy(byDay.get(value) ?? [], (row) => {
        const time = clock(row);
        return time ? Number(time.slice(0, 2)) : null;
      }),
    );
    const hours = timeId ? Array.from({ length: 24 }, (_, hour) => hour) : [];
    const first = hours.find((hour) =>
      slots.some((daySlots) => daySlots.has(hour)),
    );
    return (
      <div
        ref={schedule}
        className="relative max-h-[70dvh] overflow-auto rounded-xl border"
      >
        <div
          className={cn("grid", period === "week" && "min-w-3xl")}
          style={{
            gridTemplateColumns:
              (timeId ? "5.5rem " : "") +
              "repeat(" +
              days.length +
              ", minmax(0, 1fr))",
          }}
        >
          <div className="bg-background sticky top-0 z-10 col-span-full grid grid-cols-subgrid shadow-xs">
            {timeId && <div className="bg-background sticky start-0" />}
            {days.map((value) => (
              <Button
                key={value}
                variant={value === today ? "secondary" : "ghost"}
                aria-current={value === today ? "date" : undefined}
                onClick={() => openDay(value)}
              >
                {weekday.format(new Date(value))} {Number(value.slice(-2))}
              </Button>
            ))}
            {timeId && (
              <div className="text-muted-foreground bg-background sticky start-0 flex items-center justify-center border-t px-1 text-xs">
                {t("calendar.labelAllDay")}
              </div>
            )}
            {days.map((value, index) => (
              <DropSlot
                key={value + "-all"}
                day={value}
                hour={null}
                className={cn(
                  "flex min-h-12 flex-col gap-1 border-s border-t p-1",
                  timeId ? "max-h-36 overflow-y-auto" : "min-h-48",
                  !timeId && !index && "border-s-0",
                )}
              >
                {slots[index]!.get(null)?.map(entry)}
              </DropSlot>
            ))}
          </div>
          {hours.map((hour) => (
            <Fragment key={hour}>
              <div
                ref={hour === first ? firstHour : undefined}
                className="text-muted-foreground bg-background sticky start-0 border-t p-2 text-center text-xs tabular-nums"
              >
                {String(hour).padStart(2, "0")}:00
              </div>
              {days.map((value, index) => (
                <DropSlot
                  key={value}
                  day={value}
                  hour={hour}
                  className={cn(
                    "flex min-h-12 flex-col gap-1 border-s border-t p-1",
                    value === today && "bg-muted/30",
                  )}
                >
                  {slots[index]!.get(hour)?.map(entry)}
                </DropSlot>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    );
  }

  return (
    <DragDropProvider<Slot>
      sensors={[PointerSensor]}
      onDragEnd={({ canceled, operation: { source, target } }) => {
        if (canceled || !target || isPending) return;
        const row = table.rows.find((item) => item.id === source?.id);
        if (!row || !canMove(row)) return;
        const values = drop(row, target.data.day, target.data.hour);
        if (values) void onMove(row, values);
      }}
    >
      <Tabs
        value={period}
        onValueChange={(value) => setPeriod(value as CalendarPeriod)}
        className="min-w-0 gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              className="me-1"
              onClick={() => setDay(today)}
            >
              {t("calendar.labelToday")}
            </Button>
            {[-1, 1].map((step) => {
              const next = adjacentPeriod(day, period, step);
              const Icon = step === -1 ? ChevronLeft : ChevronRight;
              const title = t(
                step === -1 ? "calendar.labelPrevious" : "calendar.labelNext",
              );
              return (
                <Button
                  key={step}
                  size="icon-sm"
                  variant="ghost"
                  aria-label={title}
                  title={title}
                  disabled={!next}
                  onClick={() => next && setDay(next)}
                >
                  <Icon className="rtl:rotate-180" />
                </Button>
              );
            })}
            <h3 aria-live="polite" className="ms-1 font-medium">
              {heading}
            </h3>
          </div>
          <TabsList aria-label={t("calendar.labelPeriod")}>
            {(["day", "week", "month", "year"] as const).map((value) => (
              <TabsTrigger key={value} value={value}>
                {t(`calendar.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent key={period} value={period}>
          {period === "year" ? (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-3">
              {Array.from({ length: 12 }, (_, index) =>
                renderMonth(year + "-" + String(index + 1).padStart(2, "0")),
              )}
            </div>
          ) : period === "month" ? (
            <div className="overflow-x-auto">{renderMonth(month)}</div>
          ) : (
            renderSchedule()
          )}
        </TabsContent>
        {undated && (
          <details className="rounded-lg border p-2">
            <summary className="cursor-pointer text-sm">
              {t("calendar.labelUndated", { count: undated.length })}
            </summary>
            <div className="mt-2 grid max-h-48 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
              {undated.map(entry)}
            </div>
          </details>
        )}
      </Tabs>
      {editing && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !isPending) setEditing(undefined);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="pe-5 wrap-anywhere">
                {label(editing)}
              </DialogTitle>
            </DialogHeader>
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void save(new FormData(event.currentTarget));
              }}
            >
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor={field}>{dateColumn.name}</FieldLabel>
                  <Input
                    id={field}
                    type="date"
                    name="day"
                    required
                    max="9999-12-31"
                    disabled={isPending}
                    defaultValue={entryDate(editing)}
                  />
                </Field>
                {timeId && (
                  <Field>
                    <FieldLabel htmlFor={field + "-time"}>
                      {t("types.time")}
                    </FieldLabel>
                    <Input
                      id={field + "-time"}
                      type="time"
                      step={1}
                      name="time"
                      disabled={isPending}
                      defaultValue={clock(editing)}
                    />
                    <FieldDescription>
                      {t("descriptionAllDay")}
                    </FieldDescription>
                  </Field>
                )}
                {hasErrored && <FieldError>{t("errorCell")}</FieldError>}
              </FieldGroup>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setEditing(undefined)}
                >
                  {t("labelCancel")}
                </Button>
                <ButtonAction
                  type="submit"
                  disabled={!canMove(editing)}
                  isPending={isPending}
                  hasErrored={hasErrored}
                >
                  {t("calendar.labelMove")}
                </ButtonAction>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </DragDropProvider>
  );
}
