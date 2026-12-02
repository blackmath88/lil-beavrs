import { previewCapability } from "./registry.ts";
import { decisionContext } from "./engagement.ts";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { Effect } from "effect";
import { fixtureClassifier, reason } from "./capabilities.ts";
import { report } from "./kernel.ts";
import { explore } from "./explorer.ts";
import { openReedCase, reedInventory } from "./fixture.ts";
import { caseStore } from "./store.ts";

const usage = `npm run case -- <command>

  init                                 Open the Reed Institute fixture case
  import                               Import the bundled synthetic register
  inspect                              Show scope, evidence, conflicts and review status
  propose question|classify EVIDENCE   Queue a proposal for independent review
  review TOKEN ID accept|reject OPERATOR REASON
  preview CAPABILITY [SUBJECT]           Explain current admission without writing
  replay                               Rebuild the report projection from the journal
  export                               Save the reviewed draft in the case directory
  delete                               Erase the local case and its report

Commands use .reed-case inside the current directory.`;

function run([command, ...args]: string[]) {
  if (!command || command === "help" || command === "--help") return usage;
  const directory = resolve(".reed-case");
  const store = caseStore(directory);
  if (command === "init" && !args.length) {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const state = store.append(openReedCase(Date.now() + 24 * 60 * 60 * 1000));
    return { directory, scope: state.opened.scope };
  }
  if (!existsSync(directory)) throw new Error("No case directory. Run init first.");
  if (command === "delete" && !args.length) {
    store.erase();
    return "Case journal and draft deleted.";
  }
  if (command === "inspect" && !args.length) {
    const invalid = store.recovery();
    if (invalid) return invalid;
  }
  const { state, identity } = store.history();
  if (!state) throw new Error("No open case. Run init first.");
  const generation = state.opened.authority?.generation;
  const reviewToken = generation ? generation + ":" + state.seq : null;
  switch (command) {
    case "preview":
      if (args.length === 1 || args.length === 2)
        return previewCapability(
          state,
          { capability: args[0], ...(args[1] && { subject: args[1] }) },
          Date.now(),
        );
      break;
    case "inspect":
      if (!args.length)
        return {
          ...explore(state, Date.now()),
          reviewToken,
          authority: state.opened.authority ?? null,
        };
      break;
    case "import":
      if (!args.length)
        return {
          observations: store.write([reedInventory()], state.seq, identity).observations.length,
        };
      break;
    case "propose": {
      const [kind, evidence] = args;
      if (args.length !== 2 || (kind !== "question" && kind !== "classify")) break;
      const event = Effect.runSync(
        reason(state, evidence, Date.now(), kind === "classify" ? fixtureClassifier : undefined),
      );
      store.write([event], state.seq, identity);
      return event.proposal;
    }
    case "review": {
      const [token, proposalId, verdict, operator, ...words] = args;
      if (token !== reviewToken)
        throw new Error("Stale review token. Inspect the case before deciding.");
      if (!words.length || (verdict !== "accept" && verdict !== "reject")) break;
      const event = {
        type: "review",
        context: decisionContext(state),
        proposalId,
        verdict,
        operator,
        reason: words.join(" "),
      } as const;
      store.write([event], state.seq, identity);
      return event;
    }
    case "replay":
      if (!args.length) return report(state);
      break;
    case "export":
      if (!args.length) return { draft: store.exportDraft(state.seq, identity) };
      break;
  }
  throw new Error(usage);
}

try {
  const result = run(process.argv.slice(2));
  console.log(typeof result === "string" ? result : JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
