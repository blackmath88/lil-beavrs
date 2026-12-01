import { requireAdmission, decisionContext } from "./engagement.ts";
import { Equal, Schema } from "effect";
import {
  assertsRole,
  Entry,
  strict,
  type Event,
  type Proposal,
  type Reading,
} from "./contracts.ts";

type Open = Extract<Event, { type: "open" }>;
type Review = Extract<Event, { type: "review" }>;
type ToolStamp = NonNullable<Extract<Event, { type: "propose" }>["submittedBy"]>;
export interface Case {
  seq: number;
  at: number;
  opened: Open;
  observations: readonly (Reading & { source: string })[];
  proposals: readonly Proposal[];
  proposalSources: Readonly<Record<string, ToolStamp>>;
  decisions: readonly Review[];
}

function requireThat(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export function admitted(state: Case, asset: string, at: number) {
  const scope = state.opened.scope;
  return at < scope.expires && scope.included.includes(asset) && !scope.excluded.includes(asset);
}

export function validateProposal(state: Case, proposal: Proposal, at: number) {
  requireThat(admitted(state, proposal.asset, at), "Subject outside active scope");
  const row = state.observations.find((r) => r.evidence === proposal.evidence);
  requireThat(row && row.asset === proposal.asset, "Missing evidence for subject");
  if (proposal.kind === "classify")
    requireThat(row.role === proposal.role, "Unsupported classification");
  if (proposal.kind === "relationship") {
    requireThat(row.dependency === proposal.dependency, "Unsupported relationship");
    requireThat(admitted(state, proposal.dependency, at), "Dependency outside active scope");
  }
  if (proposal.kind === "question" && proposal.topic === "confirm-exposure")
    requireThat(row.exposure === "reported-public", "Question lacks public exposure evidence");
  if (proposal.kind === "summary") {
    requireThat(
      proposal.citations[0] === row.evidence,
      "Summary must start with selected evidence",
    );
    requireThat(
      new Set(proposal.citations).size === proposal.citations.length,
      "Repeated citation",
    );
    for (const ref of proposal.citations) {
      const cited = state.observations.find((r) => r.evidence === ref);
      requireThat(cited && admitted(state, cited.asset, at), "Summary evidence unavailable");
      requireThat(
        proposal.focus === "case" || cited.asset === row.asset,
        "Asset summary crosses subjects",
      );
    }
  }
  if (proposal.kind === "contradiction") {
    const other = state.observations.find((r) => r.evidence === proposal.otherEvidence);
    requireThat(
      other &&
        assertsRole(row) &&
        assertsRole(other) &&
        other.asset === row.asset &&
        other.role !== row.role,
      "No conflicting role evidence",
    );
  }
}

function transition(state: Case | undefined, input: unknown, historical: boolean): Case {
  const { seq, at, event } = Schema.decodeUnknownSync(Entry)(input, strict);
  requireThat(seq === (state?.seq ?? 0) + 1, "Invalid journal sequence");
  requireThat(at >= (state?.at ?? 0), "Invalid event time");
  if (event.type === "open") {
    requireThat(!state, "Case already open");
    const { included, excluded, expires } = event.scope;
    requireThat(expires > at && included.length > 0, "No active scope");
    requireThat(!included.some((a) => excluded.includes(a)), "Contradictory scope");
    if (!historical || event.authority) requireAdmission(event, "open", at);
    return {
      seq,
      at,
      opened: event,
      observations: [],
      proposals: [],
      proposalSources: {},
      decisions: [],
    };
  }
  requireThat(state, "Open the case first");
  const governed = !!state.opened.authority || !historical;
  if (governed) requireAdmission(state.opened, event.type, at);
  function checkContext(context: Extract<Event, { type: "review" }>["context"]) {
    if (governed)
      requireThat(
        context && Equal.equals(context, decisionContext(state!)),
        "Stale or missing decision context",
      );
    else requireThat(!context, "Missing policy for bound decision");
  }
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
            Equal.equals(previous, observation),
            "Evidence ID reused with different contents",
          );
        } else byId.set(row.evidence, observation);
      }
      return { ...next, observations: [...byId.values()] };
    }
    case "propose":
      requireThat(!state.proposals.some((p) => p.id === event.proposal.id), "Duplicate proposal");
      validateProposal(state, event.proposal, at);
      checkContext(event.context);
      return {
        ...next,
        proposals: [...state.proposals, event.proposal],
        proposalSources: event.submittedBy
          ? { ...state.proposalSources, [event.proposal.id]: event.submittedBy }
          : state.proposalSources,
      };
    case "review": {
      const p = state.proposals.find((p) => p.id === event.proposalId);
      requireThat(p, "Unknown proposal");
      requireThat(!state.decisions.some((d) => d.proposalId === p.id), "Already reviewed");
      if (event.verdict === "accept") validateProposal(state, p, at);
      checkContext(event.context);
      return { ...next, decisions: [...state.decisions, event] };
    }
  }
}

