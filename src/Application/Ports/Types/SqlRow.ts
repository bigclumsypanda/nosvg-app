import type { SqlValue } from "@/Application/Ports/Types/SqlValue";

export type SqlRow = Readonly<Record<string, SqlValue>>;
