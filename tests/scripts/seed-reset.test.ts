import { databaseColumnSchema } from "../../packages/database/src/database/_schema";
import {
  databaseViewSchema,
  resolveView,
} from "../../packages/database/src/database/views";
import {
  createRowReader,
  createRowWriter,
  rowAccessSchema,
  validateRowAccess,
} from "../../packages/database/src/database/rowAccess";
import {
  validateCells,
  validateColumn,
  validateColumnSet,
} from "../../packages/database/src/database/_validation";
import { automationTriggerSchema } from "../../packages/database/src/automation/_schemas";
import { getRealtimeDocumentPermission } from "../../packages/database/src/realtime/getRealtimeDocumentPermission";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { confirmReset, localUrl } from "../../scripts/seed-reset.mjs";
import { agentConfigSchema } from "../../packages/database/src/agent/_schemas";
import { systemStartPageSchema } from "../../packages/database/src/config/startPage";
import { documentRepositoryConfigSchema } from "../../packages/database/src/documentRepositories/_schema";
import {
  aiModelOllamaLLMV1Schema,
  aiModelOllamaEmbeddingV1Schema,
  aiModelMLXWhisperV1Schema,
} from "../../packages/database/src/aiModel/_schema";

describe("local seed reset safety", () => {
  it.each([
    "https://example.com:54321",
    "http://127.0.0.1:54322",
    "http://localhost.evil:54321",
    "http://secret@localhost:54321",
    "http://localhost:54321/?secret=key",
  ])("rejects unsafe target %s", (url) => {
    expect(() => localUrl(url, 54321)).toThrow();
  });
  it("accepts local CLI URLs", () => {
    expect(localUrl("http://127.0.0.1:54321", 54321)).toBe(
      "http://127.0.0.1:54321",
    );
  });
  it.each(["", "yes", "RESET other-project", "RESET schornai "])(
    "does not reset for %j",
    async (answer) => {
      const reset = vi.fn();
      await confirmReset({
        project: "schornai",
        interactive: true,
        ask: async () => answer,
        reset,
        log: vi.fn(),
      });
      expect(reset).not.toHaveBeenCalled();
    },
  );
  it("rejects unattended execution even with a matching answer", async () => {
    const reset = vi.fn();
    await expect(
      confirmReset({
        project: "schornai",
        interactive: false,
        ask: async () => "RESET schornai",
        reset,
        log: vi.fn(),
      }),
    ).rejects.toThrow("interaktives Terminal");
    expect(reset).not.toHaveBeenCalled();
  });
  it("resets exactly once after explicit confirmation", async () => {
    const reset = vi.fn();
    expect(
      await confirmReset({
        project: "schornai",
        interactive: true,
        ask: async () => "RESET schornai",
        reset,
        log: vi.fn(),
      }),
    ).toBe(true);
    expect(reset).toHaveBeenCalledTimes(1);
  });
  it("propagates reset errors", async () => {
    await expect(
      confirmReset({
        project: "schornai",
        interactive: true,
        ask: async () => "RESET schornai",
        reset: async () => {
          throw Error("failed");
        },
        log: vi.fn(),
      }),
    ).rejects.toThrow("failed");
  });
});

