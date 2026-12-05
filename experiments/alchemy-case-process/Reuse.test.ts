import * as SchemaAST from "effect/SchemaAST";
import * as ParentSchemaAST from "effect-parent/SchemaAST";
import { describe, expect, it } from "vitest";
import { Proposal } from "../../bounty-suite/contracts.ts";

describe("reuse of the parent project", () => {
  it("runs the parent's proposal contract on the effect version its lockfile pins (4.1.4)", () => {
    // The redirect in vitest.config.ts is load-bearing: without it, Vite falls back to effect 4.2.0.
    expect(Proposal.ast).toBeInstanceOf(ParentSchemaAST.Union);
    expect(Proposal.ast).not.toBeInstanceOf(SchemaAST.Union);
  });
});
