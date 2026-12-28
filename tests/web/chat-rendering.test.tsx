// @vitest-environment jsdom
import { client } from "./client-setup";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatMessage } from "../../apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessage";
import { ChatMessageFooter } from "../../apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessageFooter";
import {
  ChatMessagePart,
  ChatMessagePartIcon,
} from "../../apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePart";
const mocks = vi.hoisted(() => ({
  preview: vi.fn(),
  tile: vi.fn(),
  clipboard: vi.fn(),
  messages: undefined as any,
  error: undefined as string | undefined,
  activities: [] as any[],
}));
vi.mock("../../apps/web/app/_components/StorageViewProvider", () => ({
  useStorageView: () => ({
    storage: { type: "activity", agentId: "agent", activityId: "activity" },
    basePathApp: "/files",
  }),
}));
vi.mock("../../apps/web/app/_components/StorageObjectTile", () => ({
  StorageObjectTile: (props: any) => {
    mocks.tile(props);
    return (
      <a href={`${props.basePathApp}/${props.storageObject.path}`}>
        {props.storageObject.name}
      </a>
    );
  },
}));
vi.mock("../../apps/web/app/_components/StorageFilePreview", () => ({
  StorageFilePreview: (props: any) => {
    mocks.preview(props);
    return <div>{props.fileContent.current ?? "Transcript"}</div>;
  },
}));
vi.mock("@schornio/aibox-package-ui/components/message-scroller", () => ({
  MessageScrollerItem: ({ children }: any) => children,
}));
afterEach(cleanup);
beforeEach(() => {
  mocks.error = undefined;
  client.execute.mockClear();
  client.pending = false;
  mocks.preview.mockClear();
  mocks.tile.mockClear();
  mocks.clipboard.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: mocks.clipboard },
  });
});
const storage = {
  type: "documentRepository",
  documentRepositoryId: "repo",
  workspaceId: "workspace",
} as const;
const file = {
  createdAtISO: "2026-01-15T12:00:00.000Z",
  file: true,
  name: "File.txt",
  path: "file.txt",
  size: 7,
  type: "text/plain",
  updatedAtISO: "2026-01-15T12:00:00.000Z",
} as const;
function expand() {
  fireEvent.click(screen.getAllByRole("button")[0]);
}
describe("chat message rendering", () => {
  it("keeps text outside step groups and drops invisible step boundaries", () => {
    render(
      <ChatMessage
        message={
          {
            id: "answer",
            role: "assistant",
            parts: [
              { type: "step-start" },
              { type: "reasoning", text: "Think", state: "done" },
              { type: "text", text: "Answer" },
              { type: "reasoning", text: "More", state: "streaming" },
              {
                type: "dynamic-tool",
                toolName: "custom",
                toolCallId: "tool",
                state: "input-streaming",
                input: {},
              },
            ],
          } as any
        }
      />,
    );
    expect(screen.getByText("Answer")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "labelSteps" })).toHaveLength(
      2,
    );
    expect(screen.queryByText("step-start")).toBeNull();
  });
  it("previews only the current call until the assistant leaves its tool phase", () => {
    const first = {
      type: "dynamic-tool",
      toolCallId: "first",
      toolName: "list_files",
      state: "input-available",
      input: {},
    } as const;
    const second = { ...first, toolCallId: "second", toolName: "read_file" };
    const message = { id: "answer", role: "assistant" } as const;
    const view = render(
      <ChatMessage
        message={{ ...message, parts: [first] }}
        generationPending
      />,
    );
    const preview = () =>
      view.container.querySelector('[aria-live="polite"][aria-atomic="true"]');
    expect(preview()?.textContent).toContain("list_files");
    expect(preview()?.querySelector("button")).toBeNull();
    view.rerender(
      <ChatMessage
        message={{ ...message, parts: [first, second] }}
        generationPending
      />,
    );
    const departing = preview()!.querySelector("[inert]")!;
    expect(departing.textContent).toContain("list_files");
    // jsdom exposes the WebKit animation event to React.
    fireEvent(departing, new Event("webkitAnimationEnd", { bubbles: true }));
    expect(preview()!.textContent).not.toContain("list_files");
    expect(preview()!.textContent).toContain("read_file");
    view.rerender(
      <ChatMessage
        message={{
          ...message,
          parts: [
            first,
            { ...second, state: "output-error", errorText: "Failed" },
          ],
        }}
        generationPending
      />,
    );
    expect(preview()!.querySelector("[inert]")).toBeNull();
    expect(preview()!.querySelector("svg.text-destructive")).toBeTruthy();
    view.rerender(
      <ChatMessage
        message={{
          ...message,
          parts: [first, second, { type: "text", text: "Answer" }],
        }}
        generationPending
      />,
    );
    expect(preview()).toBeNull();
    view.rerender(
      <ChatMessage message={{ ...message, parts: [first, second] }} />,
    );
    expect(preview()).toBeNull();
    expand();
    expect(screen.getByRole("button", { name: /list_files/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /read_file/ })).toBeTruthy();
  });
  it.each([undefined, "thought"])(
    "previews streamed reasoning and keeps its details behind the disclosure (id %s)",
    (id) => {
      const thought = {
        type: "reasoning",
        id,
        text: "",
        state: "streaming",
      } as const;
      const done = {
        ...thought,
        text: "Die Berechnung ist abgeschlossen.",
        state: "done",
      } as const;
      const tool = {
        type: "dynamic-tool",
        toolCallId: "thought",
        toolName: "calculate",
        state: "input-available",
        input: {},
      } as const;
      const message = { id: "answer", role: "assistant" } as const;
      const view = render(
        <ChatMessage
          message={{ ...message, parts: [thought] }}
          generationPending
        />,
      );
      const preview = () =>
        view.container.querySelector(
          '[aria-live="polite"][aria-atomic="true"]',
        );
      const currentRow = () => preview()!.lastElementChild!;
      const firstRow = currentRow();
      expect(firstRow.textContent).toContain("labelThinking");
      expect(firstRow.textContent).toContain("labelPending");
      expect(firstRow.querySelector(".shimmer")).not.toBeNull();
      expect(firstRow.querySelector("button")).toBeNull();
      view.rerender(
        <ChatMessage
          message={{ ...message, parts: [{ ...thought, text: done.text }] }}
          generationPending
        />,
      );
      expect(currentRow()).toBe(firstRow);
      expect(screen.queryByText(done.text)).toBeNull();
      view.rerender(
        <ChatMessage
          message={{ ...message, parts: [done] }}
          generationPending
        />,
      );
      expect(currentRow()).toBe(firstRow);
      expect(currentRow().textContent).toContain("labelDone");
      expect(currentRow().querySelector(".shimmer")).toBeNull();
      view.rerender(
        <ChatMessage
          message={{ ...message, parts: [done, tool] }}
          generationPending
        />,
      );
      expect(preview()!.querySelector("[inert]")?.textContent).toContain(
        "labelThinking",
      );
      expect(currentRow().textContent).toContain("calculate");
      expect(currentRow().querySelector(".shimmer")).not.toBeNull();
      view.rerender(
        <ChatMessage
          message={{ ...message, parts: [done, tool, thought] }}
          generationPending
        />,
      );
      expect(preview()!.querySelector("[inert]")?.textContent).toContain(
        "calculate",
      );
      expect(currentRow().textContent).toContain("labelPending");
      view.rerender(
        <ChatMessage
          message={{
            ...message,
            parts: [done, tool, done, { type: "text", text: "42" }],
          }}
          generationPending
        />,
      );
      expect(preview()).toBeNull();
      view.rerender(<ChatMessage message={{ ...message, parts: [done] }} />);
      expect(preview()).toBeNull();
      expand();
      fireEvent.click(screen.getByRole("button", { name: /labelThinking/ }));
      expect(screen.getByText(done.text)).toBeTruthy();
    },
  );

  it.each(["image.png", "file.txt"])(
    "renders user text and attachment %s",
    (path) => {
      render(
        <ChatMessage
          message={
            {
              id: "user",
              role: "user",
              parts: [
                { type: "text", text: "Question" },
                { type: "data-file", data: { name: path, url: path } },
              ],
            } as any
          }
        />,
      );
      expect(screen.getByText("Question")).toBeTruthy();
      expect(
        screen.getByRole("link", { name: path }).getAttribute("href"),
      ).toBe(`/files/${path}`);
      expect(mocks.tile.mock.lastCall![0].variant).toBe(
        path.endsWith(".png") ? "tiles-medium" : "tiles-small",
      );
    },
  );
  it.each([
    "reasoning",
    "tool-storage-list",
    "tool-storage-read-file",
    "tool-storage-write-file",
    "tool-storage-search",
    "dynamic-tool",
    "tool-mcp",
    "tool-storage-copy-file",
    "tool-storage-move-file",
    "tool-web-fetch",
    "tool-web-search",
  ])("provides an icon for %s", (partType) => {
    const result = render(<ChatMessagePartIcon partType={partType as any} />);
    expect(result.container.querySelector("svg")).toBeTruthy();
  });

  it.each([
    "tool-mcp",
    "tool-storage-copy-file",
    "tool-storage-move-file",
    "tool-web-fetch",
    "tool-web-search",
    "dynamic-tool",
  ])("renders persisted %s tool failures in the message dispatcher", (type) => {
    const view = render(
      <ChatMessagePart
        part={
          {
            type,
            toolCallId: "tool",
            toolName: "custom",
            state: "output-error",
            errorText: "Tool unavailable",
            input: {
              url: "https://example.test",
              query: "query",
              sourcePath: "source.txt",
              targetPath: "target.txt",
              name: "custom",
              arguments: {},
            },
          } as any
        }
      />,
    );
    expect(view.container.textContent).toBeTruthy();
    const button = view.container.querySelector("button");
    if (button) fireEvent.click(button);
    expect(view.container.querySelector("svg")).toBeTruthy();
  });
  it.each([
    undefined,
    { ok: false },
    { ok: true, content: [], storage },
    { ok: true, content: [file], storage, storageParent: { path: "base" } },
  ])("renders storage-list output %j", (output) => {
    render(
      <ChatMessagePart
        part={
          { type: "tool-storage-list", input: { path: "/docs" }, output } as any
        }
      />,
    );
    expand();
    if (output?.ok === false) expect(screen.getByText("Fehler")).toBeTruthy();
    if (output?.ok && output.content.length === 0)
      expect(screen.getByText("Keine Dateien")).toBeTruthy();
    if (output?.ok && output.content.length)
      expect(screen.getByRole("link", { name: "File.txt" })).toBeTruthy();
  });
  it.each([
    undefined,
    { ok: false },
    { ok: true, content: [] },
    {
      ok: true,
      content: [
        {
          file,
          storage,
          storagePath: "files/file.txt",
          digest: "matched text",
          digestOffset: 42,
        },
      ],
    },
  ])("renders search output %j", (output) => {
    render(
      <ChatMessagePart
        part={
          {
            type: "tool-storage-search",
            input: { keywords: ["term", "other"] },
            output,
          } as any
        }
      />,
    );
    expand();
    if (output?.ok === false) expect(screen.getByText("Fehler")).toBeTruthy();
    if (output?.ok && output.content.length === 0)
      expect(screen.getByText("Keine Ergebnisse")).toBeTruthy();
    if (output?.ok && output.content.length)
      expect(screen.getByText(/matched text/)).toBeTruthy();
  });
  it.each(["tool-storage-read-file", "tool-storage-write-file"])(
    "renders successful and failed %s responses",
    (type) => {
      const writing = type === "tool-storage-write-file";
      const part = {
        type,
        state: "output-available",
        toolCallId: "tool",
        input: { path: "file.txt", content: "Updated" },
        output: {
          ok: true,
          content: "Read content",
          contentLength: 12,
          totalLength: 12,
          file,
          storage,
          storagePath: "file.txt",
        },
      };
      const view = render(<ChatMessagePart part={part as any} />);
      expand();
      if (writing) expect(screen.getByText(/labelWritten/)).toBeTruthy();
      expect(
        screen
          .getByRole("button", {
            name: writing ? "labelOpenDocument" : "Zum Dokument",
          })
          .getAttribute("href"),
      ).toContain("file.txt");
      expect(mocks.preview.mock.lastCall![0].fileContent.current).toBe(
        writing ? "Updated" : "Read content",
      );
      view.rerender(
        <ChatMessagePart part={{ ...part, output: { ok: false } } as any} />,
      );
      expect(screen.getByText(writing ? /errorWrite/ : "Fehler")).toBeTruthy();
      expect(screen.queryByText(/labelWritten/)).toBeNull();
      expect(screen.queryByText("Updated")).toBeNull();
    },
  );
  it.each([
    [{ state: "input-streaming" }, "labelWritePending"],
    [{ state: "input-available" }, "labelWritePending"],
    [
      { state: "approval-requested", approval: { id: "request" } },
      "labelWriteApproval",
    ],
    [
      {
        state: "approval-responded",
        approval: { id: "request", approved: true },
      },
      "labelWritePending",
    ],
    [
      {
        state: "approval-responded",
        approval: { id: "request", approved: false },
      },
      "labelWriteDenied",
    ],
    [
      { state: "output-denied", approval: { id: "request", approved: false } },
      "labelWriteDenied",
    ],
    [{ state: "output-error", errorText: "Failed" }, "errorWrite"],
    [
      {
        state: "output-available",
        preliminary: true,
        output: { ok: true, file, storage, storagePath: "file.txt" },
      },
      "labelWritePending",
    ],
  ] as const)(
    "shows the actual write status for %j without suggesting a saved file",
    (result, label) => {
      const path = "/this_conversation/file.txt";
      const part = {
        type: "tool-storage-write-file",
        toolCallId: "write",
        input: { path, content: "Draft" },
        ...result,
      } as const;
      render(<ChatMessagePart part={part} />);
      expand();
      const details = screen.getByRole(
        label === "errorWrite" ? "alert" : "status",
      );
      expect(details.textContent).toContain(label);
      expect(details.textContent).toContain(path);
      expect(screen.queryByText(/labelWritten/)).toBeNull();
      expect(screen.queryByText("labelOpenDocument")).toBeNull();
      expect(mocks.preview).not.toHaveBeenCalled();
    },
  );
  it("hides empty footers and copies all text parts in order", async () => {
    const view = render(
      <ChatMessageFooter
        message={{ id: "answer", role: "assistant", parts: [] }}
      />,
    );
    expect(view.container.textContent).toBe("");
    view.rerender(
      <ChatMessageFooter
        message={
          {
            id: "answer",
            role: "assistant",
            parts: [
              { type: "text", text: "One" },
              { type: "reasoning", text: "Secret" },
              { type: "text", text: "Two" },
            ],
          } as any
        }
      />,
    );
    await act(async () => fireEvent.click(screen.getByRole("button")));
    expect(mocks.clipboard).toHaveBeenCalledWith("One\n\nTwo");
    mocks.clipboard.mockRejectedValueOnce(new Error("clipboard denied"));
    await act(async () => fireEvent.click(screen.getByRole("button")));
  });
  it("shows token statistics when usage is supplied", () => {
    render(
      <ChatMessageFooter
        message={
          {
            id: "answer",
            role: "assistant",
            parts: [],
            metadata: {
              usage: { inputTokens: 42, outputTokens: 10 },
              timing: {
                inputDuration: 20,
                outputDuration: 1000,
                totalDuration: 1020,
              },
            },
          } as any
        }
      />,
    );
    expand();
    expect(screen.getByText(/Eingabe-Tokens/).textContent).toContain("42");
  });
});

