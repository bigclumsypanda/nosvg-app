import type { ExternalOpenEvent } from "@/Application/Ports/Interfaces/ExternalOpenEvent";

export type ExternalOpenListener = (event: ExternalOpenEvent) => void;
