export interface ServiceErrorPayload
{
  readonly kind: "service";
  readonly message: string;
  readonly operation?: string;
  readonly detail?: string;
}
