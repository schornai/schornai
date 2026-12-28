import { describe, expect, it, vi } from "vitest";
import type { StorageSession } from "../packages/database/src/storage/_utils/StorageSession";
import { getHtmlFileTitle } from "../packages/database/src/storage/getHtmlFileTitle";

const getDocumentBlob = vi.hoisted(() => vi.fn());
vi.mock("../packages/database/src/storage/getDocumentBlob", () => ({
  getDocumentBlob,
}));

const session = {} as StorageSession;
const path = "Projects/report.html";

function titleFor(html: string) {
  getDocumentBlob.mockResolvedValueOnce(new Blob([html]));
  return getHtmlFileTitle(path, session);
}

describe("HTML file titles", () => {
  it("uses the supplied storage session and decodes the first head title", async () => {
    const title = await titleFor(`<!doctype html><html><head>
      <!-- <title>Comment</title> -->
      <script>document.title = "<title>Script</title>"</script>
      <TITLE lang="de">  Gr&uuml;&szlig;e \n &amp;&nbsp;  &#x1F30D; </TITLE>
      <title>Second</title>
    </head></html>`);
    expect(getDocumentBlob).toHaveBeenLastCalledWith(path, session);
    expect(title).toBe("Grüße & 🌍");
  });

  it.each([
    "<html><head></head><body>No title</body></html>",
    "<title> \n &nbsp; </title>",
    "<body><title>Body</title></body>",
    "<svg><title>Icon</title></svg>",
    "<template><title>Template</title></template>",
  ])("ignores missing, blank or unrelated titles in %s", async (html) => {
    await expect(titleFor(html)).resolves.toBeUndefined();
  });

  it("limits the title to 256 Unicode code points", async () => {
    const title = "A".repeat(255) + "📄";
    await expect(titleFor(`<title>${title} extra</title>`)).resolves.toBe(
      title,
    );
  });

  it("parses only the first 128 KiB of a large file", async () => {
    const padding = " ".repeat(128 * 1024);
    await expect(titleFor(`<title>Early</title>${padding}`)).resolves.toBe(
      "Early",
    );
    await expect(
      titleFor(`${padding}<title>Late</title>`),
    ).resolves.toBeUndefined();
  });

  it("returns no title for a missing file and propagates storage failures", async () => {
    getDocumentBlob.mockResolvedValueOnce(undefined);
    await expect(getHtmlFileTitle(path, session)).resolves.toBeUndefined();
    getDocumentBlob.mockRejectedValueOnce(new Error("download failed"));
    await expect(getHtmlFileTitle(path, session)).rejects.toThrow(
      "download failed",
    );
  });
});
