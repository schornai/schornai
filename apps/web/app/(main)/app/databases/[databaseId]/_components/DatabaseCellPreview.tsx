import {
  Calendar,
  CheckSquare,
  Clock,
  Coins,
  FileText,
  Globe,
  Hash,
  Link2,
  List,
  Mail,
  Paperclip,
  Percent,
  Phone,
  Square,
  Star,
  StarHalf,
  Timer,
  Type,
} from "lucide-react";
import type {
  CellValue,
  DatabaseColumn,
} from "@schornio/aibox-package-database/database/_types";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { MarkdownProse } from "@schornio/aibox-package-ui/components/markdown-prose";
import { cn } from "@schornio/aibox-package-ui/lib/utils";

export const columnIcons = {
  attachment: Paperclip,
  checkbox: CheckSquare,
  currency: Coins,
  date: Calendar,
  duration: Timer,
  email: Mail,
  link: Link2,
  markdown: FileText,
  number: Hash,
  percent: Percent,
  phone: Phone,
  rating: Star,
  select: List,
  text: Type,
  time: Clock,
  url: Globe,
};

export function DatabaseCellPreview({
  column,
  value,
  text,
  attachmentsUrl,
}: {
  column: DatabaseColumn;
  value?: CellValue;
  text: string;
  attachmentsUrl: string;
}) {
  if (value == null && !text) return null;
  if (column.type === "markdown")
    return (
      <MarkdownProse
        images="alt"
        className="max-h-40 overflow-auto text-sm break-words whitespace-normal"
      >
        {text}
      </MarkdownProse>
    );
  if (column.type === "checkbox")
    return value ? (
      <CheckSquare className="size-4" aria-label={text} />
    ) : (
      <Square className="size-4" aria-label={text} />
    );
  if (column.type === "rating" && typeof value === "number")
    return (
      <span aria-label={text} className="inline-flex" dir="ltr">
        {[1, 2, 3, 4, 5].map((i) => (
          <span className="relative" key={i}>
            <Star
              className={cn(
                "size-4",
                value >= i ? "fill-current" : "text-muted-foreground",
              )}
            />
            {value === i - 0.5 && (
              <StarHalf className="absolute inset-0 size-4 fill-current" />
            )}
          </span>
        ))}
      </span>
    );
  if (column.type === "select")
    return (
      <div className="flex flex-wrap gap-1">
        {(Array.isArray(value) ? value : [value]).map(
          (choice) =>
            typeof choice === "string" && (
              <Badge variant="secondary" key={choice}>
                {choice}
              </Badge>
            ),
        )}
      </div>
    );
  if (column.type === "attachment" && Array.isArray(value))
    return (
      <div className="flex flex-col gap-1">
        {value.map(
          (file) =>
            typeof file !== "string" && (
              <a
                key={file.path}
                className="relative z-10 inline-flex w-fit max-w-full items-center gap-1 underline"
                download={file.name}
                href={
                  attachmentsUrl +
                  "?" +
                  new URLSearchParams({ path: file.path }).toString()
                }
              >
                <Paperclip className="size-4 shrink-0" />
                <span className="truncate">{file.name}</span>
              </a>
            ),
        )}
      </div>
    );
  return <span dir="auto">{text}</span>;
}
