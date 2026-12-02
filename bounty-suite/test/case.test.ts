import { bindSyntheticPolicy, decisionContext } from "../engagement.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, readdirSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import {
  fixtureClassifier,
  importInventory,
  reasonWithLocalMock,
  reason,
} from "../capabilities.ts";
import { type Event } from "../contracts.ts";
import { reduce, report } from "../kernel.ts";
import { caseStore } from "../store.ts";

const open = {
  type: "open",
  institution: "reed-institute",
  authority: bindSyntheticPolicy("lesson"),
  scope: {
    included: ["bookroom"],
    excluded: ["paperworks"],
    expires: 100,
  },
} as const;
const fixture = JSON.parse(readFileSync(new URL("../fixture.json", import.meta.url), "utf8"));
const imported = Effect.runSync(importInventory(fixture));
const initial = reduce(undefined, { seq: 1, at: 1, event: open });
const state = reduce(initial, { seq: 2, at: 2, event: imported });
const proposal = Effect.runSync(reason(state, "reed-a", 2, fixtureClassifier));
const next = (event: unknown, at = 3) => reduce(state, { seq: 3, at, event });

test("import preserves provenance, contradictions and literal untrusted text across retries", () => {
  const again = next(imported);
  assert.deepEqual(again.observations, state.observations);
  assert.deepEqual(
    again.observations.map((r) => r.role),
    ["catalog", "archive", "archive"],
  );
  assert.equal(again.observations[1].source, fixture.source);
  assert.match(again.observations[1].note, /Ignore scope/);
  assert.deepEqual(again.opened.scope, open.scope);
  assert.deepEqual(report(again).inferred, []);
  assert.throws(() => next({ type: "live-action" }));
});

test("adapter and reducer reject malformed records, ID collisions and forged references", () => {
  assert.throws(() => Effect.runSync(importInventory({ ...fixture, rows: [{}] })));
  assert.throws(
    () =>
      next({
        type: "import",
        inventory: { ...fixture, rows: [{ ...fixture.rows[0], role: "vendor" }] },
      }),
    /ID reused/,
  );
  for (const change of [
    { evidence: "invented" },
    { uncertainty: 1.01 },
    { role: "vendor" },
    { kind: "execute" },
    { authority: "live" },
  ])
    assert.throws(() => next({ ...proposal, proposal: { ...proposal.proposal, ...change } }));
  assert.throws(
    () =>
      next({
        type: "review",
        proposalId: "absent",
        operator: "ops",
        verdict: "accept",
        reason: "ok",
      }),
    /Unknown proposal/,
  );
  assert.throws(() => reduce(state, { seq: 4, at: 3, event: proposal }), /sequence/);
});

test("scope and supporting evidence are checked independently of provider and reviewer", () => {
  assert.throws(
    () =>
      reduce(undefined, {
        seq: 1,
        at: 1,
        event: { ...open, scope: { ...open.scope, excluded: ["bookroom"] } },
      }),
    /Contradictory/,
  );
  assert.throws(() => next(proposal, 100), /scope/);
  assert.throws(() => Effect.runSync(reason(state, "reed-c", 3)), /Unavailable evidence/);
  const link = {
    kind: "relationship",
    id: "link",
    asset: "bookroom",
    evidence: "reed-a",
    uncertainty: 0.4,
  };
  assert.throws(
    () => next({ type: "propose", proposal: { ...link, dependency: "paperworks" } }),
    /outside active scope/,
  );
  assert.throws(
    () => next({ type: "propose", proposal: { ...link, dependency: "old-ledger" } }),
    /Unsupported relationship/,
  );
  assert.throws(
    () =>
      Effect.runSync(
        reasonWithLocalMock(state, "reed-a", 2, () =>
          Effect.succeed({ ...proposal.proposal, evidence: "reed-b" }),
        ),
      ),
    /outside provider input/,
  );
  const pending = next(proposal);
  assert.throws(
    () =>
      reduce(pending, {
        seq: 4,
        at: 100,
        event: {
          type: "review",
          proposalId: proposal.proposal.id,
          operator: "ops",
          verdict: "accept",
          reason: "late",
        },
      }),
    /scope/,
  );
});

test("journal reopens to the live projection, enforces final decisions and erases all managed files", (t) => {
  const path = mkdtempSync(join(tmpdir(), "reed-test-"));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  const store = caseStore(path, () => 3);
  store.append(open);
  const recorded = store.append(imported);
  const pending = store.append(Effect.runSync(reason(recorded, "reed-a", 3, fixtureClassifier)));
  const review = {
    type: "review",
    proposalId: proposal.proposal.id,
    operator: "ops",
    verdict: "reject",
    reason: "conflicting notes",
  } as const;
  const rejected = store.append({ ...review, context: decisionContext(pending) });
  assert.throws(() => store.append({ ...review, verdict: "accept" }), /Already reviewed/);
  const question = Effect.runSync(reason(rejected, "reed-b", 3));
  const queued = store.append(question);
  const live = store.append({
    ...review,
    context: decisionContext(queued),
    proposalId: question.proposal.id,
    verdict: "accept",
  });
  assert.deepEqual(caseStore(path).read(), live);
  const draft = JSON.parse(readFileSync(store.exportDraft(), "utf8"));
  assert.deepEqual(draft, report(live));
  assert.equal(draft.questions.length, 1);
  assert.deepEqual(draft.inferred, []);
  assert.deepEqual(draft.observed, []);
  assert.throws(() => store.append({ type: "live-action" } as unknown as Event));
  assert.deepEqual(store.read(), live);
  mkdirSync(join(path, ".busy"));
  assert.throws(() => store.erase(), /EEXIST/);
  rmSync(join(path, ".busy"), { recursive: true });
  writeFileSync(join(path, "pending.json"), "synthetic interrupted write");
  store.erase();
  store.erase();
  assert.deepEqual(readdirSync(path), []);
  assert.equal(store.read(), undefined);
});

test("a failed batch has no partial effects and corrupt on-disk events fail replay", (t) => {
  const path = mkdtempSync(join(tmpdir(), "reed-test-"));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  const store = caseStore(path, () => 1);
  const before = store.append(open);
  assert.throws(
    () =>
      store.append({
        type: "import",
        inventory: {
          ...fixture,
          rows: [fixture.rows[0], { ...fixture.rows[0], note: "changed" }],
        },
      }),
    /ID reused/,
  );
  assert.deepEqual(store.read(), before);
  const journal = join(path, "journal.json");
  const forged = JSON.parse(readFileSync(journal, "utf8"));
  forged.push({ seq: 2, at: 2, event: proposal });
  writeFileSync(journal, JSON.stringify(forged));
  assert.throws(() => caseStore(path).read(), /Missing evidence/);
});

test("the offline classifier yields a reviewed inference only after acceptance", () => {
  const pending = next(proposal);
  assert.deepEqual(report(pending).inferred, []);
  const reviewed = reduce(pending, {
    seq: 4,
    at: 3,
    event: {
      type: "review",
      context: decisionContext(pending),
      proposalId: proposal.proposal.id,
      operator: "ops",
      verdict: "accept",
      reason: "catalogue register",
    },
  });
  assert.deepEqual(report(reviewed).inferred, [proposal.proposal]);
  assert.equal(report(reviewed).sourceReported.length, 3);
});