describe("seed matches application schemas", () => {
  const sql = readFileSync(
    new URL("../../supabase/seed.sql", import.meta.url),
    "utf8",
  );
  const configs = [...sql.matchAll(/'(\{[^']*\})'/g)].map((match) =>
    JSON.parse(match[1]),
  );
  const columns = databaseColumnSchema
    .array()
    .parse(JSON.parse(sql.split("$columns$")[1]!));
  const tableId = "a1b00000-0000-4000-8000-000000000051";
  const roomTableId = "a1b00000-0000-4000-8000-000000000110";
  it("binds the shared views to the film suggestions", () => {
    const views = databaseViewSchema
      .array()
      .parse(JSON.parse(sql.split("$views$")[1]!));
    expect(new Set(views.map((view) => view.id)).size).toBe(5);
    const title = columns.find((column) => column.name === "Titel");
    const date = columns.find((column) => column.name === "Beginn");
    const duration = columns.find((column) => column.type === "duration");
    expect(views.every((view) => view.titleColumnId === title?.id)).toBe(true);
    expect(
      views.map((view) => resolveView(columns, view, tableId)),
    ).toMatchObject([
      { kind: "calendar", dateColumn: date },
      { kind: "kanban", groupColumn: { name: "Status" } },
      { kind: "timeline", startColumn: date, endColumn: duration },
      {
        kind: "gantt",
        startColumn: date,
        endColumn: duration,
        progressColumn: { name: "Vorbereitung" },
        predecessorColumn: {
          name: "Vorgänger",
          type: "link",
          targetTableId: tableId,
        },
      },
      {
        kind: "kanban",
        groupColumn: {
          name: "Kinosaal",
          type: "link",
          targetTableId: roomTableId,
        },
      },
    ]);
  });
  it("includes occupied and empty linked lanes and unassigned screenings", () => {
    const roomColumns = databaseColumnSchema
      .array()
      .parse(JSON.parse(sql.split("$room_columns$")[1]!));
    validateColumnSet(roomColumns);
    const roomName = roomColumns[0]!.id;
    expect(sql).toContain(
      `VALUES ('${roomTableId}', 'a1b00000-0000-4000-8000-000000000050', 'Kinosäle'`,
    );
    expect(sql).toContain(
      `SELECT id, '${roomTableId}', jsonb_build_object('${roomName}', name)`,
    );
    const rooms: { id: string; name: string }[] = JSON.parse(
      sql.split("$rooms$")[1]!,
    );
    for (const { name } of rooms) {
      const values = { [roomName]: name };
      expect(validateCells(roomColumns, values)).toEqual(values);
    }
    const room = columns.find((column) => column.name === "Kinosaal")!;
    expect(sql).toContain(`'${room.id}', room`);
    const first = JSON.parse(sql.split("$cells$")[1]!);
    const others: { room?: string }[] = JSON.parse(
      sql.split("$collection$")[1]!,
    );
    const assignments = [first[room.id], ...others.map(({ room }) => room)];
    expect(
      rooms.map(({ name, id }) => [
        name,
        assignments.filter((target) => target === id).length,
      ]),
    ).toEqual([
      ["Saal 1", 2],
      ["Saal 2", 2],
      ["Saal 3", 0],
    ]);
    expect(new Set(rooms.map(({ id }) => id)).size).toBe(3);
    expect(assignments.filter((target) => target == null)).toHaveLength(3);
  });
  it("links a valid example table and row to a role requiring write approval", () => {
    columns.forEach(validateColumn);
    validateColumnSet(columns);
    const values = JSON.parse(sql.match(/\$cells\$([\s\S]*?)\$cells\$/)![1]);
    expect(validateCells(columns, values)).toEqual(values);
    const year = columns.find((column) => column.name === "Jahr")!;
    expect(year).toMatchObject({ type: "number", useGrouping: false });
    expect(values[year.id]).toBe(2025);
    const start = columns.find((column) => column.name === "Beginn")!;
    const time = columns.find((column) => column.id === start.timeColumnId)!;
    expect(start.type).toBe("date");
    expect(time.type).toBe("time");
    expect(values[start.id]).toBe("2027-01-15");
    expect(values[time.id]).toBe("19:30");
    expect(Object.keys(values)).toEqual(
      columns
        .filter((column) => column.name !== "Vorgänger")
        .map((column) => column.id),
    );
    const role = agentConfigSchema.parse(
      JSON.parse(sql.match(/\$film\$([\s\S]*?)\$film\$/)![1]),
    ).roles[0]!;
    const mount = role.databaseMounts![0]!;
    expect(mount.tableId).toBe(tableId);
    expect(mount.permission).toBe("confirm-write");
    expect(sql).toContain(
      `VALUES ('${mount.tableId}', '${mount.databaseId}', 'Vorschläge'`,
    );
    expect(sql).toContain(`'${mount.tableId}',\n$cells$`);
    const trigger = automationTriggerSchema.parse(
      JSON.parse(sql.match(/\$row_trigger\$([\s\S]*?)\$row_trigger\$/)![1]),
    );
    expect(trigger).toEqual({
      type: "database",
      databaseId: mount.databaseId,
      tableId: mount.tableId,
      events: ["created", "updated", "deleted"],
    });
    expect(sql).toMatch(
      /'a1b00000-0000-4000-8000-000000000056','Filmvorschläge prüfen','[^']+',false,\n\$row_trigger\$/,
    );
  });
  it("assigns the restricted example note to the local demo account", () => {
    const noteColumns = databaseColumnSchema
      .array()
      .parse(JSON.parse(sql.split("$note_columns$")[1]!));
    validateColumnSet(noteColumns);
    const note = JSON.parse(sql.split("$note_cells$")[1]!);
    expect(validateCells(noteColumns, note)).toEqual(note);
    expect(sql).toContain("name, own_rows_only, columns)");
    expect(sql).toContain(
      "'a1b00000-0000-4000-8000-000000000080', 'a1b00000-0000-4000-8000-000000000050', 'Eigene Notizen', true,",
    );
    expect(sql).toContain(
      "'a1b00000-0000-4000-8000-000000000080', 'a1b00000-0000-4000-8000-000000000001', 'Demo Admin',",
    );
  });
  it("provides a shared programme that editors can only read", () => {
    const programme = databaseColumnSchema
      .array()
      .parse(JSON.parse(sql.split("$programme_columns$")[1]!));
    validateColumnSet(programme);
    const values = JSON.parse(sql.split("$programme_cells$")[1]!);
    expect(validateCells(programme, values)).toEqual(values);
    expect(sql).toContain("name, editors_read_only, columns)");
    expect(sql).toContain(
      "'a1b00000-0000-4000-8000-000000000083', 'a1b00000-0000-4000-8000-000000000050', 'Programm', true,",
    );
    expect(sql).toContain(
      "'a1b00000-0000-4000-8000-000000000083', 'a1b00000-0000-4000-8000-000000000001', 'Demo Admin',",
    );
  });
  it("shares published film reviews but limits editor writes to their own drafts", () => {
    const columns = databaseColumnSchema
      .array()
      .parse(JSON.parse(sql.split("$review_columns$")[1]!));
    columns.forEach(validateColumn);
    validateColumnSet(columns);
    const rowAccess = rowAccessSchema.parse(
      JSON.parse(sql.split("$review_access$")[1]!),
    );
    validateRowAccess(columns, rowAccess);
    const table = { columns, rowAccess };
    const owner = {
      userId: "a1b00000-0000-4000-8000-000000000001",
      name: "Demo Admin",
    };
    const other = crypto.randomUUID();
    const reviews = ["$published_review$", "$draft_review$"].map((key) => ({
      id: crypto.randomUUID(),
      owner,
      values: validateCells(columns, JSON.parse(sql.split(key)[1]!)),
    }));
    expect(sql).toContain(
      "'a1b00000-0000-4000-8000-000000000050', 'Filmkritiken'",
    );
    expect(
      sql.split(
        "'a1b00000-0000-4000-8000-000000000090', 'a1b00000-0000-4000-8000-000000000001', 'Demo Admin'",
      ),
    ).toHaveLength(3);
    expect(
      reviews.map(createRowReader(columns, rowAccess.userRead, other)),
    ).toEqual([true, false]);
    expect(
      reviews.map(createRowReader(columns, rowAccess.editorRead, other)),
    ).toEqual([true, false]);
    expect(
      reviews.map(createRowReader(columns, rowAccess.editorRead, owner.userId)),
    ).toEqual([true, true]);
    const newDraft = {
      id: crypto.randomUUID(),
      owner,
      values: { [columns[0]!.id]: "Am Fluss" },
    };
    const rows = [...reviews, newDraft];
    expect(rows.map(createRowWriter(table, owner.userId))).toEqual([
      false,
      true,
      true,
    ]);
    expect(rows.map(createRowWriter(table, other))).toEqual([
      false,
      false,
      false,
    ]);
  });
  it("validates the six additional suggestions against the seeded columns", () => {
    const columnId = (name: string) => columns.find((c) => c.name === name)!.id;
    const suggestions = JSON.parse(sql.split("$collection$")[1]!);
    expect(suggestions).toHaveLength(6);
    expect(
      suggestions.filter((film: { screening?: string }) => film.screening),
    ).toHaveLength(4);
    const [second] = suggestions;
    expect(second).toMatchObject({
      title: "Das letzte Kino",
      screening: "2027-01-15",
      showtime: "21:30",
    });
    expect(sql).toContain(
      `VALUES ('${second.predecessor}', '${tableId}',\n$cells$`,
    );
    expect(sql).toContain(`'${columnId("Vorgänger")}', predecessor`);
    for (const {
      title,
      year,
      genres,
      watchlist,
      director,
      screening,
      showtime,
      seconds,
      status,
      progress,
      predecessor,
      room,
    } of suggestions) {
      const values = {
        [columnId("Titel")]: title,
        [columnId("Watchlist")]: watchlist,
        ...(year != null && { [columnId("Jahr")]: year }),
        ...(genres != null && { [columnId("Genre")]: genres }),
        ...(status != null && { [columnId("Status")]: status }),
        ...(predecessor != null && { [columnId("Vorgänger")]: predecessor }),
        ...(room != null && { [columnId("Kinosaal")]: room }),
        ...(screening != null && {
          [columnId("Beginn")]: screening,
          [columnId("Uhrzeit")]: showtime,
          [columnId("Laufzeit")]: seconds,
          [columnId("Vorbereitung")]: progress,
        }),
        ...(director != null && { [columnId("Regie")]: director }),
      };
      expect(validateCells(columns, values)).toEqual(values);
    }
  });
  it("has a valid paused automation example", () => {
    const trigger = automationTriggerSchema.parse(
      JSON.parse(sql.match(/\$automation\$([\s\S]*?)\$automation\$/)![1]),
    );
    expect(trigger.type).toBe("time");
    expect(sql).toContain("Fasst die Woche für das Team zusammen.");
    expect(sql).toContain('"iconName":"calendar-clock"');
    expect(sql).toContain(
      "'Wochenbericht','Erstelle einen kurzen Wochenbericht.',false",
    );
  });
  it("has a current agent with a valid repository mount", () => {
    const agent = agentConfigSchema.parse(
      JSON.parse(sql.match(/\$agent\$([\s\S]*?)\$agent\$/)![1]),
    );
    const repository = documentRepositoryConfigSchema.parse(
      configs.find((config) => config.type === "database-v2"),
    );
    expect(
      agent.roles[0].documentRepositoryMounts[0].documentRepositoryIdentifier,
    ).toBe(repository.identifier);
    expect(agent.modelIdentifier).toBe("qwen3:0.6b");
    expect(agent.roles[0].toolDelegation).toEqual({
      active: true,
      scope: "workspace",
    });
    expect(agent.roles[0].toolCalculator).toEqual({ active: true });
    expect(agent.roles[0].toolChatAwareness).toEqual({
      active: true,
      updateChatLabel: true,
      recommendNextMessages: true,
      currentDateTime: true,
    });
    expect(agent.roles[0].toolPlatformAccess).toEqual({
      active: true,
      level: "workspace",
      approvals: {
        user: "auto",
        editor: "auto",
        workspace: "ask",
        admin: "off",
      },
    });
    const transcriber = configs.find(
      (config) => config.version === "transcriber-v2",
    );
    expect(transcriber?.identifier).toBeTruthy();
    expect(transcriber?.retryLevel).toBe("balanced");
    expect(agent.transcriberIdentifier).toBe(transcriber.identifier);
    expect(repository.transcriberIdentifier).toBe(transcriber.identifier);
  });
  it("uses valid model configurations", () => {
    aiModelOllamaLLMV1Schema.parse({
      type: "ollama_llm_v1",
      config: configs.find((c) => c.ollamaIdentifier === "qwen3:0.6b"),
    });
    aiModelOllamaEmbeddingV1Schema.parse({
      type: "ollama_embedding_v1",
      config: configs.find((c) => c.ollamaIdentifier === "nomic-embed-text"),
    });
    aiModelMLXWhisperV1Schema.parse({
      type: "mlx_whisper_v1",
      config: configs.find((c) => c.fileSystemIdentifier === "whisper-tiny"),
    });
  });
  it("provides all local model card types without external credentials", () => {
    expect(sql).toContain("a1b00000-0000-4000-8000-000000000011");
    expect(sql).toContain("a1b00000-0000-4000-8000-000000000012");
    expect(sql).toContain("a1b00000-0000-4000-8000-000000000013");
    expect(sql).not.toContain("external_llm_v1");
    expect(sql).not.toContain('"apiKey"');
  });
  it("opens the dashboard with personal agent selection enabled", () => {
    const config = JSON.parse(sql.match(/\('startPage', '([^']+)'\)/)![1]);
    expect(systemStartPageSchema.parse(config)).toEqual({
      agentId: null,
      allowUserOverride: true,
    });
  });
  it("documents the same credentials in both login translations", () => {
    const welcome = configs.find((c) => c.localized).localized;
    for (const language of ["de", "en"]) {
      expect(welcome[language]).toContain("demo@aibox.test");
      expect(welcome[language]).toContain("Aibox-local-demo-2026!");
    }
    expect(sql).toContain("extensions.crypt('Aibox-local-demo-2026!'");
  });
});

