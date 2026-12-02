import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("operator workflow reopens evidence, keeps review separate and deletes the exported draft", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "reed-operator-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL("../cli.ts", import.meta.url));
  const invoke = (...args: string[]) =>
    spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
  function run(...args: string[]) {
    const result = invoke(...args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }

  assert.match(invoke("inspect").stderr, /Run init/);
  run("init");
  run("import");
  run("propose", "question", "reed-b");
  run("propose", "classify", "reed-a");
  const snapshot = JSON.parse(run("inspect"));
  assert.deepEqual(
    snapshot.assets.map((a: { scope: string }) => a.scope),
    ["included", "excluded", "unknown"],
  );
  assert.equal(snapshot.assets[0].conflictingRoles, true);
  assert.deepEqual(snapshot.sourceReportedRelationships, [
    {
      from: "bookroom",
      dependency: "paperworks",
      source: "reed-institute-register",
      evidence: "reed-a",
    },
  ]);
  assert.equal(snapshot.questions.length, 0);
  assert.equal(snapshot.proposals[0].decision, null);
  assert.notEqual(invoke("review", "q-reed-b", "accept", "operator").status, 0);
  run("review", snapshot.reviewToken, "q-reed-b", "accept", "operator", "Confirm disputed role");
  assert.notEqual(
    invoke("review", snapshot.reviewToken, "c-reed-a", "reject", "operator", "stale").status,
    0,
  );
  run(
    "review",
    JSON.parse(run("inspect")).reviewToken,
    "c-reed-a",
    "reject",
    "operator",
    "Await clarification",
  );
  const replay = JSON.parse(run("replay"));
  assert.equal(replay.questions[0].evidence, "reed-b");
  assert.deepEqual(replay.inferred, []);
  const { draft } = JSON.parse(run("export"));
  assert.deepEqual(JSON.parse(readFileSync(draft, "utf8")), replay);
  run("import");
  assert.equal(existsSync(draft), false);
  run("export");
  const directory = join(cwd, ".reed-case");
  writeFileSync(join(directory, "journal.json"), "interrupted");
  assert.notEqual(invoke("replay").status, 0);
  run("delete");
  assert.deepEqual(readdirSync(directory), []);
  run("init");
  assert.equal(JSON.parse(run("replay")).revision, 1);
  run("import");
  run("propose", "question", "reed-b");
  run("propose", "classify", "reed-a");
  assert.equal(JSON.parse(run("replay")).revision, snapshot.revision);
  assert.match(
    invoke("review", snapshot.reviewToken, "q-reed-b", "accept", "operator", "stale generation")
      .stderr,
    /Stale review token/,
  );
});
