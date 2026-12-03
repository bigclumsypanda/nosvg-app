import { memo } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import type { ReleaseNotesProps } from "@/Views/Models/Updates/Interfaces/ReleaseNotesProps";

const REMARK_PLUGINS = [remarkGfm];

const NOTES_CLASSES = [
  "text-xs leading-relaxed break-words text-muted-foreground",
  "[&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-2",
  "[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em]",
  "[&_h1]:mt-2 [&_h1]:mb-1 [&_h1]:font-medium [&_h1]:text-foreground [&_h2]:mt-2 [&_h2]:mb-1 [&_h2]:font-medium [&_h2]:text-foreground [&_h3]:mt-2 [&_h3]:mb-1 [&_h3]:font-medium [&_h3]:text-foreground",
  "[&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4",
  "[&_p]:mb-1.5 [&_p:last-child]:mb-0",
].join(" ");

export const ReleaseNotes = memo(function ReleaseNotes({ notes, onOpenLink }: ReleaseNotesProps) {
  const components: Components = {
    a({ children, href })
    {
      if (href === undefined || href.length === 0) {
        return <span>{children}</span>;
      }

      return (
        <a
          href={href}
          onClick={(event) => {
            event.preventDefault();
            onOpenLink(href);
          }}
        >
          {children}
        </a>
      );
    },
  };

  return (
    <div className={NOTES_CLASSES} data-testid="app-update-release-notes">
      <Markdown remarkPlugins={REMARK_PLUGINS} components={components}>
        {notes}
      </Markdown>
    </div>
  );
});
