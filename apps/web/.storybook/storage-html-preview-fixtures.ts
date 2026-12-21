import type { StorageFileObject } from "@schornio/aibox-package-database/storage/_types";
import htmlSource from "./public/film-statistics.html?raw";

export { htmlSource };

export const htmlFile = {
  file: true,
  name: "index.html",
  path: "Filme/index.html",
  type: "text/html",
  size: new TextEncoder().encode(htmlSource).length,
  createdAtISO: "2026-01-15T12:00:00.000Z",
  updatedAtISO: "2026-01-15T12:00:00.000Z",
} satisfies StorageFileObject;

export const htmlStorage = {
  type: "documentRepository",
  workspaceId: "11111111-1111-4111-8111-111111111111",
  documentRepositoryId: "11111111-1111-4111-8111-111111111111",
} as const;

export const htmlPreviewResult = {
  url: "./film-statistics.html",
};
