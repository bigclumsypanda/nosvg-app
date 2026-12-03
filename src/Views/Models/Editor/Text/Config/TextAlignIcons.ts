import { AlignCenter, AlignJustify, AlignLeft, AlignRight, type LucideIcon } from "lucide-react";

import type { TextAlign } from "@/Domain/Text/Types/TextAlign";

export const TEXT_ALIGN_ICONS = {
  start: AlignLeft,
  middle: AlignCenter,
  end: AlignRight,
  justify: AlignJustify,
} satisfies Record<TextAlign, LucideIcon>;
