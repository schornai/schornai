import type { Database } from "../_shared/_supabase.ts";
import type { chatbotSchema } from "./_schemas.ts";
import type z from "zod/v4";

export type ChatbotDatabaseRow =
  Database["public"]["Tables"]["chatbots"]["Row"];

export type Chatbot = z.infer<typeof chatbotSchema> & {
  organization?: unknown;
};
