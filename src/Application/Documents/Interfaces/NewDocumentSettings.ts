import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";

export interface NewDocumentSettings
{
  readonly name?: string;
  readonly defaultName?: string;
  readonly width: number;
  readonly height: number;
  readonly units: "px";
  readonly viewBox?: ViewBox;
  readonly preserveAspectRatio?: string;
}
