import assert from "node:assert/strict";
import { test } from "node:test";
import { routeMock } from "../routing.ts";
import { reduce } from "../kernel.ts";
import { openReedCase } from "../fixture.ts";
import { bindSyntheticPolicy } from "../engagement.ts";

test("route selection admits only eligible local mock destinations before any fallback", () => {
  const open = openReedCase(100);
  const state = reduce(undefined, { seq: 1, at: 1, event: open });
  const stub = () => "local";
  const route = { schema: "beaver-routing/v1", preferred: "mock", fallback: ["mock-backup"] };
  assert.equal(routeMock(state, 1, { mock: stub }), stub);
  assert.equal(routeMock(state, 1, { "mock-backup": stub }, route), stub);
  assert.throws(() => routeMock(state, 1, { "mock-backup": stub }));
  assert.throws(() => routeMock(state, 1, { mock: stub }, { ...route, fallback: ["external"] }));
  assert.throws(() => routeMock(state, 101, { mock: stub }));
  const binding = bindSyntheticPolicy("intake");
  const intake = reduce(undefined, {
    seq: 1,
    at: 1,
    event: {
      ...open,
      scope: { included: ["catalog-api"], excluded: ["paperworks"], expires: 100 },
      authority: binding,
    },
  });
  assert.throws(() => routeMock(intake, 1, { "mock-backup": stub }, route), /prohibited/);
});
