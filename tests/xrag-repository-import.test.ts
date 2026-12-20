import { expect, it } from "vitest";
import { validateRepositoryFiles } from "../packages/database/src/xrag/validateRepositoryFiles.ts";
import { TEXT_WRITE_FILE_EXTENSION } from "../packages/database/src/storage/_utils/toStorageObjectArray.ts";
const manifest = (paths: string[]) =>
  paths.map((path) => ({ path, size: 3, contentType: "text/plain" }));
it.each(["../outside", "folder/../file", "control\u0001.txt", "dot/./file"])(
  "rejects unsafe manifest paths before import: %s",
  (path) => {
    expect(() => validateRepositoryFiles(manifest([path]))).toThrow();
  },
);
it("rejects normalization collisions and pending text writes", () => {
  expect(() =>
    validateRepositoryFiles(manifest(["Überblick.txt", "Uberblick.txt"])),
  ).toThrow("XRAG_DUPLICATE_FILE");
  expect(() =>
    validateRepositoryFiles(manifest([`file.txt${TEXT_WRITE_FILE_EXTENSION}`])),
  ).toThrow("XRAG_REPOSITORY_WRITE_PENDING");
  expect(() =>
    validateRepositoryFiles(manifest(["file.txt", "file.txt"])),
  ).toThrow("XRAG_DUPLICATE_FILE");
});
it("validates MIME types and sizes as part of the manifest", () => {
  expect(() =>
    validateRepositoryFiles([
      { path: "file", size: -1, contentType: "text/plain" },
    ]),
  ).toThrow();
  expect(() =>
    validateRepositoryFiles([
      { path: "file", size: 1, contentType: "text/plain\r\nInjected: header" },
    ]),
  ).toThrow();
});
it.each([".__xrag_content.mdc", ".__xrag_transcript.json"])(
  "requires an original alongside %s, in either order",
  (suffix) => {
    const original = "folder/Document.pdf";
    const sidecar = original + suffix;
    expect(() => validateRepositoryFiles(manifest([sidecar]))).toThrow(
      "XRAG_REPOSITORY_ORIGINAL_MISSING",
    );
    expect(validateRepositoryFiles(manifest([sidecar, original]))).toHaveLength(
      2,
    );
    expect(validateRepositoryFiles(manifest([original, sidecar]))).toHaveLength(
      2,
    );
  },
);
