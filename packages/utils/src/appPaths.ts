/** Root-relative paths work on the user's own deployment, including from agent replies. */
export function databaseAppPath(databaseId: string, tableId?: string) {
  const root = `/app/databases/${encodeURIComponent(databaseId)}`;
  return tableId ? `${root}?table=${encodeURIComponent(tableId)}` : root;
}

export function documentAppPath(repositoryId: string, path = "") {
  return appendStoragePath(
    `/app/documents/${encodeURIComponent(repositoryId)}/files`,
    path,
  );
}

export function appendStoragePath(root: string | undefined, path: string) {
  // Keep the URL usable verbatim in Markdown links and quoted HTML attributes.
  const segments = path
    .split("/")
    .filter(Boolean)
    .map((part) =>
      encodeURIComponent(part).replace(
        /['()]/g,
        (char) => "%" + char.charCodeAt(0).toString(16),
      ),
    );
  return [root, ...segments].join("/");
}
