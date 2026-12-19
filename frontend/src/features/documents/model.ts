import type { DocumentKind } from "@antenatogram/shared";

export const KIND_LABEL: Record<DocumentKind, string> = {
  scan: "Scan",
  report: "Report",
  prescription: "Prescription",
  other: "Other",
};

export const KIND_PLURAL: Record<DocumentKind, string> = {
  scan: "Scans",
  report: "Reports",
  prescription: "Prescriptions",
  other: "Other",
};

/** "Blood test - March.pdf" → "Blood test - March" */
export const titleFromFileName = (name: string) =>
  name
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[_]+/g, " ")
    .trim();
