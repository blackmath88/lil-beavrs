import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Schema as S } from "effect";

export const Subject = S.String.check(S.isPattern(/^[a-z][a-z0-9-]{0,63}$/));
const Epoch = S.Int.check(S.isBetween({ minimum: 0, maximum: 8640000000000000 }));
const Operation = S.Literals(["import", "reason", "propose", "review", "export"]);
export const Policy = S.Struct({
  schema: S.Literal("beaver-engagement/v1"),
  id: Subject,
  institution: Subject,
  revision: S.Int.check(S.isGreaterThan(0)),
  status: S.Literals(["authorized", "suspended"]),
  source: Subject,
  validFrom: Epoch,
  validUntil: Epoch,
  included: S.Array(Subject),
  excluded: S.Array(Subject),
  operations: S.Array(Operation),
  mode: S.Literal("offline-synthetic"),
  data: S.Struct({ classification: S.Literal("synthetic"), transfer: S.Literal("none") }),
  retention: S.Struct({ unit: S.Literal("whole-case"), until: S.Literal("operator-erasure") }),
  providers: S.Array(S.Literal("mock")),
});
export type Policy = typeof Policy.Type;
const Digest = S.String.check(S.isPattern(/^[a-f0-9]{64}$/));
const Generation = S.String.check(
  S.isPattern(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/),
);
export const Binding = S.Struct({ policy: Policy, digest: Digest, generation: Generation });
export const DecisionContext = S.Struct({
  generation: Generation,
  digest: Digest,
  revision: S.Int,
});
export type Binding = typeof Binding.Type;
export function decodePolicy(raw: unknown) {
  const p = S.decodeUnknownSync(Policy)(raw, { onExcessProperty: "error" });
  if (
    !p.included.length ||
    p.validUntil <= p.validFrom ||
    p.included.some((s) => p.excluded.includes(s)) ||
    [p.included, p.excluded, p.operations, p.providers].some((s) => new Set(s).size !== s.length)
  )
    throw new Error("Contradictory engagement policy");
  return p;
}
// Strict decoding rebuilds fields in schema order. Sort object keys for independent canonicalization.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object")
    return (
      "{" +
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => JSON.stringify(k) + ":" + canonical(v))
        .join(",") +
      "}"
    );
  return JSON.stringify(value);
}
export function policyDigest(policy: Policy) {
  return createHash("sha256").update(canonical(policy)).digest("hex");
}
const published = {
  intake: "f044ef5ec33ee46bf4498eaf32b71498294191830d82d4d28c074ea552f5d629",
  lesson: "e568acdd8d0854c8395f20feb9a04a9420aec16940b8e6c4dcb5282bd17c0f0a",
  workbench: "34cfc9dc5614c3a9113e58095f8c3e8a4ea7b6438ad12fa1a7c5f96f0dae9d21",
} as const;
export function bindSyntheticPolicy(profile: keyof typeof published): Binding {
  if (!Object.hasOwn(published, profile)) throw new Error("Unknown synthetic engagement");
  const policy = decodePolicy(
    JSON.parse(readFileSync(new URL("./engagement/" + profile + ".json", import.meta.url), "utf8")),
  );
  const binding = { policy, digest: policyDigest(policy), generation: randomUUID() };
  if (binding.digest !== published[profile]) throw new Error("Unrecognized engagement revision");
  return binding;
}

type Open = {
  institution: string;
  scope: { included: readonly string[]; excluded: readonly string[]; expires: number };
  authority?: Binding;
};
export function admission(
  open: Open,
  operation: string,
  at: number,
  subject?: string,
): { allowed: boolean; reason: string } {
  const deny = (reason: string) => ({ allowed: false, reason });
  if (operation === "inspect" || operation === "erase")
    return { allowed: true, reason: "Local retention access" };
  const binding = open.authority;
  if (!binding) return deny("Missing engagement policy; inspect or erase this legacy case");
  const p = binding.policy;
  if (
    !Object.values(published).some((d) => d === binding.digest) ||
    policyDigest(p) !== binding.digest
  )
    return deny("Untrusted policy digest");
  if (
    p.institution !== open.institution ||
    open.scope.included.some((s) => !p.included.includes(s)) ||
    p.excluded.some((s) => !open.scope.excluded.includes(s)) ||
    open.scope.expires > p.validUntil
  )
    return deny("Case scope exceeds engagement");
  if (
    p.status !== "authorized" ||
    !Number.isSafeInteger(at) ||
    at < p.validFrom ||
    at >= Math.min(p.validUntil, open.scope.expires)
  )
    return deny("Operation outside active scope or engagement validity");
  if (operation !== "open" && !p.operations.some((o) => o === operation))
    return deny("Unsupported or prohibited operation");
  if (subject && (!open.scope.included.includes(subject) || open.scope.excluded.includes(subject)))
    return deny("Subject outside active scope");
  return { allowed: true, reason: "Permitted by bound offline engagement" };
}
export function requireAdmission(open: Open, operation: string, at: number, subject?: string) {
  const result = admission(open, operation, at, subject);
  if (!result.allowed) throw new Error(result.reason);
}
export function decisionContext(state: { opened: Open; seq: number }) {
  const binding = state.opened.authority;
  if (!binding) throw new Error("Missing engagement policy");
  return { generation: binding.generation, digest: binding.digest, revision: state.seq };
}
