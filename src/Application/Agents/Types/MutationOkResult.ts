export type MutationOkResult = {
  ok: true;
  summary: string;
  previousRevision: number;
  revision: number;
  data: unknown;
};
