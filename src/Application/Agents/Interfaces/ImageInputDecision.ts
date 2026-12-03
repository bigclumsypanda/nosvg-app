export interface ImageInputDecision
{
  readonly allowed: boolean;
  readonly warning: "none";
  readonly requiresVerification: boolean;
  readonly reason?: "image-input-not-supported";
}
