import { cn } from "@/Views/Lib/Cn/cn";
import { JsonTokens } from "@/Views/Lib/Format/JsonTokens";
import type { JsonTokenKind } from "@/Views/Lib/Format/Types/JsonTokenKind";

const TOKEN_CLASSES: Readonly<Record<JsonTokenKind, string | undefined>> = {
  key: "text-info",
  string: "text-success",
  literal: "text-warning",
  punctuation: "text-muted-foreground",
  space: undefined,
};

export function JsonBlock({ text, className }: { readonly text: string; readonly className?: string })
{
  return (
    <pre className={cn("overflow-x-auto rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre nosvg-selectable cursor-text", className)}>
      <code>
        {JsonTokens.of(text).map((token, index) => <span key={index} className={TOKEN_CLASSES[token.kind]}>{token.text}</span>)}
      </code>
    </pre>
  );
}
