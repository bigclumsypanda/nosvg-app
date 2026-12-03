import { SecurityError } from "@/Application/Errors/SecurityError";
import { RENDER_ENGINE_COMPATIBILITY_KEY } from "@/Application/Ports/Config/RenderEngineCompatibilityKey";
import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";
import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { ExternalOpenEvent } from "@/Application/Ports/Interfaces/ExternalOpenEvent";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";
import type { ProviderHttpResponse } from "@/Application/Ports/Interfaces/ProviderHttpResponse";
import type { RecoveryRecord } from "@/Application/Ports/Interfaces/RecoveryRecord";
import type { SaveDocumentOptions } from "@/Application/Ports/Interfaces/SaveDocumentOptions";
import type { SystemNotification } from "@/Application/Ports/Interfaces/SystemNotification";
import type { WindowState } from "@/Application/Ports/Interfaces/WindowState";
import type { AppUpdateCheck } from "@/Application/Ports/Types/AppUpdateCheck";
import type { ExternalOpenListener } from "@/Application/Ports/Types/ExternalOpenListener";
import type { FileDropListener } from "@/Application/Ports/Types/FileDropListener";
import type { McpServerHostListener } from "@/Application/Ports/Types/McpServerHostListener";
import type { McpServerHostReply } from "@/Application/Ports/Types/McpServerHostReply";
import type { McpServerStatus } from "@/Application/Ports/Types/McpServerStatus";
import type { ProjectRecoveryMeta } from "@/Application/Projects/Recovery/Interfaces/ProjectRecoveryMeta";
import type { PathScope } from "@/Application/Security/Interfaces/PathScope";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import { DEFAULT_HEALTH, DEFAULT_METADATA } from "../Config/MockBridgeConfig";
import type { MockDatabaseEngine } from "../Interfaces/MockDatabaseEngine";
import type { MockNativeBridgeOptions } from "../Interfaces/MockNativeBridgeOptions";
import type { MockNativeBridgeTestHooks } from "../Interfaces/MockNativeBridgeTestHooks";
import type { MockProviderConfig } from "../Interfaces/MockProviderConfig";
import type { MockSaveFailure } from "../Interfaces/MockSaveFailure";
import type { MockScopes } from "../Interfaces/MockScopes";
import { appDataMockMethods } from "../Mixins/AppDataMixins";
import { appLifecycleMockMethods } from "../Mixins/AppLifecycleMixins";
import { appUpdateMockMethods } from "../Mixins/AppUpdateMixins";
import { clipboardMockMethods } from "../Mixins/ClipboardMixins";
import { databaseMockMethods } from "../Mixins/DatabaseMixins";
import { documentFilesMockMethods } from "../Mixins/DocumentFilesMixins";
import { mcpServerHostMockMethods } from "../Mixins/McpServerHostMixins";
import { oauthLoopbackMockMethods } from "../Mixins/OAuthLoopbackMixins";
import { pictureDownloadMockMethods } from "../Mixins/PictureDownloadMixins";
import { projectFileMockMethods } from "../Mixins/ProjectFileMixins";
import { projectRecoveryMockMethods } from "../Mixins/ProjectRecoveryMixins";
import { providerHttpMockMethods } from "../Mixins/ProviderHttpMixins";
import { recoveryMockMethods } from "../Mixins/RecoveryMixins";
import { rendererMockMethods } from "../Mixins/RendererMixins";
import { secureStorageMockMethods } from "../Mixins/SecureStorageMixins";
import { svgGateMockMethods } from "../Mixins/SvgGateMixins";
import { systemNotificationMockMethods } from "../Mixins/SystemNotificationMixins";
import { vectorizationMockMethods } from "../Mixins/VectorizationMixins";
import { windowControlsMockMethods } from "../Mixins/WindowControlsMixins";
import { workspaceFileMockMethods } from "../Mixins/WorkspaceFileMixins";

