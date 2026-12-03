import { CircleAlert, CircleArrowDown, CircleCheck, Info, LoaderCircle, type LucideIcon } from "lucide-react";

import type { AppUpdateTone } from "../Types/AppUpdateTone";

export const APP_UPDATE_TONE_ICONS = {
  neutral: { icon: Info, className: "text-muted-foreground" },
  busy: { icon: LoaderCircle, className: "animate-spin text-muted-foreground" },
  success: { icon: CircleCheck, className: "text-success" },
  attention: { icon: CircleArrowDown, className: "text-primary" },
  error: { icon: CircleAlert, className: "text-destructive" },
} as const satisfies Record<AppUpdateTone, { readonly icon: LucideIcon; readonly className: string }>;
