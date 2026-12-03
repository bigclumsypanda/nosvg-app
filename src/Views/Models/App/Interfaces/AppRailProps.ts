import type { AgentSetupStatus } from "./AgentSetupStatus";
import type { AppRailItem } from "./AppRailItem";
import type { AppRailMode } from "./AppRailMode";

export interface AppRailProps<TValue extends string>
{
  readonly label: string;
  readonly items: readonly AppRailItem<TValue>[];
  readonly status?: AgentSetupStatus;
  readonly testId?: string;
  readonly testIdPrefix: string;
  readonly isDisabled?: (value: TValue) => boolean;
  readonly mode?: AppRailMode;
  readonly className?: string;
  readonly inert?: boolean;
}
