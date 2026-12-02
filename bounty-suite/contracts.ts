import { Schema as S } from "effect";

import { ToolResult, ToolStamp } from "./tool-contracts.ts";

import { Binding, DecisionContext, Subject } from "./engagement.ts";
export const Name = Subject;
const ProposalId = S.String.check(S.isPattern(/^[a-z][a-z0-9-]{0,65}$/));
export const Role = S.Literals([
  "archive",
  "catalog",
  "vendor",
  "department",
  "application",
  "api",
  "service",
  "identity",
  "mcp",
  "ai",
  "unclassified",
]);
export const Category = S.Literals([
  "department",
  "application",
  "service",
  "identity",
  "interface",
  "third-party",
]);
export const Relation = S.Literals(["owned-by", "depends-on", "authenticates-with", "connects-to"]);
export const Exposure = S.Literals([
  "public-intended",
  "internal-intended",
  "reported-public",
  "unknown",
]);
export const Hostname = S.String.check(S.isPattern(/^[a-z][a-z0-9-]{0,62}\.reed\.example$/));
export const AdapterId = S.Literals(["generic-json", "manual", "oam-fqdn", "nmap-xml"]);
export const Timestamp = S.Int.check(S.isBetween({ minimum: 0, maximum: 8_640_000_000_000_000 }));
export const Reading = S.Struct({
  evidence: Name,
  asset: Name,
  role: Role,
  note: S.String,
  dependency: S.NullOr(Name),
  category: S.optionalKey(Category),
  relation: S.optionalKey(Relation),
  observedAt: S.optionalKey(Timestamp),
  exposure: S.optionalKey(Exposure),
  hostname: S.optionalKey(Hostname),
  adapter: S.optionalKey(AdapterId),
  toolResult: S.optionalKey(ToolResult),
});
export type Reading = typeof Reading.Type;
// Transport inventory describes a service endpoint; an FQDN object carries no role assertion.
export const assertsRole = (row: Reading) =>
  row.adapter !== "nmap-xml" && row.role !== "unclassified";
export const Inventory = S.Struct({
  format: S.Literal("fictional-inventory/v1"),
  source: Name,
  rows: S.Array(Reading),
});
const Scope = S.Struct({ included: S.Array(Name), excluded: S.Array(Name), expires: S.Int });
const common = {
  id: ProposalId,
  asset: Name,
  evidence: Name,
  uncertainty: S.Number.check(S.isBetween({ minimum: 0, maximum: 1 })),
};
export const evidenceLimit = 8;
export const Proposal = S.Union([
  S.Struct({ ...common, kind: S.Literal("classify"), role: Role }),
  S.Struct({ ...common, kind: S.Literal("relationship"), dependency: Name }),
  S.Struct({
    ...common,
    kind: S.Literal("question"),
    topic: S.Literals(["confirm-role", "confirm-exposure"]),
  }),
  S.Struct({
    ...common,
    kind: S.Literal("summary"),
    focus: S.Literals(["asset", "case"]),
    citations: S.Array(Name).check(S.isMinLength(1), S.isMaxLength(evidenceLimit)),
  }),
  S.Struct({ ...common, kind: S.Literal("contradiction"), otherEvidence: Name }),
]);
export type Proposal = typeof Proposal.Type;
export const Event = S.Union([
  S.Struct({
    type: S.Literal("open"),
    institution: Name,
    scope: Scope,
    authority: S.optionalKey(Binding),
  }),
  S.Struct({ type: S.Literal("import"), inventory: Inventory }),
  S.Struct({
    type: S.Literal("propose"),
    proposal: Proposal,
    context: S.optionalKey(DecisionContext),
    submittedBy: S.optionalKey(ToolStamp),
  }),
  S.Struct({
    type: S.Literal("review"),
    proposalId: ProposalId,
    context: S.optionalKey(DecisionContext),
    operator: Name,
    verdict: S.Literals(["accept", "reject"]),
    reason: S.NonEmptyString,
  }),
]);
export type Event = typeof Event.Type;
export const Entry = S.Struct({ seq: S.Int, at: S.Int, event: Event });
export type Entry = typeof Entry.Type;
export const strict = { onExcessProperty: "error" as const };
