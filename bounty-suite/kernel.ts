import { Schema } from "effect";
import { Entry, strict, type Event, type Proposal, type Reading } from "./contracts.ts";

type Open = Extract<Event, { type: "open" }>;
type Review = Extract<Event, { type: "review" }>;
export interface Case {
  seq: number;
  at: number;
  opened: Open;
  observations: readonly (Reading & { source: string })[];
  proposals: readonly Proposal[];
  decisions: readonly Review[];
}

function requireThat(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export function admitted(state: Case, asset: string, at: number) {
  const scope = state.opened.scope;
  return at < scope.expires && scope.included.includes(asset) && !scope.excluded.includes(asset);
}

function validate(state: Case, proposal: Proposal, at: number) {
  requireThat(admitted(state, proposal.asset, at), "Subject outside active scope");
  const row = state.observations.find((r) => r.evidence === proposal.evidence);
  requireThat(row && row.asset === proposal.asset, "Missing evidence for subject");
  if (proposal.kind === "classify")
    requireThat(row.role === proposal.role, "Unsupported classification");
  if (proposal.kind === "relationship") {
    requireThat(row.dependency === proposal.dependency, "Unsupported relationship");
    requireThat(admitted(state, proposal.dependency, at), "Dependency outside active scope");
  }
}

export function reduce(state: Case | undefined, input: unknown): Case {
  const { seq, at, event } = Schema.decodeUnknownSync(Entry)(input, strict);
  requireThat(seq === (state?.seq ?? 0) + 1, "Invalid journal sequence");
  requireThat(at >= (state?.at ?? 0), "Invalid event time");
  if (event.type === "open") {
    requireThat(!state, "Case already open");
    const { included, excluded, expires } = event.scope;
    requireThat(expires > at && included.length > 0, "No active scope");
    requireThat(!included.some((a) => excluded.includes(a)), "Contradictory scope");
    return { seq, at, opened: event, observations: [], proposals: [], decisions: [] };
  }
  requireThat(state, "Open the case first");
  const next = { ...state, seq, at };
  switch (event.type) {
    case "import": {
      requireThat(at < state.opened.scope.expires, "Scope expired");
      const byId = new Map(state.observations.map((r) => [r.evidence, r]));
      for (const row of event.inventory.rows) {
        const observation = { ...row, source: event.inventory.source };
        const previous = byId.get(row.evidence);
        if (previous) {
          requireThat(
            previous.asset === row.asset &&
              previous.role === row.role &&
              previous.source === observation.source &&
              previous.note === row.note &&
              previous.dependency === row.dependency,
            "Evidence ID reused with different contents",
          );
        } else byId.set(row.evidence, observation);
      }
      return { ...next, observations: [...byId.values()] };
    }
    case "propose":
      requireThat(!state.proposals.some((p) => p.id === event.proposal.id), "Duplicate proposal");
      validate(state, event.proposal, at);
      return { ...next, proposals: [...state.proposals, event.proposal] };
    case "review": {
      const p = state.proposals.find((p) => p.id === event.proposalId);
      requireThat(p, "Unknown proposal");
      requireThat(!state.decisions.some((d) => d.proposalId === p.id), "Already reviewed");
      if (event.verdict === "accept") validate(state, p, at);
      return { ...next, decisions: [...state.decisions, event] };
    }
  }
}

export function replay(entries: readonly unknown[]) {
  return entries.reduce<Case | undefined>((state, entry) => reduce(state, entry), undefined);
}

export function report(state: Case) {
  const accepted = state.proposals.filter((p) =>
    state.decisions.some((d) => d.proposalId === p.id && d.verdict === "accept"),
  );
  const assets = new Set(
    state.observations.flatMap((r) => (r.dependency ? [r.asset, r.dependency] : [r.asset])),
  );
  return {
    institution: state.opened.institution,
    revision: state.seq,
    scope: state.opened.scope,
    assets: [...assets],
    sourceReported: state.observations,
    observed: [], // The inventory records what its publisher said. There is no observation instrument.
    inferred: accepted.filter((p) => p.kind !== "question"),
    questions: accepted
      .filter((p) => p.kind === "question")
      .map((p) => ({
        ...p,
        text: `Which role should the inventory record for ${p.asset}?`,
      })),
    decisions: state.decisions,
  };
}
