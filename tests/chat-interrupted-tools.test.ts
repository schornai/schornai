import { describe, expect, it } from "vitest";
import { convertToModelMessages } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import type { ChatMessage } from "../packages/database/src/chat/_types";
import { finalizeInterruptedToolInputs } from "../packages/realtime/src/documents/chat/finalizeInterruptedToolInputs";

const interrupted = (): ChatMessage => ({
  id: "answer",
  role: "assistant",
  parts: [
    { type: "step-start" },
    {
      type: "reasoning",
      text: "Earlier step",
      state: "done",
      providerMetadata: { openai: { itemId: "rs_saved" } },
    },
    {
      type: "tool-platform_files_list",
      toolCallId: "list",
      state: "output-available",
      input: {},
      output: [],
    },
    { type: "step-start" },
    {
      type: "reasoning",
      text: "",
      state: "done",
      providerMetadata: {
        openai: {
          itemId: "rs_uncommitted",
          reasoningEncryptedContent: "incomplete",
        },
      },
    },
    {
      type: "tool-platform_agent_create",
      toolCallId: "create",
      state: "input-streaming",
      input: { agent: { name: "Demo" } },
      rawInput: '{"agent":{"name":"Demo"',
    },
  ],
});

async function responsesRequest(message: ChatMessage) {
  const messages = await convertToModelMessages([
    message,
    {
      id: "continue",
      role: "user",
      parts: [{ type: "text", text: "weiter" }],
    },
  ]);
  let body: any;
  const model = createOpenAI({
    apiKey: "test",
    fetch: async (_url, init) => {
      body = JSON.parse(String(init?.body));
      throw new Error("request captured");
    },
  }).responses("gpt-5");
  await expect(model.doGenerate({ prompt: messages as any })).rejects.toThrow(
    "request captured",
  );
  return body;
}

