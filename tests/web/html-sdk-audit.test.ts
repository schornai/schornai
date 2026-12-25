import { expect, it } from "vitest";
import { describeRequest } from "../../apps/web/lib/htmlSdk/log";
import {
  requestDetails,
  resultDetails,
} from "../../apps/web/lib/htmlSdk/audit";
const resource = "example";
const path = "sound.wav";
it("keeps a safe summary of file and row operations, never the underlying content", () => {
  const file = {
    resource,
    path,
    op: "files.create",
    base64: "YWJj",
    mimeType: "audio/wav",
  } as const;
  expect(requestDetails(file)).toEqual({ mimeType: "audio/wav", bytes: 3 });
  expect(resultDetails(file, { path, indexQueued: false })).toEqual({
    indexQueued: false,
  });
  const read = { resource, path, op: "files.read", format: "base64" } as const;
  expect(requestDetails(read)).toEqual({ format: "base64" });
  expect(resultDetails(read, "YWJj")).toEqual({ resultBytes: 3 });
  expect(resultDetails({ ...read, format: "text" }, "ä")).toEqual({
    resultBytes: 2,
  });
  expect(
    resultDetails({ resource, path, op: "files.list" }, ["secret"]),
  ).toEqual({ count: 1 });
  expect(
    resultDetails(
      { resource, path, op: "files.transcript" },
      { segments: [{}, {}] },
    ),
  ).toEqual({ segments: 2 });
  expect(
    resultDetails(
      { resource, path, op: "files.transcribe" },
      { status: "queued" },
    ),
  ).toEqual({ status: "queued" });
  const rowId = crypto.randomUUID();
  const columnId = crypto.randomUUID();
  const update = {
    resource,
    rowId,
    op: "table.update",
    values: { [columnId]: "personal data" },
  } as const;
  expect(requestDetails(update)).toEqual({ rowId, columnIds: [columnId] });
  expect(resultDetails(update, { id: rowId })).toEqual({ resultId: rowId });
  expect(resultDetails({ resource, op: "table.get", rowId }, null)).toEqual({
    count: 0,
  });
  expect(
    resultDetails({ resource, op: "user.get" }, { id: rowId, name: "private" }),
  ).toEqual({});
  expect(
    describeRequest(
      JSON.stringify({
        ...update,
        table: { name: "untrusted", row: [{ value: "private" }] },
        path: "untrusted",
      }),
    ),
  ).toEqual({
    operation: "table.update",
    resource,
    details: {},
  });
  expect(describeRequest(JSON.stringify(file))).toEqual({
    operation: "files.create",
    resource,
    target: path,
    details: { path },
  });
  for (const invalid of [
    "{malformed",
    null,
    JSON.stringify({ ...file, op: "malicious\ncontent" }),
    JSON.stringify({ ...file, path: "\u0000" }),
  ])
    expect(describeRequest(invalid)).toEqual({ operation: "?" });
});
