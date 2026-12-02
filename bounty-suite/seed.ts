import { bindSyntheticPolicy } from "./engagement.ts";
import { readFileSync } from "node:fs";
import { adapters, parseRecording } from "./adapters.ts";
import type { Event } from "./contracts.ts";
export { adapters } from "./adapters.ts";

const recordings = {
  "generic-json": "register.json",
  manual: "note.json",
  "nmap-xml": "ports.xml",
  "oam-fqdn": "fqdn.json",
} as const;
export function fixtureImport(id: string): Extract<Event, { type: "import" }> {
  const known = adapters.find((adapter) => adapter.id === id);
  if (!known) throw new Error("Unknown offline adapter");
  const text = readFileSync(
    new URL("./specimens/" + recordings[known.id], import.meta.url),
    "utf8",
  );
  return parseRecording(
    known.id,
    text,
    known.id === "oam-fqdn"
      ? {
          evidence: "dns-catalog",
          observedAt: Date.UTC(2026, 10, 29, 18),
          source: "reed-namespace-register",
        }
      : undefined,
  );
}

export function seedEvents(
  now: number,
  profile: "workbench" | "intake" = "workbench",
): [Event, ...Event[]] {
  return [
    {
      type: "open",
      authority: bindSyntheticPolicy(profile),
      institution: "reed-institute",
      scope: {
        included: [
          "catalog-api",
          "public-catalog",
          "collections",
          "platform",
          "identity-hub",
          "catalog-store",
          "reference-assistant",
          "reference-mcp",
        ],
        excluded: ["paperworks"],
        expires: now + 7 * 24 * 60 * 60 * 1000,
      },
    },
    ...adapters.map((adapter) => fixtureImport(adapter.id)),
  ];
}
