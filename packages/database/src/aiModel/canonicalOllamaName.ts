/** A port on a registry is not a tag. Preserve registry, namespace and case. */
export function canonicalOllamaName(name: string) {
  return name.lastIndexOf(":") > name.lastIndexOf("/")
    ? name
    : name + ":latest";
}

export function ollamaAliases(name: string) {
  const full = canonicalOllamaName(name);
  return full.endsWith(":latest") ? [full, full.slice(0, -7)] : [full];
}
