import type {
  AIModel,
  LocalModel,
} from "@schornio/aibox-database/aiModel/_types";
import type { OllamaVersionWarning } from "@schornio/aibox-package-utils/ollamaVersion";

export type InstalledModel = { name: string; digest: string };
type LocalModelDetails = Pick<LocalModel, "type" | "config">;

/** Scope names, catalog records and optional operations to one configured
 * runtime. Only the adapter knows its transport and model metadata format. */
export type LocalModelProvider = {
  enabled: boolean;
  matches: (model: AIModel) => model is LocalModel;
  canonicalName: (name: string) => string;
  aliases(name: string): string[];
  list(): Promise<InstalledModel[]>;
  describe(
    model: InstalledModel,
    identifier: string,
  ): Promise<LocalModelDetails>;
  unavailable(identifier: string, previous?: LocalModel): LocalModelDetails;
  remove?(model: InstalledModel): Promise<void>;
  versionWarning?(): Promise<OllamaVersionWarning | undefined>;
};
