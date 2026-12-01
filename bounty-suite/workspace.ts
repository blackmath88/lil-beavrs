import { Schema as S } from "effect";
import { caseStore } from "./store.ts";
import { explore } from "./explorer.ts";
import { report } from "./kernel.ts";
import { adapters, fixtureImport, seedEvents } from "./seed.ts";
import { strict } from "./contracts.ts";

const Command = S.Union([
  S.Struct({action:S.Literal("open"),revision:S.Literal(0)}),
  S.Struct({action:S.Literal("import"),adapter:S.String,revision:S.Int}),
  S.Struct({action:S.Literal("delete"),revision:S.Int}),
]);
export function workspace(directory:string) {
  const store = caseStore(directory);
  function snapshot() {
    const {state,entries} = store.history();
    if (!state) return null;
    return {
      adapters, explorer:explore(state, Date.now()), report:report(state),
      journal: entries.map(({seq,at,event}) => ({seq,at,kind:event.type, detail:
        event.type === "open" ? event.institution : event.type === "import" ?
        event.inventory.source + " · " + event.inventory.rows.length + " rows" :
        event.type === "propose" ? event.proposal.id : event.verdict + " · " + event.proposalId}))
    };
  }
  function apply(input:unknown) {
    const cmd = S.decodeUnknownSync(Command)(input,strict);
    if (cmd.action === "open") {
      store.write(seedEvents(Date.now()),0);
    } else if(cmd.action==="import") store.write([fixtureImport(cmd.adapter)],cmd.revision);
    else store.erase(cmd.revision);
    return snapshot();
  }
  return {snapshot,apply};
}
export type Snapshot = NonNullable<ReturnType<ReturnType<typeof workspace>["snapshot"]>>;
