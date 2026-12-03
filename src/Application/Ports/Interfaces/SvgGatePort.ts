import type { CompatGateResult } from "@/Application/Ports/Types/CompatGateResult";

export interface SvgGatePort
{
  compatGate(svg: string): Promise<CompatGateResult>;
}
