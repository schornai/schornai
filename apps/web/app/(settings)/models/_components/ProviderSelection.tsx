"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { externalModelProviders, providers } from "../providers";
export function ProviderSelection() {
  return (
    <ul className="mx-auto flex w-full max-w-xl flex-col gap-2">
      {externalModelProviders.map((provider) => (
        <li key={provider}>
          <Button
            className="w-full justify-between"
            variant="outline"
            nativeButton={false}
            render={<Link href={`/models/new/${provider}`} />}
          >
            {providers[provider].name}
            <ArrowRight data-icon="inline-end" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
