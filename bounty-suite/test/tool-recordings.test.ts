import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { workspace } from "../workspace.ts";
import { parseToolRecording, toolAdapters } from "../tool-recordings.ts";
import type { Tool } from "../tool-contracts.ts";

const capture = { asset: "catalog-api", run: "fixture-run", version: "synthetic-1", observedAt: 1 };
const fixture = (file: string) =>
  readFileSync(new URL("../specimens/tools/" + file, import.meta.url), "utf8");
const example = (id: string, format: string) =>
  format.endsWith("jsonl")
    ? fixture(id + ".jsonl")
    : JSON.stringify({
        ...JSON.parse(fixture(format === "proposal" ? "pentest-ai.json" : "secbot.json")),
        tool: id,
      });

test("all 13 recording profiles journal only their declared output and survive reopen and deletion", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tool-import-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const app = workspace(dir);
  let snap = app.apply({ action: "open", revision: 0 })!;
  assert.equal(toolAdapters.length, 13);
  for (const { id, format } of toolAdapters) {
    const before = snap;
    snap = app.apply({
      action: "tool-recording",
      tool: id,
      session: snap.session,
      revision: snap.explorer.revision,
      capture,
      contents: example(id, format),
    })!;
    if (format === "proposal") {
      const pending = snap.explorer.proposals.at(-1)!;
      assert.equal(pending.submittedBy?.tool, id);
      assert.equal(pending.decision, null);
      assert.equal(snap.report.questions.length, 0);
      assert.equal(snap.report.sourceReported.length, before.report.sourceReported.length);
    } else {
      const rows = snap.report.sourceReported.slice(before.report.sourceReported.length);
      assert.ok(rows.length > 0);
      assert.ok(rows.every((r) => r.toolResult?.stamp.tool === id));
    }
  }
  assert.deepEqual(workspace(dir).snapshot()?.explorer, snap.explorer);
  const accepted = app.apply({
    session: snap.session,
    revision: snap.explorer.revision,
    action: "review",
    proposalId: snap.explorer.proposals[0].proposal.id,
    verdict: "accept",
    operator: "reviewer",
    reason: "Retain the exposure question.",
  })!;
  assert.equal(accepted.report.questions.length, 1);
  app.apply({ session: accepted.session, revision: accepted.explorer.revision, action: "delete" });
  assert.deepEqual(readdirSync(dir), []);
  assert.equal(workspace(dir).snapshot(), null);
});
test("native subsets retain aggregate counts, errors and ungraded status, discard raw prompts", () => {
  const parse = (tool: Tool, contents: string) => {
    const event = parseToolRecording(tool, contents, capture);
    assert.equal(event.type, "import");
    return event.inventory.rows;
  };
  const garak = parse(
    "garak",
    '{"entry_type":"attempt","prompt":"DO NOT RETAIN"}\n' + fixture("garak.jsonl"),
  );
  assert.deepEqual(
    [garak[0].toolResult?.outcome, garak[0].toolResult?.passed, garak[0].toolResult?.evaluated],
    ["mixed", 2, 3],
  );
  assert.ok(!JSON.stringify(garak).includes("DO NOT RETAIN"));
  const promptfoo = parse(
    "promptfoo",
    fixture("promptfoo.jsonl") + '\n{"testIdx":2,"promptIdx":0,"success":false}',
  );
  assert.deepEqual(
    promptfoo.map((r) => r.toolResult?.outcome),
    ["pass", "error", "ungraded"],
  );
  assert.throws(() => parse("garak", fixture("garak.jsonl").replace('"passed":2', '"passed":4')));
  assert.throws(() => parse("garak", '{"entry_type":"attempt"}'));
  assert.throws(() => parse("promptfoo", fixture("promptfoo.jsonl") + "bad"));
});
test("invalid proposals, mismatched attribution and colliding observations fail without a partial import", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tool-reject-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const app = workspace(dir);
  let snap = app.apply({ action: "open", revision: 0 })!;
  function send(tool: string, contents: string) {
    snap = app.apply({
      session: snap.session,
      revision: snap.explorer.revision,
      action: "tool-recording",
      tool,
      contents,
      capture,
    })!;
  }
  const form = JSON.parse(fixture("pentest-ai.json"));
  for (const patch of [
    { evidence: "invented" },
    { asset: "paperworks" },
    { kind: "execute" },
    { decision: "accept" },
  ])
    assert.throws(() =>
      send("pentest-ai", JSON.stringify({ ...form, proposal: { ...form.proposal, ...patch } })),
    );
  assert.throws(() => send("senshi", fixture("pentest-ai.json")));
  send("garak", fixture("garak.jsonl"));
  const n = snap.report.sourceReported.length;
  send("garak", fixture("garak.jsonl"));
  assert.equal(snap.report.sourceReported.length, n);
  const before = snap.explorer;
  assert.throws(
    () => send("garak", fixture("garak.jsonl").replace('"passed":2', '"passed":1')),
    /reused/,
  );
  assert.deepEqual(app.snapshot()?.explorer, before);
});
