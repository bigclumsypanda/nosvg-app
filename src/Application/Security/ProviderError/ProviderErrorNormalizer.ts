import type { ProviderErrorContext } from "../Interfaces/ProviderErrorContext";
import type { ProviderErrorDiagnostic } from "../Interfaces/ProviderErrorDiagnostic";
import { StringRedactor } from "../Redaction/StringRedactor";
import { ProviderErrorClassifier } from "./ProviderErrorClassifier";
import { ProviderErrorDiagnostics } from "./ProviderErrorDiagnostics";

export class ProviderErrorNormalizer
{
  static normalize(error: unknown, context: ProviderErrorContext = {}): ProviderErrorDiagnostic
  {
    const record = ProviderErrorDiagnostics.asRecord(error);
    const embedded = ProviderErrorDiagnostics.embeddedDiagnostic(error);
    const message = embedded?.message ?? (error instanceof Error ? error.message : record?.["message"]);
    const status = embedded?.status ?? ProviderErrorDiagnostics.statusFrom(record);
    const headers = embedded?.responseHeaders ?? ProviderErrorDiagnostics.responseHeadersFrom(record);
    const body = embedded?.body ?? ProviderErrorDiagnostics.responseBodyFrom(record);
    const secrets = context.secrets;

    const code = embedded?.code
      ?? ProviderErrorClassifier.classify(error, status, body, context.code, context.operation, context.localEndpoint === true || context.providerKind === "local");

    const category = embedded?.category ?? ProviderErrorDiagnostics.categoryForCode(code);
    const retryAfter = ProviderErrorDiagnostics.retryAfterMs(headers, body, context.nowMs ?? Date.now());
    const embeddedCapability = ProviderErrorDiagnostics.capabilityValue(embedded?.capability);
    const stage = context.stage ?? embedded?.stage ?? (context.responseStarted === true ? "response" : undefined);
    const retryCount = context.retryCount ?? embedded?.retryCount;
    const durationMs = context.durationMs ?? embedded?.durationMs;

    return {
      message: ProviderErrorDiagnostics.safeDiagnosticMessage(typeof message === "string" ? message : "provider request failed", secrets),
      code,
      category,
      retryable: embedded?.retryable ?? ProviderErrorDiagnostics.retryableForCategory(category),
      ...(retryAfter === undefined ? {} : { retryAfterMs: retryAfter }),
      ...(retryCount === undefined ? {} : { retryCount }),
      ...(durationMs === undefined ? {} : { durationMs }),
      ...(stage === undefined ? {} : { stage }),
      ...(context.profileId === undefined ? {} : { profileId: context.profileId }),
      ...(context.modelId === undefined ? {} : { modelId: context.modelId }),
      suggestedAction: ProviderErrorDiagnostics.diagnosticAction(category),
      ...(typeof status === "number" ? { status } : {}),
      requestHeaders: StringRedactor.redactHeaders(context.requestHeaders ?? {}, secrets),
      ...(headers === undefined ? {} : { responseHeaders: StringRedactor.redactHeaders(headers, secrets) }),
      ...(body === undefined ? {} : { body: ProviderErrorDiagnostics.safeDiagnosticBody(body, secrets) }),
      ...(context.providerKind === undefined ? {} : { providerKind: context.providerKind }),
      ...(context.operation === undefined ? {} : { operation: context.operation }),
      ...(context.requestId === undefined ? {} : { requestId: context.requestId }),
      ...(embeddedCapability === undefined && context.capability === undefined ? {} : { capability: embeddedCapability ?? context.capability }),
    };
  }
}
