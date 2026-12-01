import { randomUUID } from "node:crypto";
import { Schema as S } from "effect";
import { strict, Name, AdapterId } from "./contracts.ts";
import { caseStore } from "./store.ts";
import { explore } from "./explorer.ts";
import { describeProposal, report } from "./kernel.ts";
import { parseRecording, Receipt } from "./adapters.ts";
import { Tool } from "./tool-contracts.ts";
import { Capture, parseToolRecording, toolAdapters } from "./tool-recordings.ts";
import { capabilityList, suggest } from "./runtime.ts";
import { adapters, fixtureImport, seedEvents } from "./seed.ts";

const version = { revision: S.Int, session: S.String };
const Command = S.Union([
  S.Struct({ action: S.Literal("open"), revision: S.Literal(0) }),
  S.Struct({ ...version, action: S.Literal("import"), adapter: S.String }),
  S.Struct({
    ...version,
    action: S.Literal("recording"),
    adapter: AdapterId,
    contents: S.String,
    receipt: S.optionalKey(Receipt),
  }),
  S.Struct({
    ...version,
    action: S.Literal("tool-recording"),
    tool: Tool,
    contents: S.String,
    capture: Capture,
  }),
  S.Struct({ ...version, action: S.Literal("suggest"), capability: S.String, evidence: Name }),
  S.Struct({
    ...version,
    action: S.Literal("review"),
    proposalId: S.String,
    operator: Name,
    verdict: S.Literals(["accept", "reject"]),
    reason: S.String.check(S.isPattern(/\S/), S.isMaxLength(500)),
  }),
  S.Struct({ ...version, action: S.Literal("export") }),
  S.Struct({ ...version, action: S.Literal("delete") }),
]);
export function workspace(directory: string) {
  const store = caseStore(directory);
  let session = randomUUID();
  function snapshot() {
    const { state, entries } = store.history();
    if (!state) return null;
    return {
      session,
      adapters,
      toolAdapters,
      capabilities: capabilityList,
      explanations: Object.fromEntries(
        state.proposals.map((p) => [p.id, describeProposal(state, p)]),
      ),
      explorer: explore(state, Date.now()),
      report: report(state),
      journal: entries.map(({ seq, at, event }) => ({
        seq,
        at,
        kind: event.type,
        detail:
          event.type === "open"
            ? event.institution
            : event.type === "import"
              ? event.inventory.source + " · " + event.inventory.rows.length + " rows"
              : event.type === "propose"
                ? event.proposal.id
                : event.verdict + " · " + event.proposalId,
      })),
    };
  }
  function apply(input: unknown) {
    const cmd = S.decodeUnknownSync(Command)(input, strict);
    if (cmd.action === "open") {
      store.write(seedEvents(Date.now()), 0);
      session = randomUUID();
      return snapshot();
    }
    const state = store.read();
    if (!state || cmd.revision !== state.seq || cmd.session !== session)
      throw new Error("Case changed. Refresh and try again.");
    switch (cmd.action) {
      case "import":
        store.write([fixtureImport(cmd.adapter)], cmd.revision);
        break;
      case "tool-recording":
        store.write([parseToolRecording(cmd.tool, cmd.contents, cmd.capture)], cmd.revision);
        break;
      case "recording":
        store.write([parseRecording(cmd.adapter, cmd.contents, cmd.receipt)], cmd.revision);
        break;
      case "suggest":
        store.write([suggest(state, cmd.capability, cmd.evidence, Date.now())], cmd.revision);
        break;
      case "review":
        store.write(
          [
            {
              type: "review",
              proposalId: cmd.proposalId,
              operator: cmd.operator,
              verdict: cmd.verdict,
              reason: cmd.reason,
            },
          ],
          cmd.revision,
        );
        break;
      case "export":
        store.exportDraft();
        break;
      case "delete":
        store.erase(cmd.revision);
        session = randomUUID();
        break;
    }
    return snapshot();
  }
  return { snapshot, apply };
}
export type Snapshot = NonNullable<ReturnType<ReturnType<typeof workspace>["snapshot"]>>;
