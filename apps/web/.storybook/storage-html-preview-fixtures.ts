import type { SdkRowPreview } from "../lib/htmlSdk/log";
import type { StorageFileObject } from "@schornio/aibox-package-database/storage/_types";
import htmlSource from "./public/film-statistics.html?raw";

export { htmlSource };

export const htmlFile = {
  createdAtISO: "2026-01-15T12:00:00.000Z",
  file: true,
  name: "index.html",
  path: "Filme/index.html",
  size: new TextEncoder().encode(htmlSource).length,
  type: "text/html",
  updatedAtISO: "2026-01-15T12:00:00.000Z",
} satisfies StorageFileObject;

export const htmlStorage = {
  documentRepositoryId: "11111111-1111-4111-8111-111111111111",
  type: "documentRepository",
  workspaceId: "11111111-1111-4111-8111-111111111111",
} as const;

export const htmlPreviewResult = {
  url: "./film-statistics.html",
};

export const filmRow = [
  { name: "Titel", type: "text", value: "Das letzte Kino" },
  { name: "Jahr", type: "number", value: 1983 },
  { name: "Genre", type: "select", value: ["Drama"] },
  { name: "Regie", type: "text", value: "Franz Müller" },
] satisfies SdkRowPreview;

export const watchlistChange = [
  ...filmRow,
  { name: "Watchlist", next: true, type: "checkbox", value: false },
] satisfies SdkRowPreview;
