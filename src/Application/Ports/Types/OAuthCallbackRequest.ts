// Third-party OAuth clients accept only registered redirect URIs: a fixed port is advertised as localhost, the socket stays on 127.0.0.1.
export interface OAuthCallbackRequest
{
  readonly port?: number;
  readonly path?: string;
}
