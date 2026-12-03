import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { NativeRuntimeDetector } from "@/Composition/NativeRuntimeDetector";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { TauriNativeBridgeFactory } from "@/Infrastructure/Native/Tauri/Runtime/TauriNativeBridgeFactory";

export class NativeBridgeFactory
{
  static create(): NativeBridge
  {
    if (NativeRuntimeDetector.isTauriWebview()) {
      return TauriNativeBridgeFactory.create();
    }

    return new MockNativeBridge();
  }
}
