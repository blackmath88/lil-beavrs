import { readFileSync } from "node:fs";
import { Schema as S } from "effect";
import { requireAdmission } from "./engagement.ts";
import type { Case } from "./kernel.ts";
const Slot = S.Literals(["mock", "mock-backup"]);
const Config = S.Struct({
  schema: S.Literal("beaver-routing/v1"),
  preferred: Slot,
  fallback: S.Array(Slot),
});
export const defaultRoute = S.decodeUnknownSync(Config)(
  JSON.parse(readFileSync(new URL("./models/routing.json", import.meta.url), "utf8")),
  { onExcessProperty: "error" },
);
// Both named slots are local mock implementations. Configuration never constructs a connector.
export function routeMock<T>(
  state: Case,
  at: number,
  implementations: Partial<Record<typeof Slot.Type, T>>,
  config: unknown = defaultRoute,
): T {
  requireAdmission(state.opened, "reason", at);
  requireAdmission(state.opened, "propose", at);
  const policy = state.opened.authority?.policy;
  if (!policy?.providers.includes("mock") || policy.data.transfer !== "none")
    throw new Error("Provider destination denied");
  const route = S.decodeUnknownSync(Config)(config, { onExcessProperty: "error" });
  const slots = [route.preferred, ...route.fallback];
  if (new Set(slots).size !== slots.length) throw new Error("Duplicate model route");
  for (const id of slots) {
    if (Object.hasOwn(implementations, id) && implementations[id] !== undefined)
      return implementations[id]!;
  }
  throw new Error("No eligible local mock implementation available");
}
