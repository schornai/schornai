import type {
  DatabaseChange,
  DatabaseTable,
  WorkspaceDatabase,
} from "@schornio/aibox-package-database/database/_types";
import { database } from "../fixtures";

const filmIds = {
  moon: "05b5565f-5e2c-4a46-861c-d9926ef01ac4",
  metropolis: "b556d65e-a3fc-4dcf-aa27-8dad0540f570",
  general: "7d068d95-12b9-40c3-8b78-387213d9c364",
  sunrise: "fd41eccb-a48b-4ee3-bf31-ebb8212bd6d1",
};

export const films: DatabaseTable = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Film",
  columns: [
    { id: "title", name: "Titel", type: "text" },
    { id: "year", name: "Jahr", type: "number", min: 1888, useGrouping: false },
    {
      id: "genre",
      name: "Genre",
      type: "select",
      multiple: true,
      options: ["Drama", "Komödie", "Abenteuer", "Science-Fiction"],
    },
    { id: "rating", name: "Bewertung", type: "rating", halfStars: true },
    { id: "seen", name: "Gesehen", type: "checkbox" },
  ],
  rows: [
    {
      id: filmIds.moon,
      values: {
        title: "Die Reise zum Mond",
        year: 1902,
        genre: ["Abenteuer", "Science-Fiction"],
        rating: 4.5,
        seen: true,
      },
    },
    {
      id: filmIds.metropolis,
      values: {
        title: "Metropolis",
        year: 1927,
        genre: ["Science-Fiction", "Drama"],
        rating: 5,
        seen: true,
      },
      lock: {
        userId: "frida",
        name: "Frida Wegner",
        expiresAt: "2030-01-02T10:00:00Z",
      },
    },
    {
      id: filmIds.general,
      values: {
        title: "Der General",
        year: 1926,
        genre: ["Komödie"],
        seen: false,
      },
    },
    { id: filmIds.sunrise, values: { title: "Sonnenaufgang", year: 1927 } },
  ],
};
export const reviews: DatabaseTable = {
  id: "33333333-3333-4333-8333-333333333333",
  name: "Kritik",
  columns: [
    { id: "film", name: "Film", type: "link", targetTableId: films.id },
    { id: "review", name: "Meine Kritik", type: "markdown" },
    { id: "date", name: "Datum", type: "date" },
    {
      id: "price",
      name: "Eintritt",
      type: "currency",
      currency: "EUR",
      fixedDecimals: 2,
    },
  ],
  rows: [
    {
      id: "review1",
      values: {
        film: filmIds.moon,
        review:
          "**Eine fantastische Reise!** Die handgemalten Kulissen haben mir besonders gut gefallen.",
        date: "2026-03-30",
        price: 11.5,
      },
    },
  ],
};
export const showings: DatabaseTable = {
  id: "55555555-5555-4555-8555-555555555555",
  name: "Vorstellungen",
  columns: [
    { id: "film", name: "Film", type: "link", targetTableId: films.id },
    { id: "day", name: "Beginn", type: "date", timeColumnId: "time" },
    { id: "time", name: "Uhrzeit", type: "time" },
    { id: "venue", name: "Kino", type: "text" },
  ],
  rows: [
    {
      id: "evening",
      values: {
        film: filmIds.moon,
        day: "2026-03-30",
        time: "19:30",
        venue: "Stadtkino",
      },
    },
    {
      id: "dayOnly",
      values: {
        film: filmIds.metropolis,
        day: "2026-03-30",
        venue: "Filmmuseum",
      },
    },
    {
      id: "midnight",
      values: {
        film: filmIds.general,
        day: "2026-03-31",
        time: "00:00",
        venue: "Stadtkino",
      },
    },
  ],
};
export const journal: WorkspaceDatabase = {
  ...database,
  tables: [
    films,
    reviews,
    {
      id: "44444444-4444-4444-8444-444444444444",
      name: "Check-in",
      columns: [],
      rows: [],
    },
  ],
};
export const personalNotes: DatabaseTable = {
  id: "66666666-6666-4666-8666-666666666666",
  name: "Persönliche Notizen",
  ownRowsOnly: true,
  columns: [
    { id: "topic", name: "Thema", type: "text" },
    { id: "note", name: "Notiz", type: "text" },
  ],
  rows: [
    {
      id: "materials",
      owner: { userId: "max", name: "Max Meier" },
      values: { topic: "Material", note: "Katalog bestellen" },
    },
    {
      id: "plan",
      owner: { userId: "frida", name: "Frida Wegner" },
      values: { topic: "Planung", note: "Termin für Freitag klären" },
    },
    {
      id: "archive",
      values: { topic: "Archiv", note: "Ältere Unterlagen sichten" },
    },
  ],
};
export const teamNotes: DatabaseTable = {
  ...personalNotes,
  name: "Teamnotizen",
  ownRowsOnly: false,
  rowAccess: {
    userRead: { mode: "own" },
    editorRead: { mode: "all" },
    editorWrite: {
      mode: "filter",
      filters: [
        { columnId: "$owner", operator: "isCurrentUser" },
        { columnId: "topic", operator: "equals", value: "Planung", join: "or" },
      ],
    },
  },
};

