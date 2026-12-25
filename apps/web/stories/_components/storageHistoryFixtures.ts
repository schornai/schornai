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

export const dashboardVersions = [
  ...fileVersions,
  {
    ...fileVersions[1]!,
    id: "268283cb-9952-44d6-8bd6-a65165091a6b",
    createdAtISO: "2026-12-16T08:30:00Z",
    userName: "Anna König",
  },
].map((entry) => ({ ...entry, path: "Filme/index.html" }));

export const dashboardComparison = {
  kind: "source",
  before: `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <title>Filme</title>
  </head>
  <body>
    <main>
      <h1>Filmliste</h1>
      <p>12 Filme auf der Watchlist</p>
      <ul id="filme"></ul>
    </main>
    <script src="filme.js"></script>
  </body>
</html>`,
  after: `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <title>Filmdashboard</title>
    <link rel="stylesheet" href="dashboard.css" />
  </head>
  <body>
    <main>
      <h1>Filmsammlung</h1>
      <p id="statistik">Statistik wird geladen …</p>
      <ul id="filme"></ul>
    </main>
    <script src="dashboard.js"></script>
  </body>
</html>`,
} as const;