import { loadAgentInfo } from "../../apps/web/app/(main)/agent/[agentId]/[activityId]/_actions/loadAgentInfo";
import { ChatAgentsContext } from "../../apps/web/app/(main)/agent/[agentId]/[activityId]/_components/chatAgents";
import { ChatMessageItems } from "../../apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessageItems";
import { ChatMessagePartUserText } from "../../apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartUserText";
vi.mock(
  "../../apps/web/app/(main)/_components/ActivityContextProvider",
  () => ({ useActivites: () => ({ activities: mocks.activities }) }),
);
vi.mock(
  "../../apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatContext",
  () => ({
    useMessages: () => mocks.messages,
    useChatError: () => mocks.error,
    useChatStatus: () => (mocks.error ? "error" : "idle"),
  }),
);
it.each([undefined, "idle", "running", "error"])(
  "renders ordered messages and the activity indicator for state %s",
  (state) => {
    mocks.messages = [
      { id: "first", role: "user", parts: [{ type: "text", text: "First" }] },
      {
        id: "second",
        role: "assistant",
        parts: [{ type: "text", text: "Second" }],
      },
    ];
    mocks.error = state === "error" ? "Model unavailable\nHTTP 503" : undefined;
    mocks.activities = state ? [{ id: "activity", state }] : [];
    const view = render(
      <ChatMessageItems
        agentId="agent"
        activityId="activity"
        agentColor={{ type: "color-oklch-hue", oklchHue: 100 }}
      />,
    );
    expect(view.container.textContent).toMatch(/First.*Second/s);
    expect(!!view.container.querySelector(".animate-ping")).toBe(
      state === "running",
    );
    expect(Boolean(screen.queryByRole("button", { name: "labelRetry" }))).toBe(
      state === "error",
    );
    if (state === "error") {
      fireEvent.click(screen.getByRole("button", { name: /labelDetails/ }));
      expect(screen.getByText(/HTTP 503/)).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "labelRetry" }));
      expect(client.execute).toHaveBeenCalledWith({
        agentId: "agent",
        activityId: "activity",
      });
    }
  },
);
it("shows errors even when no messages were recorded and disables retry while pending", () => {
  mocks.messages = [];
  mocks.error = "";
  client.pending = true;
  render(
    <ChatMessageItems
      agentId="agent"
      activityId="activity"
      agentColor={{ type: "color-oklch-hue", oklchHue: 100 }}
    />,
  );
  expect(screen.getByText("descriptionFailed")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "labelRetry" }).hasAttribute("disabled"),
  ).toBe(true);
});
it.each([undefined, []])(
  "shows the agent empty state without an action button %j",
  (messages) => {
    mocks.messages = messages;
    const view = render(
      <ChatMessageItems
        agentId="agent"
        activityId="activity"
        agentColor={{ type: "color-oklch-hue", oklchHue: 100 }}
      />,
    );
    expect(view.container.textContent).toContain("labelTitle");
    expect(view.container.textContent).toContain("descriptionEmpty");
    expect(screen.queryByRole("button")).toBeNull();
  },
);
it.each([undefined, "Short", "x".repeat(181)])(
  "expands and collapses only long user messages %j",
  (text) => {
    const view = render(<ChatMessagePartUserText text={text} />);
    if ((text?.length ?? 0) > 180) {
      expect(view.container.textContent).toContain("…");
      fireEvent.click(screen.getByRole("button", { name: "Show more" }));
      expect(view.container.textContent).toContain(text);
      fireEvent.click(screen.getByRole("button", { name: "Show less" }));
      expect(view.container.textContent).toContain("…");
    } else expect(screen.queryByRole("button")).toBeNull();
  },
);

