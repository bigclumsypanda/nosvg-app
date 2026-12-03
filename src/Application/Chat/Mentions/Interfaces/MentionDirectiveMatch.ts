import type { MentionDirective } from "./MentionDirective";

export type MentionDirectiveMatch = MentionDirective & {
  readonly start: number;
  readonly length: number;
};