export function reduce(state: Case | undefined, input: unknown): Case {
  return transition(state, input, false);
}

export function replay(entries: readonly unknown[]) {
  return entries.reduce<Case | undefined>(
    (state, entry) => transition(state, entry, true),
    undefined,
  );
}

/** Render statements from retained records; a provider supplies only typed fields and citations. */
export function describeProposal(state: Case, p: Proposal): string {
  switch (p.kind) {
    case "classify":
      return `The source for ${p.evidence} lists ${p.asset} as ${p.role}.`;
    case "relationship":
      return `Record ${p.evidence} links ${p.asset} to ${p.dependency}.`;
    case "question":
      return p.topic === "confirm-exposure"
        ? `Was the reported public exposure of ${p.asset} intended?`
        : `Which role should the inventory record for ${p.asset}?`;
    case "contradiction": {
      const first = state.observations.find((r) => r.evidence === p.evidence);
      const second = state.observations.find((r) => r.evidence === p.otherEvidence);
      return `Records for ${p.asset} disagree on role: ${first?.role} (${p.evidence}) and ${second?.role} (${p.otherEvidence}).`;
    }
    case "summary":
      return p.citations
        .map((ref) => {
          const row = state.observations.find((r) => r.evidence === ref);
          return row ? `${row.source} records ${row.asset} as ${row.role} (${ref}).` : "";
        })
        .join(" ");
  }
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
    ...(state.opened.authority && {
      authority: {
        engagement: state.opened.authority.policy.id,
        policyRevision: state.opened.authority.policy.revision,
        digest: state.opened.authority.digest,
        generation: state.opened.authority.generation,
      },
    }),
    objective:
      "Reconcile the institution inventory and identify questions requiring operator review.",
    sources: [...new Set(state.observations.map((row) => row.source))].map((source) => ({
      source,
      evidence: state.observations
        .filter((row) => row.source === source)
        .map((row) => row.evidence),
    })),
    reviewedClaims: accepted
      .filter((p) => p.kind !== "question")
      .map((p) => ({
        proposal: p.id,
        ...(Object.hasOwn(state.proposalSources, p.id) && {
          submittedBy: state.proposalSources[p.id],
        }),
        text: describeProposal(state, p),
        evidence:
          p.kind === "summary"
            ? p.citations
            : p.kind === "contradiction"
              ? [p.evidence, p.otherEvidence]
              : [p.evidence],
      })),
    limitations: [
      "Sources are synthetic, recorded inputs. Scope and source timestamps constrain interpretation.",
      "Presence in inventory establishes neither permission nor a vulnerability.",
    ],
    suggestedRemediation: accepted
      .filter((p) => p.kind === "contradiction")
      .map((p) => ({
        text: `Ask the inventory owner to reconcile the two recorded roles for ${p.asset}.`,
        evidence: [p.evidence, p.otherEvidence],
        proposal: p.id,
      })),
    assets: [...assets],
    sourceReported: state.observations,
    observed: [], // The inventory records what its publisher said. There is no observation instrument.
    inferred: accepted.filter((p) => p.kind !== "question"),
    questions: accepted
      .filter((p) => p.kind === "question")
      .map((p) => ({
        ...p,
        text: describeProposal(state, p),
      })),
    decisions: state.decisions,
  };
}
