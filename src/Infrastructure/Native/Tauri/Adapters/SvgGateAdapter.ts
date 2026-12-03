import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { SvgGatePort } from "@/Application/Ports/Interfaces/SvgGatePort";
import type { CompatGateResult } from "@/Application/Ports/Types/CompatGateResult";

export class SvgGateAdapter
{
  static create(): SvgGatePort
  {
    return {
      async compatGate(svg: string): Promise<CompatGateResult>
      {
        try {
          return await invoke<CompatGateResult>("svg.compat_gate", { request: { svg } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    };
  }
}
