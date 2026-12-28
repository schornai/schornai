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
import { afterEach, expect, it, vi } from "vitest";
import { previewLinkPath } from "../../apps/web/lib/htmlPreviewLink";
import { StorageHtmlFrame } from "../../apps/web/app/_components/StorageHtmlFrame";
import { htmlStorage } from "../../apps/web/.storybook/storage-html-preview-fixtures";

vi.mock("../../apps/web/app/_actions/storageHtmlPreview", () => ({
  storageHtmlPreview: vi.fn(),
}));

const db = "/app/databases/11111111-1111-4111-8111-111111111111";
const table = "22222222-2222-4222-8222-222222222222";
const view =
  db + "?table=" + table + "&view=44444444-4444-4444-8444-444444444444";
const repo = "/app/documents/33333333-3333-4333-8333-333333333333";
const legacyRepo = "/app/documents/abcdefghij1234567890abcde";
const request = (href: string) => ({ type: "schornai:preview-link", href });
const origin = "https://box.test";

afterEach(() => {
  client.actionData = undefined;
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  [db, db],
  [origin + view, view],
  [origin + db + "?table=" + table, db + "?table=" + table],
  [db + "/" + table, db + "?table=" + table],
  [repo, repo + "/files"],
  [legacyRepo + "/files/a.txt", legacyRepo + "/files/a.txt"],
  [repo + "/files/O'Brien (2).pdf", repo + "/files/O%27Brien%20%282%29.pdf"],
  [repo + "/files", repo + "/files"],
  [
    repo + "/files/A & B/start%20%231.html",
    repo + "/files/A%20%26%20B/start%20%231.html",
  ],
  [origin + repo + "/files/site?preview=off", repo + "/files/site?preview=off"],
  [repo + "/files?view=columns", repo + "/files?view=columns"],
  [
    repo + "/files/site?view=table&preview=off",
    repo + "/files/site?view=table&preview=off",
  ],
  [
    repo + "/files/a.txt?view=tiles-small&sort=name:asc&tab=history",
    repo + "/files/a.txt?view=tiles-small&sort=name%3Aasc&tab=history",
  ],
])("rebuilds the app destination for %s", (input, expected) => {
  expect(previewLinkPath(request(input), origin)).toBe(expected);
});

it.each([
  "https://other.test" + db,
  "//box.test" + db,
  origin + "@other.test" + db,
  "javascript:alert(1)",
  "data:text/html,test",
  "/api/storage-file/preview/id/test.html",
  "/settings",
  db + "/edit",
  db + "?table=" + table + "&redirect=/settings",
  db + "/not-a-table",
  db + "?table=" + table + "&view=invalid",
  view + "&view=" + table,
  view + "&redirect=/settings",
  legacyRepo + "x/files/a.txt",
  repo + "/files/a/../b",
  repo + "/files/%2E%2e",
  repo + "/files/%2Fprivate",
  repo + "/files/%255c",
  repo + "/files/%",
  repo + "/files/a%0d",
  repo + "/files/\ud800",
  repo + "/files/%EF%BC%8E%EF%BC%8E",
  repo + "/files/x?redirect=//other.test",
  repo + "/files/x?view=table&view=columns",
  repo + "/files/x?view=tiles-external",
  repo + "/files/x?preview=off&redirect=//other.test",
  repo + "/files/" + "a".repeat(1025),
])("rejects other or ambiguous destinations %s", (input) => {
  expect(previewLinkPath(request(input), origin)).toBeUndefined();
});

function preview() {
  client.actionData = { url: "/api/storage-file/preview/test/index.html" };
  const activation = { isActive: true };
  vi.stubGlobal(
    "navigator",
    Object.create(navigator, { userActivation: { value: activation } }),
  );
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const { container } = render(
    <StorageHtmlFrame path="index.html" storage={htmlStorage} />,
  );
  const frame = container.querySelector("iframe")!;
  expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
  const send = (data: unknown, options: MessageEventInit = {}) =>
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          source: frame.contentWindow,
          origin: "null",
          data,
          ...options,
        }),
      );
    });
  return { activation, open, send };
}

it("requires a user gesture in the active preview and a separate confirmation in the app", async () => {
  const { activation, open, send } = preview();
  const valid = request(db + "/" + table);
  send(valid, { source: window });
  send(valid, { origin: location.origin });
  send(null);
  send({ type: "another-message", href: db });
  send(request("https://external.test" + db));
  activation.isActive = false;
  send(valid);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  activation.isActive = true;
  send(valid);
  send(request(repo));
  expect(await screen.findByText(db + "?table=" + table)).toBeTruthy();
  expect(open).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "labelOpenTab" }));
  expect(open).toHaveBeenCalledExactlyOnceWith(
    db + "?table=" + table,
    "_blank",
    "noopener,noreferrer",
  );
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
});

it("allows cancellation without opening a new tab", async () => {
  const { open, send } = preview();
  send(request(repo + "/files/test.html"));
  fireEvent.click(await screen.findByRole("button", { name: "labelCancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(open).not.toHaveBeenCalled();
});
