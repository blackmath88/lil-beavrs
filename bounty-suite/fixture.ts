import { bindSyntheticPolicy } from "./engagement.ts";
import { readFileSync } from "node:fs";
import { Effect } from "effect";
import { importInventory } from "./capabilities.ts";
import type { Event } from "./contracts.ts";

export function openReedCase(expires: number): Event {
  return {
    type: "open",
    authority: bindSyntheticPolicy("lesson"),
    institution: "reed-institute",
    scope: { included: ["bookroom"], excluded: ["paperworks"], expires },
  };
}

export function reedInventory() {
  const raw = JSON.parse(readFileSync(new URL("./fixture.json", import.meta.url), "utf8"));
  return Effect.runSync(importInventory(raw));
}
