export type NewProjectFileInput = {
  readonly name?: string;
  readonly packName?: string;
  readonly frameName?: string;
  readonly frameWidth?: number;
  readonly frameHeight?: number;
  readonly now?: () => string;
};
