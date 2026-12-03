export interface AppConfig
{
  readonly environment: "development" | "production";
  readonly appName: string;
  readonly debug: boolean;
}
