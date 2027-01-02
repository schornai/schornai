import { isDeepStrictEqual } from "node:util";
import {
  imageArchiveName,
  imageBuilds,
  xragImageLabel,
} from "../../xrag/update/imageArchives.ts";
import type { Log } from "./log.ts";
import { run, type Command } from "./process.ts";

type Image = {
  id: string;
  tags: string[] | null;
  digests: string[] | null;
  labels: Record<string, string> | null;
  user: string | null;
  workdir: string | null;
  entrypoint: string[] | null;
  cmd: string[] | null;
};

// Docker omits unset config fields. Use index for those and never request Env.
const imageFormat = [
  '{"id":{{json .Id}},"tags":{{json .RepoTags}},"digests":{{json .RepoDigests}}',
  ',"labels":{{json (index .Config "Labels")}},"user":{{json (index .Config "User")}}',
  ',"workdir":{{json (index .Config "WorkingDir")}},"entrypoint":{{json (index .Config "Entrypoint")}}',
  ',"cmd":{{json (index .Config "Cmd")}}}',
].join("");

function emptyList(value: string[] | null) {
  return value === null || (Array.isArray(value) && value.length === 0);
}

function identifyBuild(image: Image) {
  if (!emptyList(image.tags) || !emptyList(image.digests)) return;
  const label = image.labels?.[xragImageLabel];
  if (label) return { reference: label };

  // Pre-label builds lost their repository name on docker load. Require both
  // the runtime config and a distinctive BuildKit step. Old nginx is ambiguous.
  if (
    (image.labels !== null && !isDeepStrictEqual(image.labels, {})) ||
    image.workdir !== "/app"
  )
    return;
  if (
    isDeepStrictEqual(image.entrypoint, [
      "/bin/sh",
      "/app/migrate-entrypoint.sh",
    ]) &&
    emptyList(image.cmd)
  )
    return {
      reference: "aibox-db-migrate:latest",
      step: "COPY packages/xrag/update/database/migration/migrate-entrypoint.sh /app # buildkit",
    };
  if (
    image.user !== "node" ||
    !isDeepStrictEqual(image.entrypoint, ["docker-entrypoint.sh"])
  )
    return;
  if (isDeepStrictEqual(image.cmd, ["node", "apps/web/server.js"]))
    return {
      reference: "aibox-web:latest",
      step: `RUN /bin/sh -c node -e "require('node:module').createRequire('/app/apps/web/server.js')('undici')" # buildkit`,
    };
  if (isDeepStrictEqual(image.cmd, ["node", "./apps/realtime/appRealtime.js"]))
    return {
      reference: "aibox-realtime:latest",
      step: "COPY ./apps/realtime/dist/rollup/appRealtime.js ./apps/realtime/appRealtime.js # buildkit",
    };
  return undefined;
}

const imageId = /^sha256:[a-f0-9]{64}$/;

export async function removeUnusedImages(
  docker: Omit<Command, "args">,
  archives: { file: string }[],
  log: Log,
) {
  const selected = new Map(
    Object.entries(imageBuilds).filter(([reference]) =>
      archives.some(({ file }) => file === imageArchiveName(reference)),
    ),
  );
  if (!selected.size) return;

  const signal = AbortSignal.timeout(120_000);
  async function output(...args: string[]) {
    const lines: string[] = [];
    await run(
      { ...docker, args },
      (_, line, channel) => {
        if (channel === "stdout") lines.push(line);
      },
      signal,
    );
    return lines;
  }

  async function danglingImages() {
    const ids = await output(
      "image",
      "ls",
      "--filter",
      "dangling=true",
      "--quiet",
      "--no-trunc",
    );
    if (ids.some((id) => !imageId.test(id)))
      throw new Error("Invalid Docker image inventory");
    return new Set(ids);
  }

  try {
    const dangling = await danglingImages();
    if (!dangling.size) return;

    // Include stopped containers from every Compose project on this engine.
    const containers = await output(
      "container",
      "ls",
      "--all",
      "--quiet",
      "--no-trunc",
    );
    if (containers.some((id) => !/^[a-f0-9]{64}$/.test(id)))
      throw new Error("Invalid Docker container ID");
    const used = containers.length
      ? await output(
          "container",
          "inspect",
          "--format",
          "{{.Image}}",
          ...containers,
        )
      : [];
    if (
      used.length !== containers.length ||
      used.some((id) => !imageId.test(id))
    )
      throw new Error("Incomplete Docker container inventory");
    for (const id of used) dangling.delete(id);
    const unused = [...dangling];
    for (let start = 0; start < unused.length; start += 50) {
      const ids = unused.slice(start, start + 50);
      const rows = await output(
        "image",
        "inspect",
        "--format",
        imageFormat,
        ...ids,
      );
      if (rows.length !== ids.length)
        throw new Error("Incomplete Docker image inventory");
      const remove: string[] = [];
      for (const [index, row] of rows.entries()) {
        const image: Image = JSON.parse(row);
        if (image.id !== ids[index])
          throw new Error("Unexpected Docker image ID");
        const candidate = identifyBuild(image);
        if (!candidate) continue;
        const build = selected.get(candidate.reference);
        if (!build) continue;
        const history = await output(
          "image",
          "history",
          "--no-trunc",
          "--format",
          "{{json .CreatedBy}}",
          image.id,
        );
        if (history[0] !== JSON.stringify(build.finalStep)) continue;
        if (candidate.step && !history.includes(JSON.stringify(candidate.step)))
          continue;
        remove.push(image.id);
      }
      if (!remove.length) continue;
      // Check for new tags after potentially slow history lookups. Docker
      // rejects newly referenced images without --force. Keep parent images.
      const current = await danglingImages();
      const safe = remove.filter((id) => current.has(id));
      if (!safe.length) continue;
      await output("image", "rm", "--no-prune", ...safe);
      log(docker.name, `Removed ${safe.length} unused schorn.ai Docker images`);
    }
  } catch {
    // An incomplete inventory or a concurrent change must not block an update.
    log(
      docker.name,
      "Could not finish unused schorn.ai Docker image cleanup",
      "stderr",
    );
  }
}
