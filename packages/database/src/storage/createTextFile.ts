import type { StorageRealtimeSession } from "./_types.ts";
import { newTextSource } from "./_utils/textSource.ts";
import { createFile } from "./createFile.ts";
import { inspect } from "./inspect.ts";
import { validateFileName, validateStoragePath } from "./validatePath.ts";

export async function createTextFile(
  {
    basePath,
    name,
    content,
  }: { basePath: string; name: string; content: string },
  session: StorageRealtimeSession,
) {
  const folder = validateStoragePath(basePath, { allowRoot: true });
  const filename = validateFileName(name);
  const source = newTextSource(filename, content);
  if (!(await inspect(folder, session))?.folder)
    throw new Error("TARGET_FOLDER_NOT_FOUND");
  const path = [folder, filename].filter(Boolean).join("/");
  if (await inspect(path, session)) throw new Error("FILE_ALREADY_EXISTS");
  return createFile(source, path, session, { upsert: false });
}
