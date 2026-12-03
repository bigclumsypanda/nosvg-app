import type { DatabaseStep } from "@/Application/Ports/Interfaces/DatabaseStep";

export interface Migration
{
  readonly version: number;
  readonly name: string;
  readonly up: readonly DatabaseStep[];
}
