import * as AI from "@alchemy.run/ai";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CaseAuthority, capabilityIds } from "./Case.ts";

/** The case authority refused the proposal. The reason is the parent reducer's or gate's. */
export class ProposalRejected extends Schema.TaggedError<ProposalRejected>()(
  "ProposalRejected",
  { reason: Schema.String },
) {}

/**
 * Submit one typed proposal to the existing case reducer. The `proposal` body
 * is decoded strictly by the parent project's `Proposal` schema, not by this
 * tool: the transport schema here is deliberately loose so the contract is not
 * forked. An accepted submission is journaled as a *pending* proposal; only an
 * operator review can make it a reviewed claim, and no tool offers review.
 * `basis` stays in the session transcript and is never journaled.
 */
export class SubmitProposal extends AI.Tool<SubmitProposal>()("submit_proposal", {
  description:
    "Submit one structured proposal about a single evidence record to the case reducer. It is checked against the case's proposal contract, scope and evidence, and is stored only as pending for operator review. Say in `basis` which evidence ids you observed and what you only suppose.",
  parameters: Schema.Struct({
    capability: Schema.Literals(capabilityIds),
    evidence: Schema.String,
    proposal: Schema.Record(Schema.String, Schema.Unknown),
    basis: Schema.Struct({
      observed: Schema.Array(Schema.String),
      hypothesis: Schema.String,
    }),
  }),
  success: Schema.Struct({
    status: Schema.Literal("pending"),
    proposalId: Schema.String,
    statement: Schema.String,
  }),
  failure: ProposalRejected,
}) {}

export const SubmitProposalLive = SubmitProposal.make(
  Effect.gen(function* () {
    const authority = yield* CaseAuthority;
    return Effect.fn(function* ({ capability, evidence, proposal, basis }) {
      // A basis may only cite what the read tool could have shown for this record.
      const view = yield* authority.view(evidence);
      const shown = new Set(
        view.status === "found" ? [view.evidence, ...view.related.map((r) => r.evidence)] : [],
      );
      const unshown = basis.observed.filter((id) => !shown.has(id));
      if (unshown.length > 0)
        return yield* new ProposalRejected({
          reason: `Basis cites evidence outside the projection: ${unshown.join(", ")}`,
        });
      const outcome = yield* authority.propose({ capability, evidence, proposal });
      if (outcome.status === "rejected") return yield* new ProposalRejected({ reason: outcome.reason });
      return outcome;
    });
  }),
);
