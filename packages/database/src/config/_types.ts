type SystemConfigLegacyKey = "defaultOllamaModelId";
export type SystemConfigKey =
  | "signIn"
  | "welcomeMessage"
  | "accessMessage"
  | "theme"
  | "defaultModel"
  | "localModelStatus"
  | SystemConfigLegacyKey;
export type UserConfigKey = "favorites" | `groupSortView-${string}`;
