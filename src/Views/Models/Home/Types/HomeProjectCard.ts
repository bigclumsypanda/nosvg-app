import type { HomeDocument } from "@/Application/Home/Interfaces/HomeDocument";

export type HomeProjectCard = {
  readonly kind: "document";
  readonly document: HomeDocument;
};
