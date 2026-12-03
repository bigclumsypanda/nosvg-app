import type { LayersPanelNodeActions } from "./LayersPanelNodeActions";

export interface PackTreeNodeActions extends LayersPanelNodeActions
{
  readonly isFrameActive: (frameId: string) => boolean;
  readonly focusFrameLabel: (name: string) => string;
  readonly sortingLabel: (name: string, sorting: string) => string;
  readonly focusFrame: (frameId: string) => void;
}
