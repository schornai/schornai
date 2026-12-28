"use client";
import { createContext, useContext } from "react";
import type {
  AppColor,
  AppIcon,
} from "@schornio/aibox-package-database/_shared/_types";
import type { SettingFavorites } from "@schornio/aibox-package-database/config/favoritesSchema";

export type ChatAgents = {
  byId: ReadonlyMap<string, { icon?: AppIcon; color?: AppColor }>;
  favorites: SettingFavorites;
};

export const ChatAgentsContext = createContext<ChatAgents | undefined>(
  undefined,
);

export function useChatAgent(agentId?: string) {
  const agents = useContext(ChatAgentsContext);
  return agentId ? agents?.byId.get(agentId) : undefined;
}