describe("interrupted tool input recovery", () => {
  it("preserves completed work and records that a partial call was never executed, without mutating history", () => {
    const original = interrupted();
    const finalized = finalizeInterruptedToolInputs(original);
    expect(finalized.parts.slice(0, 3)).toEqual(original.parts.slice(0, 3));
    expect(finalized.parts.at(-1)).toMatchObject({
      state: "output-error",
      toolCallId: "create",
      errorText: expect.stringContaining("not executed"),
    });
    expect(original.parts.at(-1)).toMatchObject({ state: "input-streaming" });
    expect(finalizeInterruptedToolInputs(finalized)).toBe(finalized);
  });

  it("produces paired model calls/results without replaying the uncommitted reasoning reference", async () => {
    const body = await responsesRequest(
      finalizeInterruptedToolInputs(interrupted()),
    );
    expect(body.input).toContainEqual({
      type: "item_reference",
      id: "rs_saved",
    });
    expect(JSON.stringify(body)).not.toContain("rs_uncommitted");
    expect(body.input).toContainEqual(
      expect.objectContaining({ type: "function_call", call_id: "create" }),
    );
    expect(body.input).toContainEqual(
      expect.objectContaining({
        type: "function_call_output",
        call_id: "create",
        output: expect.stringContaining("not executed"),
      }),
    );
  });

  it("strips orphaned Responses references even if reasoning ended before the crash", async () => {
    const original: ChatMessage = {
      id: "history",
      role: "assistant",
      parts: [
        ...interrupted().parts.slice(0, 4),
        {
          type: "reasoning",
          text: "Summary",
          state: "done",
          providerMetadata: {
            openai: { itemId: "rs_lost", reasoningEncryptedContent: "secret" },
            azure: { itemId: "rs_azure", reasoningEncryptedContent: "secret" },
            other: { itemId: "unrelated" },
          },
        },
        { type: "text", text: "", state: "done" },
        { type: "data-contextCompression", data: { state: "interrupted" } },
      ],
    };
    expect(
      finalizeInterruptedToolInputs(original, { completedStream: true }),
    ).toBe(original);
    const repaired = finalizeInterruptedToolInputs(original);
    expect(repaired.parts.slice(0, 4)).toEqual(original.parts.slice(0, 4));
    expect(repaired.parts[4]).toEqual({
      type: "reasoning",
      text: "Summary",
      state: "done",
      providerMetadata: { other: { itemId: "unrelated" } },
    });
    expect(finalizeInterruptedToolInputs(repaired)).toBe(repaired);
    const { input } = await responsesRequest(repaired);
    expect(input).toContainEqual({ type: "item_reference", id: "rs_saved" });
    expect(JSON.stringify(input)).not.toMatch(/rs_lost|secret/);
  });

  it("never replays a reasoning stream cut off before the first tool call", async () => {
    const original: ChatMessage = {
      id: "partial",
      role: "assistant",
      parts: [
        { type: "step-start" },
        {
          type: "reasoning",
          text: "",
          state: "streaming",
          providerMetadata: { openai: { itemId: "rs_lost" } },
        },
      ],
    };
    const repaired = finalizeInterruptedToolInputs(original);
    expect(repaired.parts).toEqual([{ type: "step-start" }]);
    expect(finalizeInterruptedToolInputs(repaired)).toBe(repaired);
    const { input } = await responsesRequest(repaired);
    expect(JSON.stringify(input)).not.toContain("rs_lost");
  });

  it("replays partial text as content and never references its interrupted step", async () => {
    const original: ChatMessage = {
      id: "partial",
      role: "assistant",
      parts: [
        ...interrupted().parts.slice(0, -1),
        {
          type: "text",
          text: "Visible",
          state: "streaming",
          providerMetadata: {
            openai: { itemId: "msg_lost", phase: "commentary" },
            other: { itemId: "untouched" },
          },
        },
      ],
    };
    const repaired = finalizeInterruptedToolInputs(original);
    expect(repaired.parts.at(-1)).toEqual({
      type: "text",
      text: "Visible",
      state: "done",
      providerMetadata: {
        openai: { phase: "commentary" },
        other: { itemId: "untouched" },
      },
    });
    expect(original.parts.at(-1)).toMatchObject({ state: "streaming" });
    const { input } = await responsesRequest(repaired);
    expect(input).toContainEqual(
      expect.objectContaining({ role: "assistant", content: "Visible" }),
    );
    expect(JSON.stringify(input)).not.toMatch(
      /msg_lost|rs_uncommitted|incomplete/,
    );
  });

  it("repairs legacy interruptions and preserves completed calls, approvals and their pairing", async () => {
    const original: ChatMessage = {
      id: "legacy",
      role: "assistant",
      parts: [
        {
          type: "text",
          text: "Working",
          state: "done",
          providerMetadata: { openai: { itemId: "msg_lost" } },
        },
        {
          type: "tool-platform_files_list",
          toolCallId: "done",
          state: "output-available",
          input: {},
          output: ["saved"],
          callProviderMetadata: { openai: { itemId: "fc_lost" } },
        },
        {
          type: "dynamic-tool",
          toolName: "create",
          toolCallId: "failed",
          state: "output-error",
          input: {},
          errorText: "TOOL_INPUT_INTERRUPTED: not executed",
          resultProviderMetadata: { openai: { itemId: "fc_fallback" } },
        },
        {
          type: "tool-platform_agent_create",
          toolCallId: "pending",
          state: "approval-requested",
          input: {},
          approval: { id: "approve" },
        },
      ],
    };
    const repaired = finalizeInterruptedToolInputs(original);
    expect(repaired.parts.at(-1)).toBe(original.parts.at(-1));
    expect(repaired.parts[1]).toMatchObject({
      state: "output-available",
      output: ["saved"],
    });
    expect(JSON.stringify(repaired)).not.toMatch(
      /msg_lost|fc_lost|fc_fallback/,
    );
    expect(finalizeInterruptedToolInputs(repaired)).toBe(repaired);
    const { input } = await responsesRequest(repaired);
    for (const call_id of ["done", "failed"]) {
      expect(input).toContainEqual(
        expect.objectContaining({ type: "function_call", call_id }),
      );
      expect(input).toContainEqual(
        expect.objectContaining({ type: "function_call_output", call_id }),
      );
    }
  });

  it.each([
    { state: "input-available" as const },
    {
      state: "output-available" as const,
      preliminary: true,
      output: "pending",
    },
  ])(
    "closes $state calls without claiming an unknown execution was safe to retry",
    async (status) => {
      const original: ChatMessage = {
        id: "running",
        role: "assistant",
        parts: [
          ...interrupted().parts.slice(0, -1),
          {
            type: "tool-platform_agent_create",
            toolCallId: "started",
            input: {},
            callProviderMetadata: { openai: { itemId: "fc_started" } },
            ...status,
          },
        ],
      };
      const repaired = finalizeInterruptedToolInputs(original);
      expect(repaired.parts.at(-1)).toMatchObject({
        state: "output-error",
        errorText: expect.stringContaining("unknown"),
      });
      expect(finalizeInterruptedToolInputs(repaired)).toBe(repaired);
      const { input } = await responsesRequest(repaired);
      expect(input).toContainEqual(
        expect.objectContaining({
          type: "function_call_output",
          call_id: "started",
          output: expect.stringContaining("unknown"),
        }),
      );
      expect(JSON.stringify(input)).not.toMatch(
        /rs_uncommitted|fc_started|pending/,
      );
    },
  );

  it("leaves genuine approval requests, completed errors and successful results unchanged", () => {
    const message: ChatMessage = {
      id: "approval",
      role: "assistant",
      parts: [
        {
          type: "tool-platform_agent_create",
          toolCallId: "create",
          state: "approval-requested",
          input: {},
          approval: { id: "approval" },
        },
      ],
    };
    expect(finalizeInterruptedToolInputs(message)).toBe(message);
  });

  it("handles dynamic tools and mixed parallel results without discarding successful calls", () => {
    const message: ChatMessage = {
      id: "dynamic",
      role: "assistant",
      parts: [
        {
          type: "dynamic-tool",
          toolName: "partial",
          toolCallId: "partial",
          state: "input-streaming",
          input: {},
        },
        {
          type: "dynamic-tool",
          toolName: "done",
          toolCallId: "done",
          state: "output-available",
          input: {},
          output: "saved",
        },
      ],
    };
    expect(finalizeInterruptedToolInputs(message).parts).toEqual([
      expect.objectContaining({ state: "output-error" }),
      message.parts[1],
    ]);
  });
});
