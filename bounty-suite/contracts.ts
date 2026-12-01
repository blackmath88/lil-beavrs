import { Schema as S } from "effect";

const Name = S.String.check(S.isPattern(/^[a-z][a-z0-9-]{0,63}$/));
const ProposalId = S.String.check(S.isPattern(/^[a-z][a-z0-9-]{0,65}$/));
const Role = S.Literals(["archive", "catalog", "vendor"]);
export const Reading = S.Struct({
  evidence: Name,
  asset: Name,
  role: Role,
  note: S.String,
  dependency: S.NullOr(Name),
});
export type Reading = typeof Reading.Type;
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
export const Proposal = S.Union([
  S.Struct({ ...common, kind: S.Literal("classify"), role: Role }),
  S.Struct({ ...common, kind: S.Literal("relationship"), dependency: Name }),
  S.Struct({ ...common, kind: S.Literal("question"), topic: S.Literal("confirm-role") }),
]);
export type Proposal = typeof Proposal.Type;
export const Event = S.Union([
  S.Struct({ type: S.Literal("open"), institution: Name, scope: Scope }),
  S.Struct({ type: S.Literal("import"), inventory: Inventory }),
  S.Struct({ type: S.Literal("propose"), proposal: Proposal }),
  S.Struct({
    type: S.Literal("review"),
    proposalId: ProposalId,
    operator: Name,
    verdict: S.Literals(["accept", "reject"]),
    reason: S.NonEmptyString,
  }),
]);
export type Event = typeof Event.Type;
export const Entry = S.Struct({ seq: S.Int, at: S.Int, event: Event });
export type Entry = typeof Entry.Type;
export const strict = { onExcessProperty: "error" as const };
