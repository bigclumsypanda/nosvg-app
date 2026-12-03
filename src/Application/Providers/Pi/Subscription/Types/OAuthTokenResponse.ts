export interface OAuthTokenResponse
{
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: number;
}
