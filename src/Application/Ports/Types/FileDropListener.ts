import type { FileDropEvent } from "@/Application/Ports/Types/FileDropEvent";

export type FileDropListener = (event: FileDropEvent) => void;
