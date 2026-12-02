import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { admission, decodePolicy, decisionContext, policyDigest } from "../engagement.ts";
import { reduce, replay } from "../kernel.ts";
import { caseStore } from "../store.ts";
import { openReedCase, reedInventory } from "../fixture.ts";
import { seedEvents } from "../seed.ts";
import { suggest, suggestWithLocalMock } from "../runtime.ts";
import { workspace } from "../workspace.ts";
import type { Event } from "../contracts.ts";
const dir = (t: TestContext) => {
  const d = mkdtempSync(join(tmpdir(), "reed-policy-"));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  return d;
};
function open() {
  const e = openReedCase(100);
  assert.equal(e.type, "open");
  return e;
}
test("strict artifacts, digest pin, scope subset and direct open admission", (t) => {
  const e = open(),
    b = e.authority!,
    p = b.policy,
    store = caseStore(dir(t), () => 1);
  for (const raw of [
    { ...p, network: true },
    { ...p, mode: "live" },
    { ...p, excluded: p.included },
    { ...p, validUntil: 0 },
    { ...p, operations: ["scan"] },
  ])
    assert.throws(() => decodePolicy(raw));
  assert.equal(
    policyDigest(decodePolicy(Object.fromEntries(Object.entries(p).reverse()))),
    b.digest,
  );
  const { authority, ...legacy } = e;
  const edited = { ...p, revision: p.revision + 1 };
  for (const value of [
    legacy,
    { ...e, authority: { ...b, digest: "0".repeat(64) } },
    { ...e, authority: { ...b, policy: edited, digest: policyDigest(edited) } },
    { ...e, scope: { ...e.scope, included: ["foreign"] } },
    { ...e, authority: { ...b, generation: "reused" } },
  ]) {
    assert.throws(() => reduce(undefined, { seq: 1, at: 1, event: value }));
    assert.throws(() => store.append(value as Event));
  }
  assert.equal(store.read(), undefined);
  assert.equal(admission(e, "execute", 2).allowed, false);
});
test("unbound historical journal is inspectable and erasable but cannot authorize new operations", (t) => {
  const d = dir(t),
    e = open();
  const { authority, ...legacy } = e;
  const entries = [legacy, reedInventory()].map((event, i) => ({ seq: i + 1, at: 1, event }));
  writeFileSync(join(d, "journal.json"), JSON.stringify(entries));
  const store = caseStore(d, () => 2);
  assert.deepEqual(store.read(), replay(entries));
  assert.throws(() => store.append(reedInventory()), /Missing engagement/);
  assert.throws(() => store.exportDraft(), /Missing engagement/);
  assert.throws(
    () => suggest(store.read()!, "question-generator", "reed-a", 2),
    /Missing engagement/,
  );
  const receipt = store.history().identity!;
  const seq = entries.length;
  const replacement = entries.map(entry => ({ ...entry, at: 2 }));
  writeFileSync(join(d, "journal.json"), JSON.stringify(replacement));
  assert.throws(() => store.erase(seq, receipt), /generation/);
  store.erase(seq, store.history().identity!);
  assert.deepEqual(readdirSync(d), []);
  store.append(e);
  store.append(reedInventory());
  assert.throws(() => store.erase(seq, receipt), /generation/);
  assert.throws(() => store.exportDraft(seq, receipt), /changed/);
  assert.throws(() => store.write([reedInventory()], seq, receipt), /generation/);
  assert.equal(store.read()?.seq, seq);
});
test("replay uses event time while live admission uses the current clock; copied decisions cannot cross cases", (t) => {
  let now = 1;
  const store = caseStore(dir(t), () => now),
    e = open();
  const fresh = () => {
    store.append(e);
    return store.append(reedInventory());
  };
  const a = fresh();
  const pa = store.append(suggest(a, "question-generator", "reed-a", now));
  const decision = {
    type: "review",
    context: decisionContext(pa),
    proposalId: pa.proposals[0].id,
    operator: "operator",
    verdict: "accept",
    reason: "Check disputed inventory",
  } as const;
  store.append(decision);
  now = 100;
  assert.equal(store.read()?.decisions.length, 1);
  assert.throws(() => store.exportDraft(), /outside active scope/);
  assert.throws(() => store.append(reedInventory()));
  store.erase();
  now = 2;
  const b = fresh();
  assert.notEqual(b.opened.authority?.generation, a.opened.authority?.generation);
  const pb = store.append(suggest(b, "question-generator", "reed-a", now));
  assert.equal(pb.seq, pa.seq);
  assert.throws(() => store.append(decision), /context/);
  assert.throws(() => store.erase(pb.seq, pa.opened.authority!.generation), /generation/);
  assert.equal(store.read()?.decisions.length, 0);
});
test("corrupt policy can be inspected and erased without replay; recovery receipt rejects changed journals", (t) => {
  const d = dir(t),
    store = caseStore(d, () => 1);
  store.append(open());
  assert.throws(() => store.eraseInvalid(undefined as unknown as string), /changed/);
  assert.ok(store.read());
  const f = join(d, "journal.json"),
    entries = JSON.parse(readFileSync(f, "utf8"));
  entries[0].event.authority.policy.source = "changed";
  writeFileSync(f, JSON.stringify(entries));
  assert.throws(() => store.read(), /digest/);
  assert.throws(() => store.append(reedInventory()));
  const info = store.recovery()!;
  assert.equal(info.status, "unreadable");
  writeFileSync(f, "{");
  assert.throws(() => store.eraseInvalid(info.token));
  store.eraseInvalid(store.recovery()!.token);
  assert.deepEqual(readdirSync(d), []);
});
test("intake-only engagement admits source records and denies provider, proposal, review and export paths", (t) => {
  const app = workspace(dir(t));
  const s = app.apply({ action: "open", revision: 0, profile: "intake" })!;
  const version = { session: s.session, revision: s.explorer.revision };
  assert.equal(
    app.preview({ ...version, request: { capability: "manual", subject: "paperworks" } }).allowed,
    true,
  );
  for (const capability of [
    "case-summariser",
    "pentest-ai",
    "save-draft",
    "operator-review",
    "execute",
  ])
    assert.equal(
      app.preview({ ...version, request: { capability, subject: "catalog-api" } }).allowed,
      false,
    );
  assert.throws(() => app.apply({ ...version, action: "export" }));
  assert.throws(() =>
    app.apply({
      ...version,
      action: "suggest",
      capability: "case-summariser",
      evidence: "reg-api",
    }),
  );
  const state = replay(seedEvents(1, "intake").map((event, i) => ({ seq: i + 1, at: 1, event })))!;
  let invoked = false;
  assert.throws(() =>
    suggestWithLocalMock(state, "case-summariser", "reg-api", 2, {
      propose() {
        invoked = true;
        throw new Error("provider invoked");
      },
    }),
  );
  assert.equal(invoked, false);
  assert.equal(app.snapshot()?.explorer.revision, s.explorer.revision);
  assert.deepEqual(app.snapshot()?.report.scope.excluded, ["paperworks"]);
});
