import type { CompatGateResult } from "@/Application/Ports/Types/CompatGateResult";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const svgGateMockMethods = {
  compatGate(this: MockNativeBridge, svg: string): Promise<CompatGateResult>
  {
    this.calls.push("compatGate");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    if (/<svg[\s>]/.test(svg)) {
      return Promise.resolve({ status: "ok" });
    }

    return Promise.resolve({
      status: "degraded",
      warnings: ["the canonical renderer could not parse the artwork (no <svg> root)"],
    });
  },
};
