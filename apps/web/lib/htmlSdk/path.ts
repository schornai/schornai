import { validateStoragePath } from "@schornio/aibox-package-database/storage/validatePath";
import { z } from "zod";

// Approvals, storage keys and event paths must identify exactly the same file.
// Reject aliases (including Unicode normalization, fragments and escapes).
export const sdkPath = z
  .string()
  .max(1024)
  .refine((path) => {
    try {
      return (
        path === validateStoragePath(path, { allowRoot: true }) &&
        !/[#\p{Cf}]/u.test(path) &&
        path.split("/").every((part) => part.trim() === part)
      );
    } catch {
      return false;
    }
  });