it("provides a valid Trello example without shared credentials", () => {
  const sql = readFileSync(
    new URL("../../supabase/seed.sql", import.meta.url),
    "utf8",
  );
  const agent = agentConfigSchema.parse(
    JSON.parse(sql.match(/\$trello\$([\s\S]*?)\$trello\$/)![1]),
  );
  expect(agent.additionalFunctions).toMatchObject({
    fileUpload: false,
    batch: false,
    disappearingChats: "default-on",
  });
  expect(agent.roles[0].mcps?.[0]).toMatchObject({
    url: "https://mcp.trello.com/v1",
    headers: {},
  });
  expect(sql).not.toMatch(/INSERT INTO public\.mcp_oauth_sessions/i);
});

it("seed resources work with the unchanged realtime ID validation", async () => {
  const sql = readFileSync(
    new URL("../../supabase/seed.sql", import.meta.url),
    "utf8",
  );
  const rows = [
    ...sql.matchAll(
      /INSERT INTO public\.(organizations|transcribers|databases|chatbots) \(id,[\s\S]*?VALUES \('([^']+)'/g,
    ),
  ];
  expect(rows).toHaveLength(6);
  const workspaceId = rows.find((row) => row[1] === "organizations")![2];
  const activityId = "00000000-0000-4000-8000-000000000001";
  for (const [, table, id] of rows) {
    expect(id).toMatch(
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    );
    if (table === "organizations") continue;
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(async () => ({ data: { id }, error: null })),
    };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    const supabase = { from: vi.fn(() => query) } as any;
    const documentName =
      table === "chatbots"
        ? `activity_chat_currentMessage___${activityId}_${id}`
        : table === "transcribers"
          ? `activity_transcription__${activityId}_${id}`
          : `storage___repo_${workspaceId}_${id}`;
    expect(
      await getRealtimeDocumentPermission(documentName, {
        supabase,
        userId: activityId,
      }),
    ).toBe(table === "chatbots" ? "read_write" : "read");
    expect(supabase.from).toHaveBeenCalled();
  }
  expect(sql).not.toMatch(/['"]seed-[a-z-]+['"]/);
});

it("seeds an owned XRAG package with valid source resources", () => {
  const sql = readFileSync(
    new URL("../../supabase/seed.sql", import.meta.url),
    "utf8",
  );
  expect(sql).toContain("INSERT INTO public.xrag_packages(id,owner_id,name)");
  for (const [kind, suffix] of [
    ["agent", "016"],
    ["database", "050"],
    ["agent", "056"],
    ["automation", "063"],
    ["documentRepository", "015"],
    ["transcriber", "014"],
  ]) {
    const id = `a1b00000-0000-4000-8000-000000000${suffix}`;
    expect(sql).toContain(`'${kind}','${id}'`);
    expect(sql).toContain(`VALUES ('${id}'`);
  }
});
