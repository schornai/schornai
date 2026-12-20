import type { StorageHistoryEntry } from "@schornio/aibox-package-database/storage/_types";

export const historyStorage = {
  type: "documentRepository",
  workspaceId: "workspace",
  documentRepositoryId: "repository",
} as const;

export const fileVersions: StorageHistoryEntry[] = [
  {
    id: "c8888322-7fd4-4aeb-a187-5eafa6481af2",
    current: true,
    path: "Projekte/Notizen.md",
    createdAtISO: "2026-12-18T16:30:00Z",
    expiresAtISO: null,
    size: 5300,
    userName: "Anna König",
    agentName: "Redaktion",
  },
  {
    id: "2bad0792-e329-4173-bc92-8ff0ad982717",
    current: false,
    path: "Projekte/Notizen.md",
    createdAtISO: "2026-12-17T10:12:05Z",
    expiresAtISO: null,
    size: 3114,
    userName: "Milan Lang",
    agentName: null,
  },
];

export const trashedFiles: StorageHistoryEntry[] = [
  { ...fileVersions[0]!, current: false, expiresAtISO: "2027-01-17T16:30:00Z" },
  {
    ...fileVersions[1]!,
    path: "Jahresberichte/Bilanz 2025.pdf",
    size: 3152904,
    expiresAtISO: "2027-01-16T10:12:05Z",
  },
];
