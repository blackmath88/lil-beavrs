import { routeMock } from "./routing.ts";
import { decisionContext } from "./engagement.ts";
import { Effect, Schema } from "effect";
import {
  assertsRole,
  Proposal,
  evidenceLimit,
  strict,
  type Event,
  type Reading,
} from "./contracts.ts";
import { admitted, validateProposal, type Case } from "./kernel.ts";

export const capabilityList = [
  {
    id: "technology-interpreter",
    name: "Technology interpreter",
    input: "One recorded role",
    output: "classify",
  },
  {
    id: "evidence-summariser",
    name: "Evidence summariser",
    input: "Up to eight records for the selected asset",
    output: "summary",
  },
  {
    id: "question-generator",
    name: "Question generator",
    input: "Selected role and exposure",
    output: "question",
  },
  {
    id: "relationship-reviewer",
    name: "Relationship reviewer",
    input: "One recorded, in-scope dependency",
    output: "relationship",
  },
  {
    id: "contradiction-identifier",
    name: "Contradiction identifier",
    input: "Two recorded roles for the same asset",
    output: "contradiction",
  },
  {
    id: "case-summariser",
    name: "Case summariser",
    input: "Up to eight in-scope records across the case",
    output: "summary",
  },
] as const;

type Capability = (typeof capabilityList)[number]["id"];
type Sample = Readonly<
  Pick<Reading, "asset" | "evidence" | "role"> & {
    dependency?: string;
    exposure?: Reading["exposure"];
  }
>;
export type Projection = Readonly<{
  id: string;
  capability: Capability;
  selected: Sample;
  related: readonly Sample[];
}>;

/** In-process providers are trusted code. The offline application wires only the fixture provider. */
export interface ReasoningProvider {
  propose(input: Projection): Effect.Effect<Proposal, Error>;
}

export const mockProvider: ReasoningProvider = {
  propose(input) {
    const { id, selected, related } = input;
    const base = { id, asset: selected.asset, evidence: selected.evidence };
    switch (input.capability) {
      case "technology-interpreter":
        return Effect.succeed({ ...base, kind: "classify", role: selected.role, uncertainty: 0.5 });
      case "question-generator":
        return Effect.succeed({
          ...base,
          kind: "question",
          topic: selected.exposure === "reported-public" ? "confirm-exposure" : "confirm-role",
          uncertainty: 1,
        });
      case "relationship-reviewer":
        if (!selected.dependency)
          return Effect.fail(new Error("The selected evidence has no in-scope relationship."));
        return Effect.succeed({
          ...base,
          kind: "relationship",
          dependency: selected.dependency,
          uncertainty: 0.5,
        });
      case "contradiction-identifier": {
        const other = related.find((row) => row.role !== selected.role);
        if (!other)
          return Effect.fail(new Error("No conflicting role is recorded for this asset."));
        return Effect.succeed({
          ...base,
          kind: "contradiction",
          otherEvidence: other.evidence,
          uncertainty: 0.5,
        });
      }
      case "case-summariser":
      case "evidence-summariser":
        return Effect.succeed({
          ...base,
          kind: "summary",
          focus: input.capability === "case-summariser" ? "case" : "asset",
          citations: [selected.evidence, ...related.map((row) => row.evidence)],
          uncertainty: 0.5,
        });
    }
  },
};

function project(state: Case, capability: Capability, evidence: string, at: number): Projection {
  const row = state.observations.find((record) => record.evidence === evidence);
  if (!row || !admitted(state, row.asset, at))
    throw new Error("Evidence unavailable in active scope.");
  const sample = (r: Reading): Sample =>
    Object.freeze({ asset: r.asset, evidence: r.evidence, role: r.role });
  const selected: Sample = Object.freeze({
    ...sample(row),
    ...(capability === "relationship-reviewer" &&
    row.dependency &&
    admitted(state, row.dependency, at)
      ? { dependency: row.dependency }
      : {}),
    ...(capability === "question-generator" && row.exposure ? { exposure: row.exposure } : {}),
  });
  const related: Sample[] = [];
  if (
    capability === "evidence-summariser" ||
    capability === "case-summariser" ||
    capability === "contradiction-identifier"
  ) {
    for (const record of state.observations) {
      if (record.evidence === evidence || !admitted(state, record.asset, at)) continue;
      if (capability !== "case-summariser" && record.asset !== row.asset) continue;
      if (
        capability === "contradiction-identifier" &&
        (!assertsRole(record) || !assertsRole(row) || record.role === row.role)
      )
        continue;
      related.push(sample(record));
      if (capability === "contradiction-identifier" || related.length === evidenceLimit - 1) break;
    }
  }
  return Object.freeze({
    id: `proposal-${state.seq + 1}`,
    capability,
    selected,
    related: Object.freeze(related),
  });
}

export function suggest(state: Case, capability: string, evidence: string, at: number) {
  return suggestWithLocalMock(state, capability, evidence, at, mockProvider);
}
// Trusted host test seam. Stored data and application commands cannot register implementations.
export function suggestWithLocalMock(
  state: Case,
  capability: string,
  evidence: string,
  at: number,
  provider: ReasoningProvider,
): Extract<Event, { type: "propose" }> {
  const metadata = capabilityList.find((c) => c.id === capability);
  if (!metadata) throw new Error("Unknown reasoning capability.");
  const input = project(state, metadata.id, evidence, at);
  const selectedProvider = routeMock(state, at, { mock: provider });
  const proposal = Effect.runSync(
    selectedProvider
      .propose(input)
      .pipe(Effect.flatMap((raw) => Schema.decodeUnknownEffect(Proposal)(raw, strict))),
  );
  if (
    proposal.kind !== metadata.output ||
    proposal.id !== input.id ||
    proposal.asset !== input.selected.asset ||
    proposal.evidence !== evidence
  ) {
    throw new Error("Proposal exceeds the requested capability.");
  }
  const supplied = new Set([evidence, ...input.related.map((row) => row.evidence)]);
  if (
    proposal.kind === "summary" &&
    (proposal.focus !== (metadata.id === "case-summariser" ? "case" : "asset") ||
      proposal.citations.some((ref) => !supplied.has(ref)))
  )
    throw new Error("Summary exceeds the projection.");
  if (proposal.kind === "contradiction" && !supplied.has(proposal.otherEvidence))
    throw new Error("Contradiction exceeds the projection.");
  validateProposal(state, proposal, at);
  return { type: "propose", context: decisionContext(state), proposal };
}
