export function isStorageListView(view?: string | null) {
  return view === "columns" || view === "table" || !!view?.startsWith("tiles-");
}

export function shouldOpenHtmlPreview(
  filesOnly?: boolean,
  view?: string | null,
) {
  return !filesOnly && !isStorageListView(view);
}

// Existing file links use ?view=source or ?view=history. If the folder
// already owns "view", keep its layout for the return trip.
export function fileTabUrl(href: string, tab: string) {
  const url = new URL(href);
  const query = url.searchParams;
  if (isStorageListView(query.get("view"))) {
    query.set("tab", tab);
  } else {
    query.delete("tab");
    query.set("view", tab);
  }
  return url.href;
}

// Folder links must not redirect back to the file the user just left.
export function storageViewQuery(
  searchParams?: URLSearchParams,
  filesOnly = false,
) {
  const query = new URLSearchParams(searchParams);
  query.delete("tab");
  if (filesOnly) query.delete("preview");
  const fileQuery = query.size ? `?${query}` : "";
  if (filesOnly) query.set("preview", "off");
  const folderQuery = query.size ? `?${query}` : "";
  return { fileQuery, folderQuery };
}