export { MOCK_ARTWORK } from "../Config/MockDocumentConfig";
export { MockDocumentStore } from "./MockDocumentStore";

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- deliberate TS mixin pattern (see the `export interface MockNativeBridge` merge below): the class owns state/construction, the merged interface declares the type surface the prototype mixins install at module load, verified by the full test suite exercising every NativeBridge method through this class.
export class MockNativeBridge
{
  readonly engineCompatibilityKey = RENDER_ENGINE_COMPATIBILITY_KEY;
  failWith: Error | undefined;

  readonly calls: string[] = [];

  readonly windowMaximizedListeners = new Set<(maximized: boolean) => void>();

  readonly windowFullscreenListeners = new Set<(fullscreen: boolean) => void>();

  readonly windowFocusedListeners = new Set<(focused: boolean) => void>();

  windowFullscreen = false;

  windowFocused = true;

  windowMaximizable = false;

  windowResizable = true;

  nextOpenPick: PickedPath | null = null;

  nextSavePick: PickedPath | null = null;

  nextSvgSavePick: PickedPath | null = null;
  lastSvgSaveOptions: SaveDocumentOptions | null = null;

  nextPngSavePick: PickedPath | null = null;

  nextLayeredSavePick: PickedPath | null = null;

  nextDiagnosticsPick: PickedPath | null = null;

  nextClipboardImage: ClipboardImage | null = null;
  nextClipboardText: string | null = null;

  nextSystemNotificationPermission = true;
  lastSystemNotification: SystemNotification | null = null;

  nextAppUpdateCheck: AppUpdateCheck | null = null;
  appUpdateInstalled = false;

  exportedDiagnostics: string | null = null;

  nextProjectPick: { readonly path: string } | null = null;

  projectFiles: Record<string, ProjectFile> = {};

  projectFingerprints: Record<string, DocumentFingerprint> = {};

  projectFileCounter = 0;

  readonly libraryReservations = new Set<string>();

  readonly workspaceFiles = new Map<string, Uint8Array>();

  nextSaveFailure: MockSaveFailure | null = null;

  readonly metadata: AppMetadata;
  readonly health: AppHealth;
  files: Record<string, string>;
  binaryFiles: Record<string, Uint8Array> = {};
  readonly scopes: MockScopes;
  readonly provider: {
    readonly response: ProviderHttpResponse;
    readonly policy: ProviderDestinationPolicy;
    readonly fetch?: MockProviderConfig["fetch"];
  };

  readonly userSelectedFiles: Set<string> = new Set();
  readonly providerCredentials = new Map<string, string>();
  readonly providerCredentialRevisions = new Map<string, number>();
  windowState: WindowState = { width: 960, height: 680, maximized: false };
  database: MockDatabaseEngine | null = null;
  readonly recoveryStore = new Map<string, RecoveryRecord>();
  readonly recoveryDiagnostics: readonly string[];
  readonly projectRecoveryStore = new Map<string, { project: ProjectFile; meta: ProjectRecoveryMeta }>();
  readonly fileDropListeners = new Set<FileDropListener>();
  readonly externalOpenListeners = new Set<ExternalOpenListener>();
  readonly pendingExternalOpenEvents: ExternalOpenEvent[];
  readonly cancelledRenderJobs = new Set<string>();
  readonly mockSymlinks = new Set<string>();
  readonly openedExternalUrls: string[] = [];
  nextOAuthCallbackUrl: string | null = null;
  mcpServerStatus: McpServerStatus = { state: "stopped" };

  mcpServerInstructions: string | null = null;
  readonly mcpServerListeners = new Set<McpServerHostListener>();
  readonly mcpServerReplies = new Map<string, McpServerHostReply>();

