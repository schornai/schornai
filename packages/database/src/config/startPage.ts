import { z } from "zod";

// Older agents have base36 IDs. Both those and UUIDs are single route segments.
const agentId = z.string().regex(/^[a-zA-Z0-9_-]+$/);

export const systemStartPageSchema = z.strictObject({
  agentId: agentId.nullable(),
  allowUserOverride: z.boolean(),
});

export const personalStartPageSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("system"), agentId: z.null() }),
  z.strictObject({ mode: z.literal("dashboard"), agentId: z.null() }),
  z.strictObject({ mode: z.literal("agent"), agentId }),
]);

export type PersonalStartPage = z.infer<typeof personalStartPageSchema>;
export type SystemStartPage = z.infer<typeof systemStartPageSchema>;
export type StartPageAgent = {
  id: string;
  name: string;
  workspaceName: string;
};
export type StartPageSettings = {
  agents: StartPageAgent[];
  personal: PersonalStartPage;
  system: SystemStartPage;
};
