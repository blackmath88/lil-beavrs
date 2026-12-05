/**
 * Continuation probe: a native Alchemy Domain policy hands each newly noted
 * evidence id to the Investigation session for that case (`yield*
 * Investigation`, then `get(caseId).send(..., { requestId })`). This is the
 * pattern the alchemy-domain and alchemy-ai skills prescribe for "whenever X
 * happens, hand it to a process".
 *
 * Deliberately thin: the aggregate keeps only which evidence ids it has
 * handed over (idempotence). The case journal, scope, proposals and reviews
 * stay in the parent project's reducer; nothing here decides about them.
 * Kept in one file because it is a probe, not a layout proposal.
 */
import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Investigation } from "./Investigation.process.ts";

export const CaseId = Schema.String.pipe(Schema.brand("CaseId"));

export class EvidenceNoted extends Domain.Event("EvidenceNoted", { evidence: Schema.String }) {}

/** The outside world (the operator's import) says an evidence id now exists in the case journal. */
export class NoteEvidence extends Domain.Command("NoteEvidence", {
  input: { caseId: CaseId, evidence: Schema.String },
  events: [EvidenceNoted],
}) {}

export class CaseInbox extends Domain.Aggregate("CaseInbox", {
  id: CaseId,
  state: Schema.Struct({ noted: Schema.Array(Schema.String) }),
  initial: { noted: [] },
  commands: [NoteEvidence],
  keyOf: (cmd) => cmd.caseId,
  decide: {
    // Noting an id twice changes nothing, so the session is not told twice.
    NoteEvidence: (s, cmd) =>
      s.noted.includes(cmd.evidence) ? [] : [new EvidenceNoted({ evidence: cmd.evidence })],
  },
  evolve: {
    EvidenceNoted: (s, e) => ({ noted: [...s.noted, e.evidence] }),
  },
}) {}

export class HandEvidenceToInvestigation extends Domain.Policy("HandEvidenceToInvestigation", {
  from: CaseInbox,
  on: [EvidenceNoted],
}) {}

export const HandEvidenceToInvestigationLive = HandEvidenceToInvestigation.toLayer(
  Effect.gen(function* () {
    const investigation = yield* Investigation;
    return Effect.fn(function* ({ source, event }) {
      // The session's key is the case id; the evidence id makes the message exactly-once.
      yield* investigation
        .get(source.id)
        .send(`Evidence ${event.evidence} was recorded.`, { requestId: event.evidence })
        .pipe(Effect.orDie);
    });
  }),
);

export class CaseContinuation extends Domain.Model("CaseContinuation", {
  aggregates: [CaseInbox],
  policies: [HandEvidenceToInvestigation],
}) {}
