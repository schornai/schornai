"use server";

import { dispatchSdk, sdkInput } from "@/lib/htmlSdk/dispatch";
import { serverActionClient } from "@/lib/serverActionClient";

export const storageHtmlSdk = serverActionClient
  .inputSchema(sdkInput)
  .action(async ({ parsedInput }) => dispatchSdk(parsedInput));
