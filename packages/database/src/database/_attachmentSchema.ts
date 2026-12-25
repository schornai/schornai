import { z } from "zod";

export const attachmentSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(255)
    .regex(/^[^/\\\r\n]+$/),
  path: z.string().max(160),
  size: z
    .number()
    .int()
    .positive()
    .max(20 * 1024 * 1024),
  type: z.string().max(255),
});
