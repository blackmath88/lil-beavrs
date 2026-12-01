import { routeMock } from "./routing.ts";
import { decisionContext } from "./engagement.ts";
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
  if (provider !== baseline && provider !== fixtureClassifier)
    return Effect.fail(new Error("Unregistered local provider"));
  return reasonWithLocalMock(state, evidence, at, provider);
}
export function reasonWithLocalMock(state: Case, evidence: string, at: number, provider: Reasoner) {
  return Effect.gen(function* () {
    const row = state.observations.find((r) => r.evidence === evidence);
    if (!row || !admitted(state, row.asset, at))
      return yield* Effect.fail(new Error("Unavailable evidence"));
    const { asset, role } = row;
    const selectedProvider = routeMock(state, at, { mock: provider });
    const raw = yield* selectedProvider({ asset, role, evidence });
    const proposal = yield* Schema.decodeUnknownEffect(Proposal)(raw, strict);
    if (proposal.asset !== asset || proposal.evidence !== evidence)
      return yield* Effect.fail(new Error("Proposal cites evidence outside provider input"));
    if (
      proposal.kind !== "classify" &&
      !(proposal.kind === "question" && proposal.topic === "confirm-role")
    )
      return yield* Effect.fail(new Error("Proposal exceeds the single-record role capability"));
    return { type: "propose", context: decisionContext(state), proposal } satisfies Event;
  });
}
