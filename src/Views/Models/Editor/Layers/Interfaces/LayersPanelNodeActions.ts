export interface LayersPanelNodeActions
{
  readonly collapseLabel: (name: string) => string;
  readonly expandLabel: (name: string) => string;
  readonly hideLabel: (name: string) => string;
  readonly showLabel: (name: string) => string;
  readonly lockLabel: (name: string) => string;
  readonly unlockLabel: (name: string) => string;
  readonly renameLabel: (name: string) => string;
  readonly toggleVisibility: (id: string, visible: boolean) => void;
  readonly toggleLock: (id: string, locked: boolean) => void;
  readonly openContextMenu: (id: string, position: { readonly x: number; readonly y: number }, origin?: HTMLElement | null) => void;
}
