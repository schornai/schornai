import "@schornio/aibox-package-ui/globals.css";
import { getT, initServerI18next } from "next-i18next/server";
import { CodeProvider } from "@schornio/aibox-package-ui/components/code";
import { I18nProvider } from "./_components/I18nProvider";
import type { Metadata } from "next";
import { ThemeProvider } from "./_components/ThemeProvider";
import { TooltipProvider } from "@schornio/aibox-package-ui/components/tooltip";
import { getLanguageDirection } from "../lib/languages";
import { getSystemConfigTheme } from "./_models/systemConfigTheme";
import i18nConfig from "../i18n.config";
import { themeStyles } from "../lib/themeDesign";
import { tryAsync } from "@schornio/aibox-package-utils/tryAsync";

initServerI18next(i18nConfig);

export const instant = false;

export const metadata: Metadata = {
  appleWebApp: true,
  description: "schorn.ai App",
  title: "schorn.ai App",
};

export default async function RootLayout(props: LayoutProps<"/">) {
  const [{ lng }, { data: theme }] = await Promise.all([
    getT(),
    tryAsync(getSystemConfigTheme),
  ]);
  const css = themeStyles(theme?.design);
  return (
    <html lang={lng} dir={getLanguageDirection(lng)} suppressHydrationWarning>
      <body className="antialiased">
        {css && <style>{css}</style>}
        <ThemeProvider>
          <I18nProvider>
            <TooltipProvider>
              <CodeProvider>
                <div className="flex min-h-svh flex-col">{props.children}</div>
              </CodeProvider>
            </TooltipProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
