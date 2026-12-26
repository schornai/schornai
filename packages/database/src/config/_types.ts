type SystemConfigLegacyKey = "defaultOllamaModelId";
export type SystemConfigKey =
  | "signIn"
  | "startPage"
  | "welcomeMessage"
  | "accessMessage"
  | "theme"
  | "defaultModel"
  | SystemConfigLegacyKey;
export type UserConfigKey =
  "favorites" | "startPage" | `groupSortView-${string}`;
