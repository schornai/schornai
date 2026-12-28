import type { InstalledModel, LocalModelProvider } from "./provider.ts";
import type { LocalModel } from "@schornio/aibox-database/aiModel/_types";
import type { LocalModelCommand } from "../documents/taskQueue/_protocol.ts";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { getAIModels } from "@schornio/aibox-database/aiModel/getAIModels";
import { isDeepStrictEqual } from "node:util";
import { saveLocalModel } from "@schornio/aibox-database/aiModel/saveLocalModel";
import { saveLocalModelStatus } from "@schornio/aibox-database/aiModel/saveLocalModelStatus";

/** One inventory per configured runtime. Serialize mutations with discovery so
 * an old snapshot cannot undo a delete. Workers never call the provider to list models. */
export function createLocalModelInventory(
  provider: LocalModelProvider,
  supabase: SupabaseClient,
) {
  const changes = new EventTarget();
  let identifiers: string[] = [];
  let queue = Promise.resolve();
  const publish = (next: string[]) => {
    identifiers = next;
    changes.dispatchEvent(new Event("change"));
  };
  async function synchronize(command: LocalModelCommand) {
    const { enabled, canonicalName } = provider;
    const records = (
      await getAIModels({ includeUnavailable: true, supabase })
    ).filter(provider.matches);
    const previous = new Map(
      records.map((model) => [canonicalName(model.identifier), model]),
    );
    const deletion =
      command.action === "delete-local-model" ? command : undefined;
    const target = deletion && records.find((row) => row.id === deletion.id);
    if (
      deletion &&
      (!enabled ||
        !provider.remove ||
        !target ||
        target.config.digest !== deletion.digest ||
        !["available", "unsupported"].includes(
          target.config.availability ?? "",
        ))
    )
      throw new Error("INVALID_LOCAL_MODEL");
    let offline = false;
    const read = async () => {
      if (!enabled) return [];
      try {
        return await provider.list();
      } catch {
        offline = true;
        return [];
      }
    };
    let installed = await read();
    let deleteFailed = false;
    if (deletion && target && !offline) {
      const key = canonicalName(target.identifier);
      const current = installed.filter(
        (entry) => canonicalName(entry.name) === key,
      );
      if (current.length !== 1 || current[0]!.digest !== deletion.digest)
        deleteFailed = true;
      else {
        try {
          await provider.remove!(current[0]!);
        } catch {
          deleteFailed = true;
        }
        installed = await read();
        if (installed.some((entry) => canonicalName(entry.name) === key))
          deleteFailed = true;
      }
    }
    const warning =
      enabled && !offline ? await provider.versionWarning?.() : undefined;
    await saveLocalModelStatus({ enabled, offline, warning }, { supabase });
    const snapshot = new Map(
      installed.map((entry) => [canonicalName(entry.name), entry]),
    );
    const active = new Set<string>();
    const update = async (model: LocalModel) => {
      const availability =
        offline && model.config.availability !== "missing"
          ? "offline"
          : "missing";
      if (model.config.availability !== availability)
        await saveLocalModel(
          { ...model, config: { ...model.config, availability } },
          model,
          { supabase },
        );
    };
    for (const model of records)
      if (!snapshot.has(canonicalName(model.identifier))) await update(model);
    let incomplete = false;
    async function apply(key: string, entry: InstalledModel) {
      const row = previous.get(key);
      const old = row?.config;
      const same = old?.digest === entry.digest;
      const identifier = row?.identifier ?? entry.name;
      let details;
      if (row && same && old?.availability === "available") {
        details = row;
      } else {
        try {
          details = await provider.describe(entry, identifier);
        } catch {
          // An unreadable tag must not remove the other models from the catalog.
          incomplete = true;
          details = provider.unavailable(identifier, row);
        }
      }
      const config = {
        ...details.config,
        digest: entry.digest,
        ...(old?.publishedDigest && { publishedDigest: old.publishedDigest }),
        ...(old?.publishedIdentifier && {
          publishedIdentifier: old.publishedIdentifier,
        }),
        discovered: old?.publishedDigest
          ? old.publishedDigest !== entry.digest
          : !row || !!old?.discovered || (!!old?.digest && !same),
      };
      if (!row || row.type !== details.type || !isDeepStrictEqual(old, config))
        await saveLocalModel(
          { config, identifier: key, type: details.type },
          row,
          { supabase },
        );
      if (config.availability === "available")
        for (const alias of provider.aliases(identifier)) active.add(alias);
    }
    // Bound /show concurrency even on hosts with many large manifests.
    const entries = snapshot.entries();
    await Promise.all(
      Array.from({ length: Math.min(snapshot.size, 4) }, async () => {
        for (const [key, entry] of entries) {
          try {
            await apply(key, entry);
          } catch {
            incomplete = true;
          }
        }
      }),
    );
    publish([...active]);
    if (offline || deleteFailed || (incomplete && !deletion))
      throw new Error("LOCAL_MODEL_SYNC_FAILED");
  }
  return {
    changes,
    identifiers: () => identifiers,
    run: (command: LocalModelCommand) => {
      const next = queue.then(() => synchronize(command));
      queue = next.catch(() => {});
      return next;
    },
  };
}
