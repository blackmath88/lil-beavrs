import { registry, requireCapability, previewCapability, PreviewRequest } from "./registry.ts";
import { decisionContext, admission } from "./engagement.ts";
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
  S.Struct({
    action: S.Literal("open"),
    profile: S.optionalKey(S.Literals(["workbench", "intake"])),
    revision: S.Literal(0),
  }),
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
      session: state.opened.authority?.generation ?? session,
      authority: {
        binding: state.opened.authority ?? null,
        available: registry.map((item) => ({
          ...item,
          ...admission(state.opened, item.operation, Date.now()),
        })),
      },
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
      store.write(seedEvents(Date.now(), cmd.profile), 0);
      session = randomUUID();
      return snapshot();
    }
    const state = store.read();
    if (
      !state ||
      cmd.revision !== state.seq ||
      cmd.session !== (state.opened.authority?.generation ?? session)
    )
      throw new Error("Case changed. Refresh and try again.");
    const generation = state.opened.authority?.generation;
    switch (cmd.action) {
      case "import":
        requireCapability(state, cmd.adapter, Date.now());
        store.write([fixtureImport(cmd.adapter)], cmd.revision, generation);
        break;
      case "tool-recording": {
        requireCapability(state, cmd.tool, Date.now(), cmd.capture.asset);
        const event = parseToolRecording(cmd.tool, cmd.contents, cmd.capture);
        store.write(
          [event.type === "propose" ? { ...event, context: decisionContext(state) } : event],
          cmd.revision,
          generation,
        );
        break;
      }
      case "recording":
        requireCapability(state, cmd.adapter, Date.now());
        store.write(
          [parseRecording(cmd.adapter, cmd.contents, cmd.receipt)],
          cmd.revision,
          generation,
        );
        break;
      case "suggest":
        requireCapability(
          state,
          cmd.capability,
          Date.now(),
          state.observations.find((r) => r.evidence === cmd.evidence)?.asset,
        );
        store.write(
          [suggest(state, cmd.capability, cmd.evidence, Date.now())],
          cmd.revision,
          generation,
        );
        break;
      case "review":
        store.write(
          [
            {
              type: "review",
              context: decisionContext(state),
              proposalId: cmd.proposalId,
              operator: cmd.operator,
              verdict: cmd.verdict,
              reason: cmd.reason,
            },
          ],
          cmd.revision,
          generation,
        );
        break;
      case "export":
        store.exportDraft(cmd.revision, generation);
        break;
      case "delete":
        store.erase(cmd.revision, generation);
        session = randomUUID();
        break;
    }
    return snapshot();
  }
  const query = S.Struct({ ...version, request: PreviewRequest });
  function preview(input: unknown) {
    const q = S.decodeUnknownSync(query)(input, strict);
    const state = store.read();
    if (
      !state ||
      q.revision !== state.seq ||
      q.session !== (state.opened.authority?.generation ?? session)
    )
      throw new Error("Case changed");
    return previewCapability(state, q.request, Date.now());
  }
  const eraseInvalid = (input: unknown) => {
    const { token } = S.decodeUnknownSync(S.Struct({ token: S.String }))(input, strict);
    store.eraseInvalid(token);
    session = randomUUID();
  };
  return { snapshot, apply, preview, recovery: store.recovery, eraseInvalid };
}
export type Snapshot = NonNullable<ReturnType<ReturnType<typeof workspace>["snapshot"]>>;
