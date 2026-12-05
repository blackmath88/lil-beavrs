import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

export const EvidenceResult = Schema.Struct({
  status: Schema.Literals(["found","unavailable"]),
  excerpt: Schema.String,
});
export type EvidenceResult = typeof EvidenceResult.Type;
export class EvidenceReader extends Context.Service<EvidenceReader,{
  read(id:string): Effect.Effect<EvidenceResult>;
}>()("SyntheticEvidenceReader") {}

const fixtures: Readonly<Record<string,string>> = Object.freeze({
  "case-a-note":"A catalog was observed in the synthetic inventory. Access is not established.",
  "case-b-note":"A second observation is incomplete. More evidence is needed.",
});
export const FixtureEvidence = Layer.succeed(EvidenceReader,{
  read: id => Effect.succeed(Object.hasOwn(fixtures,id) ? {
    status:"found", excerpt:fixtures[id]!
  } : {status:"unavailable",excerpt:"No eligible fixture."}),
});
export const readEvidence = (id:string) => Effect.gen(function*(){
  const reader = yield* EvidenceReader;
  return yield* reader.read(id);
});
