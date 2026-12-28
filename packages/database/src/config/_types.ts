type SystemConfigLegacyKey = "defaultOllamaModelId";
export type SystemConfigKey =
  | "signIn"
  | "startPage"
  | "welcomeMessage"
  | "accessMessage"
  | "theme"
  | "defaultModel"
  | "localModelStatus"
  | SystemConfigLegacyKey;
export type UserConfigKey =
  "favorites" | "startPage" | `groupSortView-${string}`;
