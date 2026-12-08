import "@schornio/aibox-package-ui/globals.css";

import { CodeProvider } from "@schornio/aibox-package-ui/components/code";
import { I18nProvider } from "./_components/I18nProvider";
import Loading from "./loading";
import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import Script from "next/script";
import { ThemeProvider } from "./_components/ThemeProvider";
import { TooltipProvider } from "@schornio/aibox-package-ui/components/tooltip";
import { compileBaseThemeCss } from "@schornio/aibox-package-database/config/baseThemeCss";
import { tryAsync } from "@schornio/aibox-package-utils/tryAsync";
import { getSystemConfigTheme } from "./_models/systemConfigTheme";
import i18nConfig from "../i18n.config";
import { initServerI18next } from "next-i18next/server";
import {
  fallbackLanguage,
  getLanguageDirection,
  supportedLanguages,
} from "../lib/languages";

initServerI18next(i18nConfig);

async function BaseThemeStyles() {
  await io();
  const { data: theme } = await tryAsync(getSystemConfigTheme);
  const css = theme?.baseCss && compileBaseThemeCss(theme.baseCss);
  return css ? <style>{css}</style> : null;
}

// The i18n proxy persists its negotiated language before the browser parses the shell.
const languageDirections = Object.fromEntries(
  supportedLanguages.map((language) => [
    language,
    getLanguageDirection(language),
  ]),
);
const initializeDocumentLanguage = `{
  const language = document.cookie.match(/(?:^|;\\s*)i18next=([^;]+)/)?.[1];
  const directions = ${JSON.stringify(languageDirections)};
  if (Object.hasOwn(directions, language)) {
    document.documentElement.lang = language;
    document.documentElement.dir = directions[language];
  }
}`;

export const metadata: Metadata = {
  appleWebApp: true,
  description: "schorn.ai App",
  icons: {
    apple: "/brand/squared.png",
    icon: "/brand/squared.png",
  },
  title: "schorn.ai App",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={fallbackLanguage}
      dir={getLanguageDirection(fallbackLanguage)}
      className="font-sans"
      suppressHydrationWarning
    >
      <head>
        <Script id="document-language" strategy="beforeInteractive">
          {initializeDocumentLanguage}
        </Script>
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <Suspense fallback={<Loading />}>
            <BaseThemeStyles />
            <I18nProvider>
              <TooltipProvider>
                <CodeProvider>{children}</CodeProvider>
              </TooltipProvider>
            </I18nProvider>
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
