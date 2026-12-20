const allowed = new Set([
  "DATABASE_ROW_LOCKED",
  "DATABASE_ROW_REFERENCED",
  "DATABASE_CHANGED",
  "DATABASE_INVALID_LINK",
  "DATABASE_ATTACHMENT_INVALID",
]);
export function databaseError({ message }: { message: string }) {
  return new Error(allowed.has(message) ? message : "DATABASE_SAVE_FAILED");
}
