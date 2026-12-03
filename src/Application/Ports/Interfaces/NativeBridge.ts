import type { AppDataPort } from "@/Application/Ports/Interfaces/AppDataPort";
import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { AppUpdatePort } from "@/Application/Ports/Interfaces/AppUpdatePort";
import type { ChatAttachmentFileData } from "@/Application/Ports/Interfaces/ChatAttachmentFileData";
import type { ClipboardPort } from "@/Application/Ports/Interfaces/ClipboardPort";
import type { DatabasePort } from "@/Application/Ports/Interfaces/DatabasePort";
import type { DocumentFilesPort } from "@/Application/Ports/Interfaces/DocumentFilesPort";
import type { McpServerHostPort } from "@/Application/Ports/Interfaces/McpServerHostPort";
import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";
import type { PictureDownloadPort } from "@/Application/Ports/Interfaces/PictureDownloadPort";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import type { ProjectRecoveryPort } from "@/Application/Ports/Interfaces/ProjectRecoveryPort";
import type { ProviderCredentialStorePort } from "@/Application/Ports/Interfaces/ProviderCredentialStorePort";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { RecoveryPort } from "@/Application/Ports/Interfaces/RecoveryPort";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { SvgGatePort } from "@/Application/Ports/Interfaces/SvgGatePort";
import type { SystemNotificationPort } from "@/Application/Ports/Interfaces/SystemNotificationPort";
import type { VectorizationEnginePort } from "@/Application/Ports/Interfaces/VectorizationEnginePort";
import type { WindowControlsPort } from "@/Application/Ports/Interfaces/WindowControlsPort";
import type { WorkspaceFilePort } from "@/Application/Ports/Interfaces/WorkspaceFilePort";
import type { ExternalOpenListener } from "@/Application/Ports/Types/ExternalOpenListener";
import type { FileDropListener } from "@/Application/Ports/Types/FileDropListener";

export interface NativeBridge
  extends
    AppDataPort,
    AppUpdatePort,
    ClipboardPort,
    DatabasePort,
    DocumentFilesPort,
    McpServerHostPort,
    OAuthLoopbackPort,
    ProjectFilePort,
    ProjectRecoveryPort,
    RecoveryPort,
    SvgGatePort,
    SystemNotificationPort,
    ProviderHttpPort,
    PictureDownloadPort,
    RendererAccessPort,
    ProviderCredentialStorePort,
    VectorizationEnginePort,
    WindowControlsPort,
    WorkspaceFilePort
{
  getAppMetadata(): Promise<AppMetadata>;
  getAppHealth(): Promise<AppHealth>;
  exportDiagnostics(content: string, suggestedName?: string): Promise<PickedPath | null>;
  pickChatAttachments?(): Promise<readonly ChatAttachmentFileData[] | null>;
  readDroppedChatAttachment?(path: string): Promise<ChatAttachmentFileData>;
  listenForFileDrops?(listener: FileDropListener): Promise<() => void>;
  listenForExternalOpens?(listener: ExternalOpenListener): Promise<() => void>;
  listenForCloseRequested?(handler: () => Promise<void>): Promise<() => void>;
}
