/** Root-relative paths work on the user's own deployment, including from agent replies. */
export function databaseAppPath(
  databaseId: string,
  tableId?: string,
  viewId?: string,
) {
  const root = `/app/databases/${encodeURIComponent(databaseId)}`;
  if (!tableId) return root;
  const table = `${root}?table=${encodeURIComponent(tableId)}`;
  return viewId ? `${table}&view=${encodeURIComponent(viewId)}` : table;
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
