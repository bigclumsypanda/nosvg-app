import type { ProviderErrorCode } from "@/Application/Security/Types/ProviderErrorCode";
import { PROVIDER_ERROR_CODE_MAP } from "../Config/ProviderErrorCodeMap";

export class ProviderErrorCodeMapper
{
  static from(value: unknown): ProviderErrorCode
  {
    if (typeof value !== "string") {
      return "unknown";
    }

    return PROVIDER_ERROR_CODE_MAP[value] ?? "unknown";
  }
}
