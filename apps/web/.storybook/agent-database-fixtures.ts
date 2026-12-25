import type { DatabaseCatalog } from "@schornio/aibox-package-database/database/_types";
import type { DatabaseMount } from "@schornio/aibox-package-database/agent/_types";

const databaseId = "11111111-1111-4111-8111-111111111111";
const tableId = "22222222-2222-4222-8222-222222222222";
const reviewId = "33333333-3333-4333-8333-333333333333";
const filmTable = { databaseId, tableId };

export const databaseCatalog: DatabaseCatalog = [
  {
    description: "",
    id: databaseId,
    name: "Filmtagebuch",
    tables: [
      { id: tableId, name: "Filme" },
      { id: reviewId, name: "Kritiken" },
    ],
    workspaceId: "movies",
  },
];
export const mounts: DatabaseMount[] = [
  {
    ...filmTable,
    id: "44444444-4444-4444-8444-444444444444",
    permission: "read-only",
  },
  {
    databaseId,
    id: "55555555-5555-4555-8555-555555555555",
    permission: "confirm-write",
    tableId: reviewId,
  },
];
export const databaseRowInput = {
  ...filmTable,
  cells: [
    { column: "Titel", value: "Die Reise zum Mond" },
    { column: "Jahr", value: 1902 },
  ],
};
