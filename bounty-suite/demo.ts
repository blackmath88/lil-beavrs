import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import { importInventory, reason, fixtureClassifier } from "./capabilities.ts";
import type { Event } from "./contracts.ts";
import { caseStore } from "./store.ts";

const directory = mkdtempSync(join(tmpdir(), "reed-demo-"));
const store = caseStore(directory);
try {
  store.append({
    type: "open",
    institution: "reed-institute",
    scope: {
      included: ["bookroom"],
      excluded: ["paperworks"],
      expires: Date.now() + 60_000,
    },
  });
  const fixture = JSON.parse(readFileSync(new URL("./fixture.json", import.meta.url), "utf8"));
  const inventory = store.append(Effect.runSync(importInventory(fixture)));
  let live = inventory;
  for (const [provider, evidence, verdict] of [
    [undefined, "reed-b", "accept"],
    [fixtureClassifier, "reed-a", "accept"],
    [fixtureClassifier, "reed-b", "reject"],
  ] as const) {
    const event = Effect.runSync(reason(live, evidence, Date.now(), provider));
    store.append(event);
    live = store.append({
      type: "review",
      proposalId: event.proposal.id,
      operator: "fixture-reviewer",
      verdict,
      reason: verdict === "reject" ? "Archive role disputed." : "Keep for the reviewed draft.",
    });
  }
  assert.throws(
    () =>
      store.append({
        type: "propose",
        proposal: {
          id: "link",
          kind: "relationship",
          asset: "bookroom",
          evidence: "reed-a",
          dependency: "old-ledger",
          uncertainty: 0.8,
        },
      }),
    /Unsupported relationship/,
  );
  assert.throws(() => store.append({ type: "live-action" } as unknown as Event));
  const draft = JSON.parse(readFileSync(store.exportDraft(), "utf8"));
  console.log("Assets:", draft.assets.join(", "));
  console.log("Reviewed question:", draft.questions[0].text);
  console.log(
    "Draft:",
    draft.sourceReported.length,
    "source records,",
    draft.inferred.length,
    "reviewed inference.",
  );
  assert.deepEqual(caseStore(directory).read(), live);
  console.log("Replay verified. Unsupported relationship and live action denied.");
} finally {
  store.erase();
  assert.deepEqual(readdirSync(directory), []);
  rmdirSync(directory);
  console.log("Journal and report deleted.");
}
