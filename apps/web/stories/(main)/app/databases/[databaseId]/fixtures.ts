import type {
  DatabaseChange,
  DatabaseTable,
  WorkspaceDatabase,
} from "@schornio/aibox-package-database/database/_types";
import { database } from "../fixtures";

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
      id: "first",
      values: {
        title: "Die Reise zum Mond",
        year: 1902,
        genre: ["Abenteuer", "Science-Fiction"],
        rating: 4.5,
        seen: true,
      },
    },
    {
      id: "second",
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
      id: "third",
      values: {
        title: "Der General",
        year: 1926,
        genre: ["Komödie"],
        seen: false,
      },
    },
    { id: "fourth", values: { title: "Sonnenaufgang", year: 1927 } },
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
        film: "first",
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
        film: "first",
        day: "2026-03-30",
        time: "19:30",
        venue: "Stadtkino",
      },
    },
    {
      id: "dayOnly",
      values: { film: "second", day: "2026-03-30", venue: "Filmmuseum" },
    },
    {
      id: "midnight",
      values: {
        film: "third",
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
export const editor = {
  database: journal,
  tableId: films.id,
  rowId: "first",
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
    rowId: "first",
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
    rowId: "fourth",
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
    rowId: "fourth",
    rowLabel: "Sonnenaufgang",
    cells: [{ columnId: "year", name: "Jahr", before: 1927, after: null }],
    columns: [],
  },
];
