import { requireAdmission, decisionContext } from "./engagement.ts";
import { Effect, Schema } from "effect";
import { Inventory, Proposal, strict, type Event } from "./contracts.ts";
import { admitted, type Case } from "./kernel.ts";

export const importInventory = (raw: unknown) =>
  Schema.decodeUnknownEffect(Inventory)(raw, strict).pipe(
    Effect.map((inventory) => ({ type: "import", inventory }) satisfies Event),
  );

type Input = {
  asset: string;
  evidence: string;
  role: (typeof Inventory.Type.rows)[number]["role"];
};
export type Reasoner = (input: Readonly<Input>) => Effect.Effect<Proposal>;
export const baseline: Reasoner = (input) =>
  Effect.succeed({
    kind: "question",
    id: `q-${input.evidence}`,
    asset: input.asset,
    evidence: input.evidence,
    topic: "confirm-role",
    uncertainty: 1,
  });
export const fixtureClassifier: Reasoner = (input) =>
  Effect.succeed({
    kind: "classify",
    id: `c-${input.evidence}`,
    ...input,
    uncertainty: 0.5,
  });

export function reason(state: Case, evidence: string, at: number, provider: Reasoner = baseline) {
  return Effect.gen(function* () {
    const row = state.observations.find((r) => r.evidence === evidence);
    if (!row || !admitted(state, row.asset, at))
      return yield* Effect.fail(new Error("Unavailable evidence"));
    const { asset, role } = row;
    requireAdmission(state.opened,"reason",at);
    requireAdmission(state.opened,"propose",at);
    if(!state.opened.authority?.policy.providers.includes("mock"))throw new Error("Mock provider denied");
    const raw = yield* provider({ asset, role, evidence });
    const proposal = yield* Schema.decodeUnknownEffect(Proposal)(raw, strict);
    if (proposal.asset !== asset || proposal.evidence !== evidence)
      return yield* Effect.fail(new Error("Proposal cites evidence outside provider input"));
    if (
      proposal.kind !== "classify" &&
      !(proposal.kind === "question" && proposal.topic === "confirm-role")
    )
      return yield* Effect.fail(new Error("Proposal exceeds the single-record role capability"));
    return { type: "propose", context:decisionContext(state), proposal } satisfies Event;
  });
}
