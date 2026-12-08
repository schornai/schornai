import { generate, lexer, parse, type Block, type CssNode } from "css-tree";

export const themeFontFamilies = [
  "Inter",
  "Montserrat",
  "Noto Sans",
  "Noto Serif",
  "Roboto",
  "Public Sans",
  "Space Grotesk",
  "Merriweather",
] as const;

export const maxBaseCssLength = 65536;

const colorToken =
  /^--(?:background|foreground|(?:card|popover|primary|secondary|muted|accent|destructive|success)(?:-foreground)?|border|input|ring|chart-[1-5]|sidebar(?:-(?:foreground|primary(?:-foreground)?|accent(?:-foreground)?|border|ring))?)$/;
const fontToken = /^--font-(?:sans|heading|serif|mono)$/;

function bundledFont(property: string, value: string) {
  const parsed = parse(value, { context: "value" });
  if (parsed.type !== "Value") return undefined;
  // Split the font stack only at top-level commas. Quoted family names and
  // fallback arguments of var() can themselves contain commas.
  const candidates: string[] = [];
  let parts: string[] = [];
  for (const token of parsed.children) {
    if (token.type === "Operator" && token.value === ",") {
      candidates.push(parts.join(" "));
      parts = [];
    } else if (
      token.type === "Function" &&
      token.name === "var" &&
      token.children.first?.type === "Identifier"
    ) {
      parts.push("var(" + token.children.first.name + ")");
    } else {
      parts.push(generate(token));
    }
  }
  candidates.push(parts.join(" "));
  for (const candidate of candidates) {
    const name = candidate
      .trim()
      .replace(/^(['"])(.*)\1$/, "$2")
      .toLowerCase();
    if (name === "var(--font-sans)" && property !== "--font-sans") return name;
    const font = themeFontFamilies.find((family) => {
      const lower = family.toLowerCase();
      return (
        name === lower ||
        name === lower + " variable" ||
        name === "var(--font-" + lower.replaceAll(" ", "-") + ")"
      );
    });
    if (font)
      return (
        '"' +
        font +
        ' Variable", ' +
        (font === "Noto Serif" || font === "Merriweather"
          ? "serif"
          : "sans-serif")
      );
  }
  return undefined;
}

const propertyGrammars: [RegExp, string][] = [
  [colorToken, "color"],
  [/^--radius$/, "border-radius"],
  [/^--spacing$/, "padding"],
  [/^--tracking-(?:tighter|tight|normal|wide|wider|widest)$/, "letter-spacing"],
  [/^--shadow-(?:2xs|xs|sm|md|lg|xl|2xl)$/, "box-shadow"],
];

function themeValue(property: string, value: string) {
  if (fontToken.test(property)) return bundledFont(property, value);
  const cssProperty = propertyGrammars.find(([pattern]) =>
    pattern.test(property),
  )?.[1];
  if (!cssProperty || !/^[\w\s#.,%()+*/-]+$/.test(value)) return;
  // Validate variable references by substituting a value of the expected type
  // for the grammar check. Only named theme colors may reference another color.
  const check =
    cssProperty === "color"
      ? value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (original, token: string) =>
          colorToken.test(token) ||
          /^--color-(?:[a-z]+-\d{2,3}|black|white)$/.test(token)
            ? "#000"
            : original,
        )
      : value;
  return lexer.matchProperty(cssProperty, check).matched ? value : undefined;
}

/** Compile only theme declarations. Never put the untrusted input into a style element. */
export function compileBaseThemeCss(source: string): string | null {
  if (source.length > maxBaseCssLength) return null;
  if (!source.trim()) return "";
  const defaults = new Map<string, string>();
  const root = new Map<string, string>();
  const dark = new Map<string, string>();
  let found = false;
  function collect(
    block: Block,
    tokens: Map<string, string>,
    fontsOnly = false,
  ) {
    for (const node of block.children) {
      if (
        node.type !== "Declaration" ||
        (fontsOnly && !fontToken.test(node.property))
      )
        continue;
      const value = themeValue(
        node.property,
        generate(node.value)
          .replace(/\/\*[\s\S]*?\*\//g, " ")
          .trim(),
      );
      if (value) tokens.set(node.property, value);
    }
  }
  function visit(node: CssNode) {
    if (node.type === "Atrule" && node.block) {
      if (
        node.name === "layer" &&
        node.prelude &&
        generate(node.prelude) === "base"
      )
        node.block.children.forEach(visit);
      if (node.name === "theme") collect(node.block, defaults, true);
    }
    if (node.type !== "Rule") return;
    const selector = generate(node.prelude);
    if (
      selector === ":root" ||
      selector === ".dark" ||
      selector === ":root.dark"
    ) {
      found = true;
      collect(node.block, selector === ":root" ? root : dark);
    }
  }
  try {
    const sheet = parse(source);
    if (sheet.type !== "StyleSheet") return null;
    sheet.children.forEach(visit);
  } catch {
    return null;
  }
  if (!found) return null;
  function rule(selector: string, tokens: Map<string, string>) {
    return tokens.size
      ? selector +
          "{" +
          Array.from(tokens, ([k, v]) => k + ":" + v + ";").join("") +
          "}"
      : "";
  }
  return (
    rule("html:root", new Map([...defaults, ...root])) +
    rule("html:root.dark", dark)
  );
}
