import { assertsRole } from "./contracts.ts";
import { report, type Case } from "./kernel.ts";

export function explore(state: Case, at: number) {
  const draft = report(state);
  const { included, excluded, expires } = draft.scope;
  const names = new Set([...draft.assets, ...included, ...excluded]);
  return {
    institution: draft.institution,
    revision: draft.revision,
    expires,
    expired: at >= expires,
    assets: [...names].map((asset) => {
      const records = state.observations.filter((row) => row.asset === asset);
      const roles = [...new Set(records.map((row) => row.role))];
      const scope = included.includes(asset)
        ? "included"
        : excluded.includes(asset)
          ? "excluded"
          : "unknown";
      return {
        asset,
        scope,
        roles,
        conflictingRoles: new Set(records.filter(assertsRole).map((row) => row.role)).size > 1,
        records,
      };
    }),
    sourceReportedRelationships: state.observations.flatMap((row) =>
      row.dependency === null
        ? []
        : [
            {
              ...(row.relation && { relation: row.relation }),
              from: row.asset,
              dependency: row.dependency,
              source: row.source,
              evidence: row.evidence,
            },
          ],
    ),
    proposals: state.proposals.map((proposal) => ({
      proposal,
      submittedBy: Object.hasOwn(state.proposalSources, proposal.id)
        ? state.proposalSources[proposal.id]
        : null,
      decision: state.decisions.find((d) => d.proposalId === proposal.id) ?? null,
    })),
    questions: draft.questions,
    reviewedInferences: draft.inferred,
  };
}
