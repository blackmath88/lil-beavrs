import assert from "node:assert/strict";
import { get } from "node:http";
import { once } from "node:events";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { AddressInfo } from "node:net";
import { serve } from "../server.ts";
import type { Snapshot } from "../workspace.ts";

test("loopback case API rejects foreign origins, stale reviews and unknown actions; erasure survives reopen", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "beaver-api-"));
  const server = serve(dir, 0);
  await once(server, "listening");
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    rmSync(dir, { recursive: true, force: true });
  });
  const origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port,
    url = origin + "/api/case";
  const post = (body: unknown, from = origin) =>
    fetch(url, {
      method: "POST",
      headers: { origin: from, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  assert.equal((await fetch(url)).headers.get("cache-control"), "no-store");
  assert.equal(
    (await post({ action: "open", revision: 0 }, "http://elsewhere.invalid")).status,
    403,
  );
  const foreignHost = await new Promise((resolve) =>
    get(url, { headers: { host: "elsewhere.invalid" } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }),
  );
  assert.equal(foreignHost, 403);
  const initial: Snapshot = await (await post({ action: "open", revision: 0 })).json();
  let version = { session: initial.session, revision: initial.explorer.revision };
  for (const invalid of [
    { action: "scan" },
    { action: "suggest", capability: "shell", evidence: "reg-api" },
    { action: "suggest", capability: "case-summariser", evidence: "reg-vendor" },
    { action: "open", revision: 0 },
  ]) {
    assert.equal((await post({ ...version, ...invalid })).status, 400);
  }
  const receipt = {
    ...version,
    action: "recording",
    adapter: "manual",
    contents: JSON.stringify({
      format: "reed-note/v1",
      observation: {
        id: "follow-up",
        subject: "catalog-api",
        category: "interface",
        role: "api",
        note: "Synthetic follow-up entry.",
        recordedAt: 10,
      },
    }),
  };
  const after: Snapshot = await (await post(receipt)).json();
  assert.equal(after.report.sourceReported.length, 18);
  assert.equal((await post(receipt)).status, 400);
  version.revision = after.explorer.revision;
  const pending: Snapshot = await (
    await post({
      ...version,
      action: "suggest",
      capability: "question-generator",
      evidence: "note-api",
    })
  ).json();
  assert.equal(pending.report.questions.length, 0);
  version.revision = pending.explorer.revision;
  const review = {
    ...version,
    action: "review",
    operator: "test-operator",
    reason: "Compare the cited registers.",
    verdict: "accept",
    proposalId: pending.explorer.proposals[0].proposal.id,
  };
  const reviewed: Snapshot = await (await post(review)).json();
  assert.equal(reviewed.report.questions[0].topic, "confirm-exposure");
  assert.equal((await post(review)).status, 400);
  version.revision = reviewed.explorer.revision;
  assert.equal((await post({ ...version, action: "export" })).status, 200);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, "report.json"), "utf8")), reviewed.report);
  assert.equal(await (await post({ ...version, action: "delete" })).json(), null);
  assert.deepEqual(readdirSync(dir), []);
  assert.equal(await (await fetch(url)).json(), null);
  const fresh: Snapshot = await (await post({ action: "open", revision: 0 })).json();
  assert.equal(
    (await post({ action: "delete", session: initial.session, revision: fresh.explorer.revision }))
      .status,
    400,
  );
});
