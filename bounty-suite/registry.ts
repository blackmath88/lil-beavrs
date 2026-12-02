import { Schema as S } from "effect";
import { adapters } from "./adapters.ts";
import { capabilityList } from "./runtime.ts";
import { toolAdapters } from "./tool-recordings.ts";
import { admission } from "./engagement.ts";
import type { Case } from "./kernel.ts";
type Operation = "import" | "propose" | "review" | "export" | "reason" | "inspect" | "erase";
function descriptor(
  id: string,
  operation: Operation,
  input: string,
  output: string,
  data: string,
  sideEffects: string,
  version = "1.0.0",
) {
  return {
    id,
    version,
    operation,
    input,
    output,
    data,
    mode: "offline-synthetic" as const,
    authority: operation,
    sideEffects,
    retention: "case-local until operator erasure",
    provider: operation === "reason" ? "mock" : "none",
  };
}
export const registry = [
  ...adapters.map((a) =>
    descriptor(
      a.id,
      "import",
      a.inputSchema,
      a.outputSchema,
      a.dataSource,
      "Append validated observations",
      a.version,
    ),
  ),
  ...toolAdapters.map((t) =>
    descriptor(
      t.id,
      t.format === "proposal" ? "propose" : "import",
      t.input,
      t.output,
      "Local recording and capture receipt",
      "Append validated case event",
    ),
  ),
  ...capabilityList.map((c) =>
    descriptor(
      c.id,
      "reason",
      c.input,
      c.output,
      "Bounded eligible evidence",
      "Queue a proposal for operator review",
    ),
  ),
  descriptor(
    "recorded-inventory",
    "import",
    "fictional-inventory/v1",
    "import",
    "Local fixture",
    "Append observations",
  ),
  descriptor(
    "operator-review",
    "review",
    "Decision and revision",
    "review",
    "Proposal and cited evidence",
    "Record final verdict",
  ),
  descriptor(
    "save-draft",
    "export",
    "Case revision",
    "JSON draft",
    "Reviewed projection",
    "Write managed report",
  ),
  descriptor("inspect-case", "inspect", "Local case", "Snapshot", "Retained records", "Read only"),
  descriptor(
    "erase-case",
    "erase",
    "Local case",
    "Empty directory",
    "Managed files",
    "Delete retained case",
  ),
];
export const PreviewRequest = S.Struct({ capability: S.String, subject: S.optionalKey(S.String) });
// Internal read-only interface for a future MCP host. No transport or dispatch function.
export function previewCapability(state: Case, request: typeof PreviewRequest.Type, at: number) {
  const { capability, subject } = S.decodeUnknownSync(PreviewRequest)(request, {
    onExcessProperty: "error",
  });
  const item = registry.find((c) => c.id === capability);
  if (!item) return { allowed: false, reason: "Unknown capability" };
  const needsSubject =
    item.operation === "reason" || item.operation === "propose" || item.operation === "review";
  const result = admission(state.opened, item.operation, at, needsSubject ? subject : undefined);
  if (result.allowed && needsSubject && !subject)
    return { allowed: false, reason: "Select a subject for admission preview" };
  if (result.allowed && item.operation === "reason") {
    if (!state.opened.authority?.policy.providers.includes("mock"))
      return { allowed: false, reason: "Mock provider denied" };
    return admission(state.opened, "propose", at, subject);
  }
  return result;
}
export function requireCapability(state: Case, id: string, at: number, subject?: string) {
  const result = previewCapability(state, { capability: id, ...(subject && { subject }) }, at);
  if (!result.allowed) throw new Error(result.reason);
}