it.each([
  ["CHAT_FILE_PROCESSING_FAILED", "errorFileProcessing"],
  ["CHAT_FILE_PROCESSING_TIMEOUT", "errorFileTimeout"],
  ["TRANSCRIBER_NOT_FOUND", "errorTranscriberNotFound"],
  ["CONTEXT_BUDGET_EXCEEDED", "errorContextBudget"],
  ["CONTEXT_COMPRESSION_FAILED", "errorContextCompression"],
  ["TASK_WORKER_LOST", "errorWorkerLost"],
  ["TOOL_INPUT_INTERRUPTED", "errorToolInputInterrupted"],
  ["ROLE_NOT_FOUND", "errorRoleNotFound"],
  ["Agent role no longer available", "errorRoleNotFound"],
  ["TOOL_APPROVAL_ROLE_NOT_FOUND", "errorApprovalRoleNotFound"],
  ["TOOL_APPROVAL_ROLES_MISMATCH", "errorApprovalRolesMismatch"],
  ["MODEL_API_KEY_REQUIRED", "errorModelApiKey"],
  ["MODEL_REGION_REQUIRED", "errorModelRegion"],
  ["An error occurred.", "descriptionFailed"],
  ["   ", "descriptionFailed"],
  ["Unknown provider error\nAdditional details", "Unknown provider error"],
  ["x".repeat(141), `${"x".repeat(140)}…`],
  ["constructor", "constructor"],
  ["  CONTEXT_BUDGET_EXCEEDED\r\nAdditional details  ", "errorContextBudget"],
])(
  "shows a readable summary for %s and preserves details",
  (error, summary) => {
    mocks.error = error;
    render(
      <ChatMessageItems
        agentId="agent"
        activityId="activity"
        agentColor={{ type: "color-oklch-hue", oklchHue: 100 }}
      />,
    );
    expect(screen.getByRole("status").textContent).toBe(summary);
    fireEvent.click(screen.getByRole("button", { name: /labelDetails/ }));
    expect(document.querySelector("pre")?.textContent).toBe(
      error.trim() || "descriptionNoDetails",
    );
  },
);

