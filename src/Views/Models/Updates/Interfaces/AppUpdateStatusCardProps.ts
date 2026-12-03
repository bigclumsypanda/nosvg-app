import type { AppUpdateAction } from "../Types/AppUpdateAction";
import type { AppUpdateStatusView } from "./AppUpdateStatusView";

export interface AppUpdateStatusCardProps
{
  readonly view: AppUpdateStatusView;
  readonly layout: "panel" | "popover";
  readonly onAction: (action: AppUpdateAction) => void;
  readonly onOpenLink: (url: string) => void;
  readonly trailingAction?: { readonly label: string; readonly onClick: () => void };
}
