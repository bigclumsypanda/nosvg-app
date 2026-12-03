import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

import { AppDataAdapter } from "../Adapters/AppDataAdapter";
import { AppLifecycleAdapter } from "../Adapters/AppLifecycleAdapter";
import { AppUpdateAdapter } from "../Adapters/AppUpdateAdapter";
import { ChatAttachmentFilesAdapter } from "../Adapters/ChatAttachmentFilesAdapter";
import { ClipboardAdapter } from "../Adapters/ClipboardAdapter";
import { DatabaseAdapter } from "../Adapters/DatabaseAdapter";
import { DocumentFilesAdapter } from "../Adapters/DocumentFilesAdapter";
import { McpServerHostAdapter } from "../Adapters/McpServerHostAdapter";
import { OAuthLoopbackAdapter } from "../Adapters/OAuthLoopbackAdapter";
import { PictureDownloadAdapter } from "../Adapters/PictureDownloadAdapter";
import { ProjectFileAdapter } from "../Adapters/ProjectFileAdapter";
import { ProjectRecoveryAdapter } from "../Adapters/ProjectRecoveryAdapter";
import { ProviderHttpAdapter } from "../Adapters/ProviderHttpAdapter";
import { RecoveryAdapter } from "../Adapters/RecoveryAdapter";
import { RenderingAdapter } from "../Adapters/RenderingAdapter";
import { SecureStorageAdapter } from "../Adapters/SecureStorageAdapter";
import { SvgGateAdapter } from "../Adapters/SvgGateAdapter";
import { SystemNotificationAdapter } from "../Adapters/SystemNotificationAdapter";
import { VectorizationAdapter } from "../Adapters/VectorizationAdapter";
import { WindowControlsAdapter } from "../Adapters/WindowControlsAdapter";
import { WorkspaceFilesAdapter } from "../Adapters/WorkspaceFilesAdapter";

export class TauriNativeBridgeFactory
{
  static create(): NativeBridge
  {
    return {
      ...AppLifecycleAdapter.create(),
      ...AppUpdateAdapter.create(),
      ...ClipboardAdapter.create(),
      ...ChatAttachmentFilesAdapter.create(),
      ...DocumentFilesAdapter.create(),
      ...McpServerHostAdapter.create(),
      ...OAuthLoopbackAdapter.create(),
      ...ProjectFileAdapter.create(),
      ...ProjectRecoveryAdapter.create(),
      ...SvgGateAdapter.create(),
      ...SystemNotificationAdapter.create(),
      ...RecoveryAdapter.create(),
      ...AppDataAdapter.create(),
      ...DatabaseAdapter.create(),
      ...SecureStorageAdapter.create(),
      ...ProviderHttpAdapter.create(),
      ...PictureDownloadAdapter.create(),
      ...WindowControlsAdapter.create(),
      ...RenderingAdapter.create(),
      ...VectorizationAdapter.create(),
      ...WorkspaceFilesAdapter.create(),
    };
  }
}
