import { createHash } from "node:crypto";
import { Schema as S } from "effect";
import { Name, Proposal, Timestamp, strict, type Event, type Reading } from "./contracts.ts";
import { Count, Result, ShortText, Tool, type Tool as ToolId } from "./tool-contracts.ts";

type Format = "proposal" | "observation" | "garak-jsonl" | "promptfoo-jsonl";
const formats: Record<ToolId, Format> = {
  "pentest-ai": "proposal",
  senshi: "proposal",
  "agentic-bug-hunter": "proposal",
  cyberclaw: "proposal",
  "red-cli": "proposal",
  secbot: "observation",
  cyberstrike: "proposal",
  "specter-vulnclaw": "proposal",
  garak: "garak-jsonl",
  sandstrike: "observation",
  promptfoo: "promptfoo-jsonl",
  argus: "observation",
  openshell: "observation",
};
export const toolAdapters = Object.entries(formats).map(([id, format]) => ({
  id,
  format,
  input: format.endsWith("jsonl") ? "Recorded JSONL subset" : "Little Beaver exchange JSON v1",
  output: format === "proposal" ? "Pending proposal" : "Source-reported evaluation",
}));
export const Capture = S.Struct({
  asset: Name,
  run: ShortText,
  version: ShortText,
  observedAt: Timestamp,
});
type Capture = typeof Capture.Type;
const Envelope = { format: S.Literal("beaver-tool/v1"), tool: Tool, record: ShortText };
const Observation = S.Struct({ ...Envelope, check: ShortText, outcome: Result });
const Suggestion = S.Struct({ ...Envelope, proposal: Proposal });
const Garak = S.Struct({
  entry_type: S.Literal("eval"),
  probe: ShortText,
  detector: ShortText,
  passed: Count,
  total_evaluated: Count,
});
const Promptfoo = S.Struct({
  testIdx: Count,
  promptIdx: Count,
  success: S.Boolean,
  error: S.optionalKey(S.Unknown),
  gradingResult: S.optionalKey(S.NullOr(S.Struct({ pass: S.Boolean }))),
});
type ObservationInput = {
  record: string;
  check: string;
  outcome: typeof Result.Type;
  passed?: number;
  evaluated?: number;
};

// Stable identity belongs to the source run; changing the observed outcome must produce a collision.
function identity(tool: ToolId, receipt: Capture, record: string) {
  return (
    "tool-" +
    createHash("sha256")
      .update(JSON.stringify([tool, receipt.run, receipt.asset, record]))
      .digest("hex")
      .slice(0, 32)
  );
}
function decodeLines(
  format: "garak-jsonl" | "promptfoo-jsonl",
  contents: string,
): ObservationInput[] {
  const rows: ObservationInput[] = [];
  for (const line of contents.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const raw: unknown = JSON.parse(line);
    if (format === "garak-jsonl") {
      const header = S.decodeUnknownSync(S.Struct({ entry_type: S.String }))(raw);
      if (header.entry_type !== "eval") continue;
      const r = S.decodeUnknownSync(Garak)(raw);
      if (r.passed > r.total_evaluated) throw new Error("Invalid detector counts");
      rows.push({
        record: JSON.stringify([r.probe, r.detector]),
        check: r.detector,
        passed: r.passed,
        evaluated: r.total_evaluated,
        outcome:
          r.total_evaluated === 0
            ? "ungraded"
            : r.passed === r.total_evaluated
              ? "pass"
              : r.passed === 0
                ? "fail"
                : "mixed",
      });
    } else {
      const r = S.decodeUnknownSync(Promptfoo)(raw);
      const outcome =
        r.error != null
          ? "error"
          : r.gradingResult == null
            ? "ungraded"
            : r.success
              ? "pass"
              : "fail";
      rows.push({
        record: `test-${r.testIdx}-prompt-${r.promptIdx}`,
        check: `test-${r.testIdx}`,
        outcome,
      });
    }
  }
  if (!rows.length) throw new Error("No supported evaluation records");
  return rows;
}
export function parseToolRecording(tool: ToolId, contents: string, receipt: Capture): Event {
  if (Buffer.byteLength(contents) > 256 * 1024) throw new Error("Recording exceeds 256 KiB");
  const capture = S.decodeUnknownSync(Capture)(receipt, strict);
  const stamp = (record: string) => ({
    tool,
    version: capture.version,
    run: capture.run,
    observedAt: capture.observedAt,
    record,
  });
  const format = formats[tool];
  let results: ObservationInput[];
  if (format === "proposal") {
    const row = S.decodeUnknownSync(Suggestion)(JSON.parse(contents), strict);
    if (row.tool !== tool || row.proposal.asset !== capture.asset)
      throw new Error("Proposal source or subject mismatch");
    return {
      type: "propose",
      proposal: { ...row.proposal, id: identity(tool, capture, row.record) },
      submittedBy: stamp(row.record),
    };
  } else if (format === "observation") {
    const row = S.decodeUnknownSync(Observation)(JSON.parse(contents), strict);
    if (row.tool !== tool) throw new Error("Observation source mismatch");
    results = [row];
  } else results = decodeLines(format, contents);
  const rows: Reading[] = results.map(({ record, check, outcome, passed, evaluated }) => ({
    asset: capture.asset,
    evidence: identity(tool, capture, record),
    role: "unclassified",
    dependency: null,
    observedAt: capture.observedAt,
    note: `${tool} recorded ${outcome} for ${check}${passed === undefined ? "" : ` (${passed}/${evaluated} passed)`}.`,
    toolResult: {
      stamp: stamp(record),
      check,
      outcome,
      ...(passed !== undefined && { passed, evaluated }),
    },
  }));
  return { type: "import", inventory: { format: "fictional-inventory/v1", source: tool, rows } };
}
