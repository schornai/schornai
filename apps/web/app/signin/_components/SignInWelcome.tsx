import { MarkdownProse } from "@schornio/aibox-package-ui/components/markdown-prose";

export function SignInWelcome({ children }: { children: string }) {
  return (
    <div className="bg-primary text-primary-foreground flex items-center justify-center">
      <MarkdownProse className="prose-headings:text-inherit prose-a:text-inherit prose-blockquote:text-inherit prose-strong:text-inherit max-w-lg p-3 text-inherit marker:text-current [&_th]:text-inherit">
        {children}
      </MarkdownProse>
    </div>
  );
}
