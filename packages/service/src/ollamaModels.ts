import { createHash, randomUUID } from "node:crypto";
import { constants, createReadStream } from "node:fs";
import {
  copyFile,
  link,
  lstat,
  mkdir,
  readFile,
  readdir,
  realpath,
  rm,
} from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";
import { ollamaManifestSchema } from "xrag/schema";
import { ollamaModelLocation } from "xrag/ollamaModelLocation";

async function optionalStat(file: string) {
  try {
    return await lstat(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return undefined;
  }
}

async function readManifest(file: string) {
  const stat = await lstat(file);
  if (!stat.isFile() || stat.size > 1024 * 1024)
    throw new Error("XRAG_INVALID_MODEL");
  return readFile(file);
}

/** A running server can have its own OLLAMA_MODELS setting, including one
 * set in the Mac app. Never infer write access just from a listening port. */
export async function verifyOllamaModels(
  url: string,
  models: string,
  signal: AbortSignal,
  explicitDirectory: boolean,
) {
  try {
    const response = await fetch(`${url}/api/tags`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
      redirect: "error",
    });
    if (!response.ok) return false;
    const { models: entries } = z
      .object({
        models: z.array(z.object({ name: z.string(), digest: z.string() })),
      })
      .parse(await response.json());
    const root = await realpath(models);
    if (!entries.length) {
      // Only accept an empty store if the operator confirms the path. An
      // inferred default could be unrelated to the active server.
      const manifests = join(root, "manifests");
      if (!explicitDirectory || !(await lstat(manifests)).isDirectory())
        return false;
      const files = await readdir(manifests, {
        recursive: true,
        withFileTypes: true,
      });
      return files.every((entry) => entry.isDirectory());
    }
    for (const entry of entries) {
      const file = join(root, ...ollamaModelLocation(entry.name).manifest);
      if ((await realpath(file)) !== file) return false;
      const hash = createHash("sha256")
        .update(await readManifest(file))
        .digest("hex");
      if (hash !== entry.digest.replace(/^sha256:/, "")) return false;
    }
    return true;
  } catch {
    signal.throwIfAborted();
    return false;
  }
}

// Never follow a symlink underneath the model directory into another location.
async function ensureDirectory(root: string, segments: string[]) {
  let directory = root;
  for (const segment of segments) {
    directory = join(directory, segment);
    // Core reads model files through a read-only mount as the unprivileged
    // container user. Follow Ollama's default permissions and the host umask.
    await mkdir(directory, { recursive: true, mode: 0o755 });
    if (!(await lstat(directory)).isDirectory())
      throw new Error("XRAG_INVALID_MODEL_DIRECTORY");
  }
  return directory;
}

/** Publish a complete file exclusively, even if a concurrent pull wins the
 * race. The XRAG staging directory is discarded after activation. */
async function publish(source: string, target: string) {
  try {
    await link(source, target);
    return;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EXDEV") throw error;
  }
  const temp = join(dirname(target), `.${randomUUID()}.tmp`);
  try {
    await copyFile(
      source,
      temp,
      constants.COPYFILE_FICLONE | constants.COPYFILE_EXCL,
    );
    await link(temp, target);
  } finally {
    await rm(temp, { force: true });
  }
}

export async function installOllamaModel(
  models: string,
  path: string[],
  source: string,
  blobs: string,
  signal: AbortSignal,
) {
  const root = await realpath(models);
  const bytes = await readManifest(source);
  const parsed = ollamaManifestSchema.parse(JSON.parse(bytes.toString("utf8")));
  const target = join(root, ...path);
  await ensureDirectory(root, path.slice(0, -1));
  // Existing tags are owned by Ollama users, even in the old Box namespace.
  const existingManifest = await optionalStat(target);
  if (existingManifest) {
    if (!(await readManifest(target)).equals(bytes))
      throw new Error("OLLAMA_MODEL_NAME_CONFLICT");
  }
  const destination = await ensureDirectory(root, ["blobs"]);
  if (!(await lstat(blobs)).isDirectory()) throw new Error("XRAG_INVALID_BLOB");
  for (const { digest, size } of [parsed.config, ...parsed.layers]) {
    signal.throwIfAborted();
    const name = digest.replace(":", "-");
    const file = join(blobs, name);
    const out = join(destination, name);
    const existing = await optionalStat(out);
    if (existing) {
      if (!existing.isFile() || existing.size !== size)
        throw new Error("OLLAMA_BLOB_CONFLICT");
      continue;
    }
    const stat = await lstat(file);
    if (!stat.isFile() || stat.size !== size)
      throw new Error("XRAG_INVALID_BLOB");
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(file, { signal }))
      hash.update(chunk);
    if (`sha256:${hash.digest("hex")}` !== digest)
      throw new Error("XRAG_INVALID_BLOB");
    await publish(file, out);
  }
  signal.throwIfAborted();
  if (!existingManifest) await publish(source, target);
}
