export interface ProjectReferenceClock
{
  readonly now: () => string;
  readonly newId: () => string;
}
