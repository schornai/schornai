export function documentFavoriteLabel(
  repositoryName: string,
  path: string,
  fileTitle?: string,
) {
  const parts = [repositoryName, ...path.split("/")];
  const fullPath = parts.join(" / ");
  const title = fileTitle?.trim();
  return {
    fullPath,
    name: title || parts.at(-1)!,
    parent: parts.slice(0, -1).join(" / "),
    tooltip: title ? `${title} (${fullPath})` : fullPath,
  };
}
