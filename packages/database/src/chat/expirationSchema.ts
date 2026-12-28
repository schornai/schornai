import { z } from "zod";

export const chatExpirationSchema = z.object({
  agentId: z.string().regex(/^[a-zA-Z0-9-]+$/),
  activityId: z.uuid(),
  seconds: z.literal(43_200).nullable(),
});
// Administrative deletion reuses the expiry worker for both activity types.
// Only a chat can receive a user-configured deadline.
export const chatExpirationJobSchema = z
  .object({ documentName: z.string() })
  .transform(({ documentName }, context) => {
    const match =
      /^(?:activity_chat___|activity_transcription__)([0-9a-fA-F-]{36})_[a-zA-Z0-9-]+$/.exec(
        documentName,
      );
    if (!match) {
      context.addIssue({
        code: "custom",
        message: "Invalid activity document",
      });
      return z.NEVER;
    }
    return { documentName, activityId: match[1]! };
  });
export type ChatExpiration = {
  seconds: number | null;
  expiresAt: string | null;
};
