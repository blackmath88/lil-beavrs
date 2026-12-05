import { describe, it, expect } from "vitest";
import * as Effect from "effect/Effect";
import { readEvidence, FixtureEvidence } from "./Evidence.ts";
const read = (id:string) => Effect.runSync(readEvidence(id).pipe(Effect.provide(FixtureEvidence)));
describe("synthetic read-only capability",()=>{
  it("provides known fixture via a real Effect Layer",()=>{
    expect(read("case-a-note").status).toBe("found");
    expect(read("case-a-note").excerpt).toContain("not established");
  });
  it("denies unknown and inherited identifiers",()=>{
    expect(read("outside-case").status).toBe("unavailable");
    expect(read("constructor").status).toBe("unavailable");
  });
});
