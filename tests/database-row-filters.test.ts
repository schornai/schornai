import { describe, expect, it } from "vitest";
import { preferencesSchema } from "../packages/database/src/config/viewPreferences";
import {
  createRowFilter,
  retainRowFilters,
  rowFiltersSchema,
  validRowFilter,
  type RowFilter,
} from "../packages/database/src/database/rowFilters";
import type {
  CellValue,
  DatabaseColumn,
  DatabaseRow,
} from "../packages/database/src/database/_types";

function column(
  type: DatabaseColumn["type"],
  options?: Partial<DatabaseColumn>,
): DatabaseColumn {
  return { id: crypto.randomUUID(), name: type, type, ...options };
}

const title = column("text");
const seen = column("checkbox");
const genre = column("select", {
  multiple: true,
  options: ["Drama", "Drama series", "Comedy"],
});
const film = column("link", { targetTableId: crypto.randomUUID() });
const rowId = crypto.randomUUID();

function matches(
  field: DatabaseColumn,
  cell: CellValue | undefined,
  operator: RowFilter["operator"],
  value?: RowFilter["value"],
) {
  const test = createRowFilter(
    [field],
    [{ columnId: field.id, operator, value }],
  );
  return test({
    id: rowId,
    values: cell === undefined ? {} : { [field.id]: cell },
  });
}

describe("personal table filters", () => {
  it("round-trips typed conditions alongside the layout and accepts earlier views and explicit clearing", () => {
    const view = {
      columns: [{ id: title.id, hidden: true }],
      group: genre.id,
      sort: title.id + ":asc",
    };
    const filters = [
      { columnId: title.id, operator: "isNotEmpty" },
      { columnId: seen.id, operator: "equals", value: false },
      { columnId: column("number").id, operator: "gte", value: 0 },
      { columnId: film.id, operator: "equals", value: rowId },
    ];
    for (const saved of [view, { ...view, filters }, { ...view, filters: [] }])
      expect(
        preferencesSchema.parse(JSON.parse(JSON.stringify(saved))),
      ).toEqual(saved);
  });

  it("bounds saved filters and checks the value required by each operator", () => {
    const condition = {
      columnId: title.id,
      operator: "contains",
      value: "a".repeat(500),
    };
    expect(rowFiltersSchema.parse(Array(20).fill(condition))).toHaveLength(20);
    for (const filters of [
      Array(21).fill(condition),
      [{ ...condition, value: "a".repeat(501) }],
      [{ ...condition, value: "" }],
      [{ ...condition, operator: "isEmpty" }],
      [{ ...condition, operator: "unknown" }],
      [{ columnId: seen.id, operator: "equals" }],
    ])
      expect(preferencesSchema.safeParse({ filters }).success).toBe(false);
  });
});

