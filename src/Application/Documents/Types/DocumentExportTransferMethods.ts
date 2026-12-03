import type { DocumentWorkflowService } from "../Interfaces/DocumentWorkflowService";

export type DocumentExportTransferMethods = Pick<
  DocumentWorkflowService,
  "closeDocument" | "saveDocument" | "saveAsDocument" | "exportSvgDocument" | "exportPngDocument" | "exportSelection" | "revealDocument"
>;
