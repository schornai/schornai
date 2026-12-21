import {
  attachmentSchema,
  databaseTableSchema,
  databaseColumnTargetSchema,
} from "@schornio/aibox-package-database/database/_schema";
import { downloadDatabaseAttachment } from "@schornio/aibox-package-database/database/downloadDatabaseAttachment";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { getT } from "next-i18next/server";
import { uploadDatabaseAttachment } from "@schornio/aibox-package-database/database/uploadDatabaseAttachment";
import { z } from "zod";

type Context = { params: Promise<{ databaseId: string; tableId: string }> };

async function error(status: number) {
  const { t } = await getT("databaseTable");
  return new Response(t(status === 404 ? "errorDownload" : "errorUpload"), {
    status,
  });
}

// Files travel separately from the cell edit. Never serve a user-supplied media type inline.
export async function GET(request: Request, { params }: Context) {
  try {
    const { databaseId, tableId } = databaseTableSchema.parse(await params);
    const path = attachmentSchema.shape.path.parse(
      new URL(request.url).searchParams.get("path"),
    );
    const options = await getDatabaseContext({ databaseId }, "user");
    const file = await downloadDatabaseAttachment(
      { databaseId, path, tableId },
      options,
    );
    return new Response(file.stream(), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": "attachment",
        "Content-Type": "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return error(404);
  }
}

// A raw body keeps large binary uploads out of Server Actions. Requiring a custom
// column header prevents cross-origin form posts with ambient credentials.
export async function POST(request: Request, { params }: Context) {
  try {
    const { databaseId, tableId, columnId } = databaseColumnTargetSchema.parse({
      ...(await params),
      columnId: request.headers.get("x-database-column"),
    });
    const name = attachmentSchema.shape.name.parse(
      new URL(request.url).searchParams.get("name"),
    );
    const type = attachmentSchema.shape.type.parse(
      request.headers.get("content-type") ?? "application/octet-stream",
    );
    const size = z.coerce
      .number()
      .pipe(attachmentSchema.shape.size)
      .safeParse(request.headers.get("content-length"));
    if (!size.success) return error(413);
    const options = await getDatabaseContext({ databaseId }, "editor");
    const blob = await request.blob();
    if (blob.size !== size.data) return error(400);
    const file = new File([blob], name, { type });
    const attachment = await uploadDatabaseAttachment(
      { columnId, databaseId, file, tableId },
      options,
    );
    return Response.json(attachment, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return error(400);
  }
}
