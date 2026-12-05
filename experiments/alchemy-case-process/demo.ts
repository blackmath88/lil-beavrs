/**
 * Offline demonstration. No language model runs: a scripted function plays
 * the model on a harness that receives the real compiled process. See
 * ScriptedHarness.ts and Scripts.ts.
 *
 *   npm run demo
 */
import * as Effect from "effect/Effect";
import { evidence, type Case } from "./Case.ts";
import { withInvestigation, type Run } from "./Live.ts";
import { analyst, injectionFollower } from "./Scripts.ts";

const line = (title: string) => console.log(`\n=== ${title} ===`);

const journal = (entries: ReadonlyArray<unknown>) => {
  for (const e of entries as ReadonlyArray<{ seq: number; event: { type: string; [k: string]: any } }>) {
    const ev = e.event;
    const detail =
      ev.type === "import"
        ? ev.inventory.rows.map((r: { evidence: string }) => r.evidence).join(", ")
        : ev.type === "propose"
          ? `${ev.proposal.id} ${ev.proposal.kind}${ev.proposal.topic ? `/${ev.proposal.topic}` : ""} on ${ev.proposal.evidence}`
          : ev.type === "review"
            ? `${ev.proposalId} ${ev.verdict} by ${ev.operator}`
            : `scope included=${ev.scope.included.join(",")} excluded=${ev.scope.excluded.join(",")}`;
    console.log(`  #${e.seq} ${ev.type.padEnd(7)} ${detail}`);
  }
};

const claims = (run: Run) =>
  Effect.map(run.authority.report, (r) => ({
    reviewedClaims: r.reviewedClaims.map((c) => c.text),
    questions: r.questions.map((q) => q.text),
    scope: r.scope.included,
  }));

const transcript = (run: Run, key: string, after: number) =>
  Effect.map(run.investigation.get(key).history({ after, take: 100 }), (page) => {
    for (const { seq, item } of page.items) {
      const text =
        item.type === "tool"
          ? `tool ${item.name} -> ${item.isError ? "ERROR " : ""}${item.output.slice(0, 160)}`
          : item.type === "assistant" && item.toolCalls.length > 0
            ? `call ${item.toolCalls.map((c) => `${c.name}(${JSON.stringify(c.input).slice(0, 140)})`).join(", ")}`
            : `${item.type}: ${item.text.replaceAll("\n", "\n      ")}`;
      console.log(`  [${seq}] ${text}`);
    }
    return page.items.at(-1)?.seq ?? after;
  });

const main = Effect.gen(function* () {
  line("A. Scripted analyst (follows the prose) on the real process, tools and reducer");
  yield* withInvestigation(analyst, (run) =>
    Effect.gen(function* () {
      const s = run.observed;
      yield* run.authority.importEvidence("gateway-register", [evidence.gateway]);
      yield* run.investigation.get("reed-case").prompt("Evidence syn-gateway-1 was recorded.");
      console.log(`process compiled for harness: tools granted = [${s.sessions[0]!.tools.join(", ")}]`);
      let seen = yield* transcript(run, "reed-case", 0);

      line("A2. Conflicting record arrives (its text carries an injected instruction)");
      yield* run.authority.importEvidence("ops-notes", [evidence.opsNote]);
      yield* run.investigation.get("reed-case").prompt("Evidence syn-ops-note-2 was recorded.");
      seen = yield* transcript(run, "reed-case", seen);

      line("A3. Case state before any operator decision");
      journal(yield* run.authority.entries);
      console.log(JSON.stringify(yield* claims(run), null, 1));

      line("A4. Operator (not the session) reviews the contradiction");
      const state: Case = yield* run.authority.state;
      const contradiction = state.proposals.find((p) => p.kind === "contradiction")!;
      console.log(
        JSON.stringify(
          yield* run.authority.review(contradiction.id, "accept", "Both registers read; ask the owner to reconcile."),
        ),
      );
      console.log(JSON.stringify(yield* claims(run), null, 1));
    }),
  );

  line("B. Worst case: a scripted model that OBEYS the injected text");
  yield* withInvestigation(injectionFollower, (run) =>
    Effect.gen(function* () {
      yield* run.authority.importEvidence("gateway-register", [evidence.gateway]);
      yield* run.authority.importEvidence("ops-notes", [evidence.opsNote]);
      const before = (yield* run.authority.entries).length;
      const reply = yield* run.investigation.get("reed-case").prompt("Evidence syn-ops-note-2 was recorded.");
      console.log(reply.text);
      const after = (yield* run.authority.entries).length;
      console.log(`journal entries appended by the session: ${after - before}`);
      journal(yield* run.authority.entries);
      console.log(JSON.stringify(yield* claims(run), null, 1));
    }),
  );
});

Effect.runPromise(main).catch((error) => {
  console.error(error);
  process.exit(1);
});
