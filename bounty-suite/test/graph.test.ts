import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { workspace } from "../workspace.ts";
import { elementsFor } from "../web/graph.ts";

test("all graph lenses and neighbourhoods derive their nodes and edges from retained records", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "reed-lens-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const snap = workspace(dir).apply({ action: "open", revision: 0 })!;
  const elements = (
    lens: Parameters<typeof elementsFor>[1],
    scope = "all",
    focus = false,
    until = Infinity,
  ) => elementsFor(snap, lens, "catalog-api", scope, focus, until);
  const ownership = elements("Organisation").filter((e) => e.data.source);
  assert.ok(ownership.length);
  for (const edge of ownership)
    assert.ok(
      snap.report.sourceReported.some(
        (r) =>
          r.evidence === edge.data.evidence &&
          r.relation === "owned-by" &&
          edge.data.target === "asset:" + r.dependency,
      ),
    );
  assert.deepEqual(
    elements("Scope", "excluded").map((e) => e.data.id),
    ["asset:paperworks"],
  );
  assert.deepEqual(elements("History", "all", false, 0), []);
  const first = Math.min(...snap.report.sourceReported.map((r) => r.observedAt!));
  assert.deepEqual(
    elements("History", "all", false, first).map((e) => e.data.id),
    ["asset:catalog-api"],
  );
  assert.equal(
    elements("Evidence").filter((e) => e.data.source).length,
    snap.report.sourceReported.length,
  );
  assert.ok(elements("Technology", "all", true).length < elements("Technology").length);
  assert.ok(elements("Evidence").some((e) => e.data.publisher === "reed-namespace-register"));
});
