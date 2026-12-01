import { Schema as S } from "effect";

export const Tool = S.Literals([
  "pentest-ai",
  "senshi",
  "agentic-bug-hunter",
  "cyberclaw",
  "red-cli",
  "secbot",
  "cyberstrike",
  "specter-vulnclaw",
  "garak",
  "sandstrike",
  "promptfoo",
  "argus",
  "openshell",
]);
export type Tool = typeof Tool.Type;
export const ShortText = S.String.check(
  S.isMinLength(1),
  S.isMaxLength(128),
  S.isPattern(/^[^\u0000-\u001f\u007f]+$/u),
);
export const Count = S.Int.check(S.isBetween({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }));
export const ToolStamp = S.Struct({
  tool: Tool,
  version: ShortText,
  run: ShortText,
  record: S.String.check(S.isMinLength(1), S.isMaxLength(1024)),
  observedAt: Count,
});
export const Result = S.Literals(["pass", "fail", "error", "ungraded", "mixed"]);
export const ToolResult = S.Struct({
  stamp: ToolStamp,
  check: ShortText,
  outcome: Result,
  passed: S.optionalKey(Count),
  evaluated: S.optionalKey(Count),
});
