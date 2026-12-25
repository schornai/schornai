"use client";

import { redirect, useRouter, useSearchParams } from "next/navigation";
import { shouldOpenHtmlPreview } from "@/lib/storageViewQuery";
import { useEffect } from "react";

export function HtmlPreviewRedirect({ fileHref }: { fileHref: string }) {
  const router = useRouter();
  const query = useSearchParams();
  const autoOpen = shouldOpenHtmlPreview(
    query.get("preview") === "off",
    query.get("view"),
  );

  // Next can replay a cached redirect boundary when the same folder opens
  // with ?preview=off. Recheck the active query on each client navigation.
  useEffect(() => {
    if (autoOpen) router.replace(fileHref);
  }, [autoOpen, fileHref, router]);

  if (typeof window === "undefined" && autoOpen) redirect(fileHref);
  return null;
}