describe("combining table filters", () => {
  const columns = ["X", "Y", "Z", "A"].map((name) =>
    column("checkbox", { name }),
  );
  const checked = (name: string): RowFilter => ({
    columnId: columns.find((field) => field.name === name)!.id,
    operator: "equals",
    value: true,
  });
  const X = checked("X");
  const Y = checked("Y");
  const Z = checked("Z");
  const A = checked("A");

  it("preserves alternatives and moves parentheses when removing conditions", () => {
    const filters: RowFilter[] = [
      X,
      { ...Y, join: "or", open: 1 },
      Z,
      { ...A, join: "or", close: 1 },
    ];
    const without = (...removed: number[]) =>
      retainRowFilters(filters, (_, index) => !removed.includes(index));
    expect(without()).toBe(filters);
    expect(without(1)).toEqual([
      X,
      { ...Z, join: "or", open: 1 },
      { ...A, join: "or", close: 1 },
    ]);
    expect(without(3)).toEqual([
      X,
      { ...Y, join: "or", open: 1 },
      { ...Z, close: 1 },
    ]);
    expect(without(0, 1, 2)).toEqual([A]);
    expect(without(1, 2, 3)).toEqual([X]);
    expect(without(0, 1, 2, 3)).toEqual([]);
    expect(
      retainRowFilters([X, { ...Y, join: "or" }, Z], (_, i) => i !== 1),
    ).toEqual([X, { ...Z, join: "or" }]);
  });

  it("distinguishes X AND Y OR Z AND A from X AND (Y OR Z) AND A for every combination", () => {
    const original = createRowFilter(columns, [X, Y, Z, A]);
    const ungrouped = createRowFilter(columns, [X, Y, { ...Z, join: "or" }, A]);
    const grouped = createRowFilter(columns, [
      X,
      { ...Y, open: 1 },
      { ...Z, join: "or", close: 1 },
      A,
    ]);
    const nested = createRowFilter(columns, [
      { ...X, open: 2 },
      { ...Y, join: "or", close: 1 },
      { ...Z, join: "and", open: 1 },
      { ...A, join: "or", close: 2 },
    ]);
    const alternative = createRowFilter(columns, [
      X,
      { ...Y, join: "or", open: 1 },
      { ...Z, open: 1 },
      { ...A, join: "or", close: 2 },
    ]);
    for (let mask = 0; mask < 16; mask++) {
      const x = !!(mask & 8);
      const y = !!(mask & 4);
      const z = !!(mask & 2);
      const a = !!(mask & 1);
      const row = {
        id: rowId,
        values: {
          [X.columnId]: x,
          [Y.columnId]: y,
          [Z.columnId]: z,
          [A.columnId]: a,
        },
      };
      const inputs = JSON.stringify({ x, y, z, a });
      expect(original(row), inputs).toBe(x && y && z && a);
      expect(ungrouped(row), inputs).toBe((x && y) || (z && a));
      expect(grouped(row), inputs).toBe(x && (y || z) && a);
      expect(nested(row), inputs).toBe((x || y) && (z || a));
      expect(alternative(row), inputs).toBe(x || (y && (z || a)));
    }
  });

  it("preserves joins and nested groups in preferences and leaves legacy arrays unchanged", () => {
    const grouped: RowFilter[] = [
      X,
      { ...Y, join: "or", open: 1 },
      { ...Z, join: "and", open: 1 },
      { ...A, join: "or", close: 2 },
    ];
    for (const filters of [[X, Y, Z, A], grouped]) {
      const saved = JSON.stringify({ filters });
      expect(preferencesSchema.parse(JSON.parse(saved))).toEqual({ filters });
    }
  });

  it("rejects malformed joins, invalid bracket counts, premature closing and excessive nesting", () => {
    const deepest = [
      { ...X, open: 20 },
      { ...Y, close: 20 },
    ];
    expect(rowFiltersSchema.parse(deepest)).toEqual(deepest);
    expect(() => createRowFilter(columns, [{ ...X, close: 1 }, Y])).toThrow(
      "DATABASE_INVALID_FILTER",
    );
    for (const filters of [
      [{ ...X, join: "or" }, Y],
      [X, { ...Y, join: "xor" }],
      [{ ...X, open: 0 }],
      [{ ...X, close: -1 }],
      [
        { ...X, open: 0.5 },
        { ...Y, close: 0.5 },
      ],
      [
        { ...X, close: 1 },
        { ...Y, open: 1 },
      ],
      [
        { ...X, open: 2 },
        { ...Y, close: 1 },
      ],
      [
        { ...X, open: 20 },
        { ...Y, open: 1 },
        { ...Z, close: 1 },
        { ...A, close: 20 },
      ],
    ])
      expect(
        rowFiltersSchema.safeParse(filters).success,
        JSON.stringify(filters),
      ).toBe(false);
  });

  it("rejects invalid conditions even after an OR expression that always matches", () => {
    const always: RowFilter[] = [
      { columnId: X.columnId, operator: "isEmpty" },
      { columnId: X.columnId, operator: "isNotEmpty", join: "or" },
    ];
    for (const invalid of [
      { ...Y, columnId: crypto.randomUUID() },
      { ...Y, value: "true" },
    ])
      expect(() =>
        createRowFilter(columns, [
          ...always,
          { ...Z, join: "or", open: 1 },
          { ...invalid, close: 1 },
        ]),
      ).toThrow("DATABASE_INVALID_FILTER");
  });
});

