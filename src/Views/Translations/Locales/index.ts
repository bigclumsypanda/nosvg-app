import { en } from "./en";

export const RESOURCES = { en } as const;

export const NAMESPACES = Object.keys(en) as readonly (keyof typeof en)[];
