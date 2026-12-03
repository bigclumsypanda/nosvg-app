import type { TextLineWrapper } from "../Models/TextLineWrapper";

export interface TextBreakCandidate
{
  readonly line: string;
  readonly next: string;
  readonly width: number;
  readonly wrapper: TextLineWrapper;
}
