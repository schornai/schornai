"use client";

import { Languages, Moon, Sun } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@schornio/aibox-package-ui/components/select";
import { fallbackLanguage, languages } from "../../lib/languages";
import { useChangeLanguage, useT } from "next-i18next/client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { LogoSchornAI } from "@schornio/aibox-package-ui/components/logo-schornai";
import { RELEASE_NAME } from "@schornio/aibox-package-ui/lib/release";
import { buttonVariants } from "@schornio/aibox-package-ui/components/button";
import { useTheme } from "next-themes";

export function Footer({
  releaseName = RELEASE_NAME,
}: {
  releaseName?: string;
}) {
  const { t, i18n } = useT(undefined, { useSuspense: false });
  const changeLanguage = useChangeLanguage();

  const { setTheme, resolvedTheme } = useTheme();
  const [hydrationSafeResolvedTheme, setHydrationSafeResolvedTheme] =
    useState<typeof resolvedTheme>("light");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHydrationSafeResolvedTheme(resolvedTheme);
  }, [resolvedTheme]);

  return (
    <footer className="bg-muted @container">
      <hr />
      <div className="flex flex-col-reverse items-center justify-between gap-3 px-5 py-1 lg:flex-row">
        <div className="flex items-center gap-2">
          <a href="https://schorn.ai" target="_blank" rel="noopener noreferrer">
            <LogoSchornAI
              variant="signet"
              className="text-muted-foreground w-6"
            />
          </a>
          <span className="text-muted-foreground text-xs">{releaseName}</span>
        </div>
        <div className="flex max-w-full flex-col gap-3 lg:flex-row">
          <div className="grid lg:flex @min-[18rem]:grid-cols-2">
            <Link
              data-slot="button"
              className={buttonVariants({ variant: "ghost" })}
              href="/feedback"
            >
              {t("footer.feedback")}
            </Link>
            <a
              data-slot="button"
              className={buttonVariants({ variant: "ghost" })}
              href="https://schorn.ai/docs"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("footer.docs")}
            </a>
          </div>
          <div className="grid gap-3 lg:flex @min-[18rem]:grid-cols-2">
            <Select
              onValueChange={(value) =>
                void changeLanguage(value ?? fallbackLanguage)
              }
              value={i18n.resolvedLanguage ?? i18n.language}
            >
              <SelectTrigger
                className="w-full"
                aria-label={t("footer.labelLanguage")}
              >
                <Languages />
                <span className="truncate lg:hidden">
                  {
                    languages.find(
                      ({ code }) =>
                        code === (i18n.resolvedLanguage ?? i18n.language),
                    )?.name
                  }
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {languages.map(({ code, name }) => (
                    <SelectItem key={code} value={code}>
                      <bdi lang={code}>{name}</bdi>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select
              onValueChange={(value) => void setTheme(value as string)}
              value={hydrationSafeResolvedTheme}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  <Sun className="block dark:hidden" />
                  <Moon className="hidden dark:flex" />
                  <span className="block lg:hidden dark:hidden">
                    {t("footer.labelThemeLight")}
                  </span>
                  <span className="hidden max-lg:dark:flex">
                    {t("footer.labelThemeDark")}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="light">
                    {t("footer.labelThemeLight")}
                  </SelectItem>
                  <SelectItem value="dark">
                    {t("footer.labelThemeDark")}
                  </SelectItem>
                  <SelectItem value="system">
                    {t("footer.labelThemeSystem")}
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
    </footer>
  );
}
