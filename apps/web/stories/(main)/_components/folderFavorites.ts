import type { SettingFavorites } from "@schornio/aibox-package-database/config/favoritesSchema";

const repository = {
  id: "11111111-1111-4111-8111-111111111111",
  type: "documentRepository",
} as const;

export const folderFavorites = [
  repository,
  { ...repository, folderPath: "Vertrieb/Angebote" },
  { ...repository, folderPath: "Einkauf/Angebote" },
  { ...repository, filePath: "Einkauf/Angebote/Entwurf #1.pdf" },
  {
    ...repository,
    filePath: "Planung/index.html",
    fileTitle: "Projektübersicht",
  },
] satisfies SettingFavorites["favorites"];
