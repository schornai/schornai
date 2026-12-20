import type { DatabaseSummary } from "@schornio/aibox-package-database/database/_types";
import type { SettingFavorites } from "@schornio/aibox-package-database/config/favoritesSchema";
import type { WorkspaceClaim } from "../../../../app/_models/getWorkspaceClaims";
export const workspace: WorkspaceClaim = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Kinoclub",
  claim: "workspace-admin",
  description: "Gemeinsame Filmabende",
  createdAt: new Date("2026-01-15T12:00:00Z"),
  autoJoin: false,
};
export const database: DatabaseSummary = {
  id: "11111111-1111-4111-8111-111111111112",
  workspaceId: workspace.id,
  name: "Filmtagebuch",
  description: "Filme, persönliche Kritiken und Kinobesuche.",
  color: { type: "color-oklch-hue", oklchHue: 220 },
  icon: { type: "icon-lucide", iconName: "film" },
};
export const favorites: SettingFavorites = {
  version: "favorites-v2",
  showInSidebar: true,
  favorites: [{ id: database.id, type: "database" }],
};