describe("filtering database rows", () => {
  it("combines columns and repeated bounds on a raw numeric value regardless of display scale and rounding", () => {
    const price = column("currency", { min: 0, scale: 3, fixedDecimals: 2 });
    const columns = [price, seen];
    const test = createRowFilter(columns, [
      { columnId: price.id, operator: "gt", value: 1000 },
      { columnId: price.id, operator: "lte", value: 1001 },
      { columnId: seen.id, operator: "equals", value: false },
    ]);
    const row = (amount: number, watched = false): DatabaseRow => ({
      id: crypto.randomUUID(),
      values: { [price.id]: amount, [seen.id]: watched },
    });
    const rows = [
      row(1000),
      row(1000.01),
      row(1001),
      row(1001.01),
      row(1001, true),
    ];
    expect(rows.filter(test)).toEqual([rows[1], rows[2]]);
    expect(rows.filter(createRowFilter(columns, []))).toEqual(rows);
    expect(matches(price, 0, "gt", -1)).toBe(true);
    expect(matches(column("percent"), 25, "lt", 25)).toBe(false);
    expect(
      matches(column("rating", { halfStars: true }), 4.5, "gte", 4.5),
    ).toBe(true);
    expect(matches(column("duration"), 59, "lt", 60)).toBe(true);
  });

  it("keeps false and zero distinct from empty cells even for negated comparisons", () => {
    for (const cell of [undefined, null, "", []]) {
      const field = Array.isArray(cell) ? genre : title;
      expect(matches(field, cell, "isEmpty")).toBe(true);
      expect(matches(field, cell, "isNotEmpty")).toBe(false);
      expect(matches(field, cell, "notEquals", "Drama")).toBe(false);
    }
    expect(matches(title, null, "notContains", "film")).toBe(false);
    expect(matches(seen, false, "isNotEmpty")).toBe(true);
    expect(matches(column("number"), 0, "isEmpty")).toBe(false);
  });

  it("matches text and attachment names without case, excluding storage paths and MIME types", () => {
    expect(matches(title, "Lumière", "equals", "LUMIÈRE")).toBe(true);
    expect(matches(column("markdown"), "**Film**", "contains", "ilM")).toBe(
      true,
    );
    const files = column("attachment", { multiple: true });
    const attachments = ["poster.jpg", "Reise.jpg"].map((name) => ({
      name,
      path: "private/" + name,
      size: 12,
      type: "image/jpeg",
    }));
    expect(matches(files, attachments, "equals", "REISE.jpg")).toBe(true);
    expect(matches(files, attachments, "notContains", "Rei")).toBe(false);
    expect(matches(files, attachments, "notContains", "private")).toBe(true);
    expect(matches(files, attachments, "contains", "jpeg")).toBe(false);
  });

  it("checks exact option membership and link identities", () => {
    expect(matches(genre, ["Comedy", "Drama"], "equals", "Drama")).toBe(true);
    expect(matches(genre, ["Comedy", "Drama"], "notEquals", "Drama")).toBe(
      false,
    );
    expect(matches(genre, ["Drama series"], "notEquals", "Drama")).toBe(true);
    expect(matches(film, rowId, "equals", rowId)).toBe(true);
    expect(matches(film, crypto.randomUUID(), "equals", rowId)).toBe(false);
  });

  it("compares linked dates separately from times and normalizes optional seconds including midnight", () => {
    const time = column("time");
    const day = column("date", { timeColumnId: time.id });
    const test = createRowFilter(
      [day, time],
      [
        { columnId: day.id, operator: "gte", value: "2024-02-29" },
        { columnId: time.id, operator: "lt", value: "00:00:01" },
      ],
    );
    const values = { [day.id]: "2024-03-01", [time.id]: "00:00" };
    expect(test({ id: rowId, values })).toBe(true);
    expect(
      test({ id: rowId, values: { ...values, [time.id]: "00:00:01" } }),
    ).toBe(false);
    expect(test({ id: rowId, values: { [day.id]: "2024-03-01" } })).toBe(false);
    expect(matches(time, "19:30:00", "equals", "19:30")).toBe(true);
  });

  it("rejects deleted columns, incompatible operators and obsolete or invalid operands before evaluating rows", () => {
    const invalid: [
      DatabaseColumn | undefined,
      RowFilter["operator"],
      RowFilter["value"],
    ][] = [
      [undefined, "isEmpty", undefined],
      [title, "gt", "a"],
      [title, "contains", undefined],
      [title, "isNotEmpty", "a"],
      [seen, "equals", "false"],
      [film, "equals", "Metropolis"],
      [genre, "equals", "Removed"],
      [column("number"), "lt", Infinity],
      [column("duration"), "gte", -1],
      [column("rating"), "equals", 4.5],
      [column("date"), "equals", "2025-02-29"],
      [column("time"), "equals", "24:00"],
    ];
    for (const [field, operator, value] of invalid) {
      const filter = {
        columnId: field?.id ?? crypto.randomUUID(),
        operator,
        value,
      };
      expect(validRowFilter(field, filter)).toBe(false);
      expect(() => createRowFilter(field ? [field] : [], [filter])).toThrow(
        "DATABASE_INVALID_FILTER",
      );
    }
  });
});
