const allowed = new Set([
  "DATABASE_ROW_LOCKED",
  "DATABASE_ROW_REFERENCED",
  "DATABASE_CHANGED",
  "DATABASE_INVALID_LINK",
  "DATABASE_ATTACHMENT_INVALID",
]);
export function isDatabaseError(message: string) {
  return allowed.has(message);
}
export function databaseError({ message }: { message: string }) {
  return new Error(isDatabaseError(message) ? message : "DATABASE_SAVE_FAILED");
}
