import type { SvgImportResult } from "../Types/SvgImportResult";
import type { SvgImportRequest } from "./SvgImportRequest";

export interface SvgImportService
{
  importSvg(request: SvgImportRequest): Promise<SvgImportResult>;
}
