/**
 * Composition for the offline proof: the native process, hosted in memory
 * with `AI.layerInMemory`, on the scripted harness, with the two tools over
 * one case authority. No model provider Layer is constructed.
 */
import * as AI from "@alchemy.run/ai";
import { RuntimeContext } from "alchemy/RuntimeContext";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { LanguageModel } from "effect/ai";
import { CaseAuthority, makeCaseAuthority, type Apply, type Gate } from "./Case.ts";
import { Investigation, InvestigationLive } from "./Investigation.process.ts";
import { ReadEvidenceLive } from "./ReadEvidence.tool.ts";
import { ScriptedHarness, type Observed, type Script } from "./ScriptedHarness.ts";
import { SubmitProposalLive } from "./SubmitProposal.tool.ts";

/**
 * Every process requires `AI.DefaultModel`. This one names no LLM: its
 * `LanguageModel` Layer fails if anything ever builds it. The scripted
 * harness never does.
 */
export class NoModel extends AI.Model<NoModel>()("none-offline") {}
export const NoModelLive = NoModel.layer(
  Layer.effect(
    LanguageModel.LanguageModel,
    Effect.die(new Error("No language model is configured in this experiment.")),
  ),
);

/** What session methods run in. A local stand-in: no platform, no env, no storage. */
export const LocalRuntime = Layer.succeed(RuntimeContext, {
  Type: "local-offline",
  id: "alchemy-case-process",
  env: {},
  get: () => Effect.succeed(undefined),
  set: (id: string) => Effect.succeed(id),
});

export interface Run {
  readonly investigation: AI.ProcessClient;
  readonly authority: CaseAuthority["Service"];
  readonly observed: Observed;
}

/** The process, hosted in memory, on the scripted harness, with its tools over `authority`. */
export const hostedInvestigation = (
  script: Script,
  authority: CaseAuthority["Service"],
  observed: Observed = { sessions: [] },
) => {
  const runsOn = Layer.mergeAll(
    ScriptedHarness(script, observed),
    AI.DefaultModel(NoModel),
    ReadEvidenceLive,
    SubmitProposalLive,
  ).pipe(Layer.provide(Layer.mergeAll(NoModelLive, Layer.succeed(CaseAuthority, authority))));
  return AI.layerInMemory(InvestigationLive.pipe(Layer.provide(runsOn)));
};

/** Run `use` with a fresh case, the hosted process, and `script` playing the model. */
export const withInvestigation = <A, E>(
  script: Script,
  use: (run: Run) => Effect.Effect<A, E, RuntimeContext>,
  options: { readonly gate?: Gate; readonly apply?: Apply } = {},
) =>
  Effect.gen(function* () {
    const authority = yield* makeCaseAuthority(options);
    const observed: Observed = { sessions: [] };
    const hosted = hostedInvestigation(script, authority, observed);
    return yield* Effect.gen(function* () {
      const investigation = yield* Investigation;
      return yield* use({ investigation, authority, observed });
    }).pipe(Effect.provide(Layer.merge(hosted, LocalRuntime)));
  });