it("reveals the live transcription and keeps playback controls independent of the disclosure", async () => {
  const voice = {
    type: "data-voice" as const,
    data: { path: "clip.webm", duration: 9, peaks: [0.2, 0.9] },
  };
  const message = { id: "voice", role: "user" as const, parts: [voice] };
  const view = render(<ChatMessage message={message} generationPending />);
  const toggle = screen.getByRole("button", { name: "labelToggleTranscript" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByText("labelTranscribing")).toBeNull();
  fireEvent.click(toggle);
  expect(screen.getByText("labelTranscribing")).toBeTruthy();
  view.rerender(
    <ChatMessage
      message={{ ...message, parts: [voice, { type: "text", text: "Hallo!" }] }}
    />,
  );
  expect(screen.getByText("Hallo!")).toBeTruthy();
  expect(screen.queryByText("labelTranscribing")).toBeNull();
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  const audio = view.container.querySelector("audio")!;
  const play = vi.spyOn(audio, "play").mockResolvedValue(undefined);
  const pause = vi.spyOn(audio, "pause").mockImplementation(() => {});
  fireEvent.click(screen.getByRole("button", { name: "labelPlay" }));
  fireEvent.play(audio);
  fireEvent.click(screen.getByRole("button", { name: "labelPause" }));
  expect(pause).toHaveBeenCalledOnce();
  audio.currentTime = 4;
  fireEvent.click(screen.getByRole("button", { name: "labelRestart" }));
  expect(audio.currentTime).toBe(0);
  expect(play).toHaveBeenCalledTimes(2);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
});

it("keeps the handoff closable while the card and details load", () => {
  const view = render(
    <ChatAgentsContext
      value={{
        byId: new Map([["expert", {}]]),
        favorites: {
          version: "favorites-v2",
          showInSidebar: true,
          favorites: [],
        },
      }}
    >
      <ChatMessagePart
        part={{
          type: "data-agentHandoff",
          data: { agentId: "expert", agentName: "Planner", context: "Plan" },
        }}
      />
    </ChatAgentsContext>,
  );
  const trigger = screen.getByRole("button", { name: "Planner" });
  fireEvent.click(trigger);
  const loading = view.container.querySelector('[aria-busy="true"]');
  expect(loading?.querySelector('[data-slot="avatar"]')).toBeTruthy();
  expect(loading?.querySelector('[data-slot="skeleton"]')).toBeTruthy();
  const close = screen.getByRole("button", { name: "labelClose" });
  expect(loading?.contains(close)).toBe(false);
  fireEvent.click(close);
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});

it("keeps the main footer before the handoff and opens an inline agent card with working actions", async () => {
  const target = {
    agent: {
      id: "expert",
      name: "Planner",
      description: "Plan a trip",
      icon: { type: "icon-lucide", iconName: "compass" },
      color: { type: "color-oklch-hue", oklchHue: 166 },
    },
    favorites: {
      version: "favorites-v2",
      showInSidebar: true,
      favorites: [{ id: "existing", type: "agent" }],
    },
    workspace: { id: "work", claim: "user", name: "Work" },
  } as const;
  client.actionResultByAction.set(loadAgentInfo, {
    ...target,
    agent: {
      ...target.agent,
      roles: [{ id: "role", prompt: "Planning", documentRepositoryMounts: [] }],
    },
    documentRepositoryMap: new Map(),
    modelMap: new Map(),
    editable: false,
  });
  const tool = {
    type: "tool-calculator",
    toolCallId: "calc",
    state: "output-available",
    input: { expression: "37 * 19" },
    output: { ok: true, expression: "37 * 19", result: 703 },
  };
  const marker = {
    type: "data-agentHandoff",
    data: {
      agentId: "expert",
      agentName: "Planner",
      context: "Only sent to the model",
    },
  };
  mocks.messages = [
    {
      id: "main",
      role: "assistant",
      metadata: { usage: { inputTokens: 80 } },
      parts: [{ type: "text", text: "Research" }, tool, marker],
    },
    {
      id: "response",
      role: "assistant",
      parts: [
        { ...tool, toolCallId: "deduct", input: { expression: "703 - 8" } },
      ],
    },
    { id: "next", role: "user", parts: [{ type: "text", text: "Again" }] },
    { id: "next-main", role: "assistant", parts: [tool] },
  ];
  const view = render(
    <ChatAgentsContext
      value={{
        byId: new Map([["expert", target.agent]]),
        favorites: {
          ...target.favorites,
          favorites: [...target.favorites.favorites],
        },
      }}
    >
      <ChatMessageItems
        agentId="main"
        activityId="chat"
        agentColor={{ type: "color-oklch-hue", oklchHue: 240 }}
      />
    </ChatAgentsContext>,
  );
  const trigger = screen.getByRole("button", { name: "Planner" });
  expect(trigger.querySelector('[data-icon="compass"]')).toBeTruthy();
  expect(view.container.textContent).not.toContain("Only sent to the model");
  const footer = view.container.querySelector('[data-slot="message-footer"]')!;
  expect(
    footer.compareDocumentPosition(trigger) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(footer.querySelectorAll("button")).toHaveLength(2);
  expect(screen.queryByText("Plan a trip")).toBeNull();
  fireEvent.click(trigger);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(client.execute).toHaveBeenCalledWith({ agentId: "expert" });
  expect(screen.getByText("Plan a trip")).toBeTruthy();
  expect(view.container.querySelector('[aria-busy="true"]')).toBeNull();
  expect(screen.getByText("labelPrompt")).toBeTruthy();
  expect(
    screen.getAllByRole("button", { name: "tooltipNewChat" }),
  ).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "tooltipAddFavorite" }));
  expect(client.execute).toHaveBeenCalledWith({
    ...target.favorites,
    favorites: [...target.favorites.favorites, { id: "expert", type: "agent" }],
  });
  fireEvent.click(screen.getByRole("button", { name: "tooltipNewChat" }));
  expect(client.push).toHaveBeenCalledWith(
    expect.stringMatching(/^\/agent\/expert\/.+/),
  );
  fireEvent.click(screen.getByRole("button", { name: "labelClose" }));
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  client.actionResultByAction.delete(loadAgentInfo);
  for (const step of screen.getAllByRole("button", { name: "labelSteps" }))
    fireEvent.click(step);
  const calls = screen.getAllByRole("button", { name: /^tool-calculator/ });
  for (const call of calls) fireEvent.click(call);
  const colors = view.container.querySelectorAll("code");
  expect(
    Array.from(colors).map((node) =>
      node.closest('[style*="--color-dark"]')?.getAttribute("style"),
    ),
  ).toEqual([
    expect.stringContaining("0.15 240"),
    expect.stringContaining("0.15 166"),
    expect.stringContaining("0.15 240"),
  ]);
});
