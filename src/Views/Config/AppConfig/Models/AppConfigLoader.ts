import { SAFE_FRONTEND_ENV_NAME_SET } from "../Config/FrontendEnvNames.ts";
import { ConfigError } from "../Errors/ConfigError.ts";
import type { AppConfig } from "../Interfaces/AppConfig.ts";

// Vite embeds VITE_ env values into the bundle: allow only listed non-secret vars; secrets stay in Stronghold.
export class AppConfigLoader
{
  static validateFrontendEnv(env: Readonly<Record<string, string | undefined>>): void
  {
    const unsupportedNames = Object.keys(env).filter((name) => name.startsWith("VITE_") && !SAFE_FRONTEND_ENV_NAME_SET.has(name));

    if (unsupportedNames.length === 0) {
      return;
    }

    throw new ConfigError(
      `Refusing unsupported frontend environment variables: ${unsupportedNames.join(", ")}. `
        + "Only VITE_APP_NAME, VITE_APP_ENV and VITE_APP_DEBUG are public; provider credentials "
        + "belong to the secure-storage task and never to frontend env files.",
    );
  }

  static load(env: Readonly<Record<string, string | undefined>>): AppConfig
  {
    AppConfigLoader.validateFrontendEnv(env);

    return {
      environment: env.VITE_APP_ENV === "production" ? "production" : "development",
      appName: env.VITE_APP_NAME ?? "NoSVG",
      debug: env.VITE_APP_DEBUG === "true",
    };
  }
}
