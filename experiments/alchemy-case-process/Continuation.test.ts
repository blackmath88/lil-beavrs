import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { describe, expect, it } from "vitest";
import { evidence, makeCaseAuthority } from "./Case.ts";
import { CaseContinuation, CaseId, CaseInbox, HandEvidenceToInvestigationLive, NoteEvidence } from "./Continuation.ts";
import { hostedInvestigation, LocalRuntime } from "./Live.ts";
import { analyst } from "./Scripts.ts";

describe("continuation probe: a Domain policy hands new evidence to the session", () => {
  it("delivers each noted evidence id to the case's session once, and the reducer stays the authority", async () => {
    const out = await Effect.runPromise(
      Effect.gen(function* () {
        const authority = yield* makeCaseAuthority();
        const model = CaseContinuation.layer(HandEvidenceToInvestigationLive).pipe(Layer.provide(Domain.InMemory));
        const live = model.pipe(Layer.provideMerge(hostedInvestigation(analyst, authority)));
        return yield* Effect.gen(function* () {
          const inbox = yield* CaseInbox;
          const caseId = CaseId.make("reed-case");
          const proposals = () => Effect.map(authority.entries, (es) => (es as any[]).filter((e) => e.event.type === "propose").length);
          const until = (n: number) =>
            Effect.gen(function* () {
              for (let i = 0; i < 200 && (yield* proposals()) < n; i++) yield* Effect.sleep("5 millis");
              return yield* proposals();
            });
          yield* authority.importEvidence("gateway-register", [evidence.gateway]);
          yield* inbox.send(new NoteEvidence({ caseId, evidence: "syn-gateway-1" }));
          const afterFirst = yield* until(1);
          yield* inbox.send(new NoteEvidence({ caseId, evidence: "syn-gateway-1" })); // noted twice
          yield* authority.importEvidence("ops-notes", [evidence.opsNote]);
          yield* inbox.send(new NoteEvidence({ caseId, evidence: "syn-ops-note-2" }));
          const afterSecond = yield* until(2);
          yield* Effect.sleep("50 millis");
          return { afterFirst, afterSecond, final: yield* proposals(), report: yield* authority.report, state: yield* authority.state };
        }).pipe(Effect.provide(Layer.merge(live, LocalRuntime)));
      }),
    );
    expect(out.afterFirst).toBe(1);
    expect(out.afterSecond).toBe(2);
    expect(out.final).toBe(2);
    expect(out.state.proposals.map((p: { kind: string }) => p.kind)).toEqual(["question", "contradiction"]);
    expect(out.report.reviewedClaims).toEqual([]);
  });
});