  constructor(options: MockNativeBridgeOptions = {})
  {
    this.metadata = options.metadata ?? DEFAULT_METADATA;
    this.health = options.health ?? DEFAULT_HEALTH;
    this.files = { ...(options.files ?? {}) };
    this.scopes = options.scopes ?? {};

    this.provider = {
      response: options.provider?.response ?? { status: 200, headers: {}, body: "{}" },
      policy: options.provider?.policy ?? {
        allowedOrigins: ["https://api.openai.com"],
        allowLocalInference: true,
      },
      fetch: options.provider?.fetch,
    };

    this.nextOpenPick = options.nextOpenPick ?? null;
    this.nextSavePick = options.nextSavePick ?? null;
    this.nextSvgSavePick = options.nextSvgSavePick ?? null;
    this.nextPngSavePick = options.nextPngSavePick ?? null;
    this.nextLayeredSavePick = options.nextLayeredSavePick ?? null;
    this.nextDiagnosticsPick = options.nextDiagnosticsPick ?? null;
    this.recoveryDiagnostics = options.recoveryDiagnostics ?? [];
    this.pendingExternalOpenEvents = [...(options.initialExternalOpenEvents ?? [])];

    for (const [documentId, record] of Object.entries(options.initialRecovery ?? {})) {
      this.recoveryStore.set(documentId, record);
    }
  }

  effectiveScopes(): PathScope[]
  {
    const scopes: PathScope[] = [];

    for (const root of this.userSelectedFiles) {
      scopes.push({ kind: "userSelectedFile", root });
    }

    for (const root of this.scopes.projectRoots ?? []) {
      scopes.push({ kind: "projectRoot", root });
    }

    if (this.scopes.appDataDir !== undefined) {
      scopes.push({ kind: "appData", root: this.scopes.appDataDir });
    }

    if (this.scopes.appCacheDir !== undefined) {
      scopes.push({ kind: "appCache", root: this.scopes.appCacheDir });
    }

    return scopes;
  }

  async ensureMockDatabase(): Promise<MockDatabaseEngine>
  {
    if (this.database === null) {
      await this.load();
    }

    const database = this.database;

    if (database === null) {
      throw SecurityError.nativeUnavailable("mock SQLite engine failed to open; run load() first");
    }

    return database;
  }

  isRenderCancelled(jobId: string | undefined): boolean
  {
    return jobId !== undefined && this.cancelledRenderJobs.has(jobId);
  }
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- see the class declaration above.
export interface MockNativeBridge extends NativeBridge, MockNativeBridgeTestHooks
{}

Object.assign(
  MockNativeBridge.prototype,
  appLifecycleMockMethods,
  appUpdateMockMethods,
  clipboardMockMethods,
  documentFilesMockMethods,
  mcpServerHostMockMethods,
  projectFileMockMethods,
  projectRecoveryMockMethods,
  svgGateMockMethods,
  systemNotificationMockMethods,
  recoveryMockMethods,
  appDataMockMethods,
  databaseMockMethods,
  secureStorageMockMethods,
  providerHttpMockMethods,
  pictureDownloadMockMethods,
  oauthLoopbackMockMethods,
  windowControlsMockMethods,
  rendererMockMethods,
  vectorizationMockMethods,
  workspaceFileMockMethods,
);

type MockBridgeMixinMethods =
  & typeof appLifecycleMockMethods
  & typeof appUpdateMockMethods
  & typeof clipboardMockMethods
  & typeof documentFilesMockMethods
  & typeof mcpServerHostMockMethods
  & typeof projectFileMockMethods
  & typeof projectRecoveryMockMethods
  & typeof svgGateMockMethods
  & typeof systemNotificationMockMethods
  & typeof recoveryMockMethods
  & typeof appDataMockMethods
  & typeof databaseMockMethods
  & typeof secureStorageMockMethods
  & typeof providerHttpMockMethods
  & typeof pictureDownloadMockMethods
  & typeof oauthLoopbackMockMethods
  & typeof windowControlsMockMethods
  & typeof rendererMockMethods
  & typeof vectorizationMockMethods
  & typeof workspaceFileMockMethods;

type NativeBridgeMethodName = {
  [K in keyof NativeBridge]-?: NativeBridge[K] extends (...args: never[]) => unknown ? K : never;
}[keyof NativeBridge];

type MissingMockBridgeMethods = Exclude<NativeBridgeMethodName, keyof MockBridgeMixinMethods>;
type AssertMockBridgeComplete = MissingMockBridgeMethods extends never ? true
  : MissingMockBridgeMethods;
const mockBridgeCompleteness: AssertMockBridgeComplete = true;
void mockBridgeCompleteness;
