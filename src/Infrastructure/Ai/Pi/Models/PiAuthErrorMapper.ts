import type { PiAuthErrorCategory } from "@/Application/Providers/Pi/Types/PiAuthErrorCategory";
import type { PiAuthOutcome } from "@/Application/Providers/Pi/Types/PiAuthOutcome";
import type { PiAuthRefreshOutcome } from "@/Application/Providers/Pi/Types/PiAuthRefreshOutcome";
import type { PiAuthUnsupportedReason } from "@/Application/Providers/Pi/Types/PiAuthUnsupportedReason";
import { AUTHENTICATION_PATTERN, NETWORK_PATTERN } from "../Config/PiAuthErrorPatterns";

export class PiAuthErrorMapper
{
  static outcome(error: unknown, wasAborted: boolean): PiAuthOutcome
  {
    if (wasAborted || PiAuthErrorMapper.isAbort(error)) {
      return { status: "cancelled" };
    }

    return {
      status: "failed",
      category: PiAuthErrorMapper.category(error),
      message: PiAuthErrorMapper.message(error),
    };
  }

  static refreshOutcome(error: unknown, helperAvailable: boolean): PiAuthRefreshOutcome
  {
    if (!helperAvailable && PiAuthErrorMapper.isOAuthError(error)) {
      return {
        status: "unsupported",
        reason: "oauth-requires-auth-helper" satisfies PiAuthUnsupportedReason,
        message: PiAuthErrorMapper.message(error),
      };
    }

    return {
      status: "failed",
      category: PiAuthErrorMapper.category(error),
      message: PiAuthErrorMapper.message(error),
    };
  }

  static category(error: unknown): PiAuthErrorCategory
  {
    const message = PiAuthErrorMapper.message(error);

    if (PiAuthErrorMapper.isOAuthError(error) || AUTHENTICATION_PATTERN.test(message)) {
      return "authentication";
    }

    if (NETWORK_PATTERN.test(message)) {
      return "network";
    }

    return "provider";
  }

  static message(error: unknown): string
  {
    if (error instanceof Error) {
      return error.message;
    }

    return String(error);
  }

  private static isAbort(error: unknown): boolean
  {
    return error instanceof Error && error.name === "AbortError";
  }

  private static isOAuthError(error: unknown): boolean
  {
    return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "oauth";
  }
}