export const editor = {
  database: journal,
  tableId: films.id,
  rowId: filmIds.moon,
  lockToken: "lease",
  value: null,
};
export const serviceFixtures = {
  actionResult: { value: films.rows[0]!.values.title, lockToken: "lease" },
};

export const filmChanges: DatabaseChange[] = [
  {
    id: "rating-change",
    operation: "update",
    createdAt: "2026-04-04T14:12:07Z",
    userId: "frida",
    userName: "Frida Wegner",
    agentId: "cinema",
    agentName: "Kinoassistent",
    rowId: filmIds.moon,
    rowLabel: "Die Reise zum Mond",
    cells: [
      { columnId: "rating", name: "Bewertung", before: 4, after: 4.5 },
      { columnId: "seen", name: "Gesehen", before: false, after: true },
    ],
    columns: [],
  },
  {
    id: "column-change",
    operation: "columns",
    createdAt: "2026-04-04T13:02:52Z",
    userId: "max",
    userName: "Max Meier",
    cells: [],
    columns: [
      {
        before: { ...films.columns[3]!, halfStars: false },
        after: films.columns[3]!,
      },
    ],
  },
  {
    id: "restore",
    operation: "add",
    createdAt: "2026-04-04T11:30:18Z",
    userId: "frida",
    userName: "Frida Wegner",
    undoOf: "deletion",
    rowId: filmIds.sunrise,
    rowLabel: "Sonnenaufgang",
    cells: [{ columnId: "year", name: "Jahr", before: null, after: 1927 }],
    columns: [],
  },
  {
    id: "deletion",
    operation: "delete",
    createdAt: "2026-04-04T11:26:00Z",
    userId: "max",
    userName: "Max Meier",
    undoneBy: "restore",
    rowId: filmIds.sunrise,
    rowLabel: "Sonnenaufgang",
    cells: [{ columnId: "year", name: "Jahr", before: 1927, after: null }],
    columns: [],
  },
];

export const planning: DatabaseTable = {
  ...films,
  name: "Filmprogramm",
  columns: [
    ...films.columns,
    {
      id: "status",
      type: "select",
      name: "Status",
      options: ["Vorschlag", "Geplant", "Gezeigt"],
    },
    { id: "day", type: "date", name: "Beginn", timeColumnId: "time" },
    { id: "time", type: "time", name: "Uhrzeit" },
    { id: "duration", type: "duration", name: "Spielzeit" },
    { id: "progress", type: "percent", name: "Fortschritt" },
  ],
  rows: films.rows.map((row, index) => ({
    ...row,
    values: {
      ...row.values,
      status: ["Vorschlag", "Geplant", "Gezeigt", null][index] ?? null,
      day: ["2026-03-30", "2026-03-31", "2026-03-29", "2026-04-04"][index]!,
      time: "19:30",
      duration: 5400,
    },
  })),
  views: [
    {
      id: "board",
      name: "Filmstatus",
      kind: "kanban",
      groupColumnId: "status",
    },
    {
      id: "dates",
      name: "Vorstellungen",
      kind: "calendar",
      dateColumnId: "day",
    },
    {
      id: "timeline",
      name: "Spielzeiten",
      kind: "timeline",
      startColumnId: "day",
      endColumnId: "duration",
    },
    {
      id: "gantt",
      name: "Ablauf",
      kind: "gantt",
      startColumnId: "day",
      endColumnId: "duration",
      progressColumnId: "progress",
    },
  ],
};
export const planningDatabase: WorkspaceDatabase = {
  ...journal,
  tables: [planning, reviews],
};
