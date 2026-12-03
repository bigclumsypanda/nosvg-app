import { Fragment } from "react";

import { MentionChip } from "@/Views/Components/Chat/MentionChip";
import { MentionTextSplitter } from "@/Views/Models/Chat/Mentions/MentionTextSplitter";

export function MentionChipText({ text }: { readonly text: string })
{
  const parts = MentionTextSplitter.split(text);

  return (
    <>
      {parts.map((part, index) => {
        if (part.kind === "chip") {
          return (
            <MentionChip
              key={`chip-${String(index)}`}
              id={part.id}
              type={part.type}
              label={part.label}
            />
          );
        }

        return <Fragment key={`text-${String(index)}`}>{part.text}</Fragment>;
      })}
    </>
  );
}
