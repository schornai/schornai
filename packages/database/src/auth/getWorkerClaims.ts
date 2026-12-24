import { getWorkerAuthorization } from "./getWorkerAuthorization.ts";

/** Recheck the delegation ceiling for operations that need roles only. */
export async function getWorkerClaims(
  ...args: Parameters<typeof getWorkerAuthorization>
) {
  return (await getWorkerAuthorization(...args)).claims;
}
