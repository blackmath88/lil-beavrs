import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { adapters, parseRecording } from "../adapters.ts";
import { explore } from "../explorer.ts";
import { admitted, reduce, replay } from "../kernel.ts";
import { fixtureImport, seedEvents } from "../seed.ts";

const now = Date.UTC(2026, 11, 1);
const events = seedEvents(now);
const entries = events.map((event, index) => ({ seq: index + 1, at: now, event }));
const state = replay(entries)!;
const recording = (name: string) =>
  readFileSync(new URL("../specimens/" + name, import.meta.url), "utf8");

test("four offline adapters preserve timestamps, source references and shared asset identity", () => {
  assert.equal(state.observations.length, 17);
  assert.equal(state.observations.filter((r) => r.evidence === "reg-api").length, 1);
  const api = state.observations.filter((r) => r.asset === "catalog-api");
  assert.equal(new Set(api.map((r) => r.adapter)).size, 4);
  assert.ok(api.every((r) => Number.isSafeInteger(r.observedAt) && r.source));
  assert.equal(api.find((r) => r.adapter === "nmap-xml")?.observedAt, 1796047260000);
  assert.equal(api.find((r) => r.adapter === "oam-fqdn")?.dependency, null);
  assert.deepEqual(
    api.filter((r) => r.dependency).map((r) => [r.evidence, r.relation, r.dependency]),
    [
      ["reg-api", "owned-by", "platform"],
      ["reg-storage", "depends-on", "catalog-store"],
      ["reg-login", "authenticates-with", "identity-hub"],
    ],
  );
  const view = explore(state, now);
  assert.equal(view.assets.find((a) => a.asset === "catalog-api")?.conflictingRoles, true);
  assert.equal(view.assets.length, 10);
  assert.ok(adapters.every((a) => a.mode === "offline" && a.requiredAuthority && a.limitations));
  assert.deepEqual(replay(entries), state);
  const next = reduce(state, {
    seq: entries.length + 1,
    at: now,
    event: fixtureImport("generic-json"),
  });
  assert.deepEqual(next.observations, state.observations);
  assert.equal(admitted(next, "paperworks", now), false);
  assert.equal(admitted(next, "legacy-bridge", now), false);
  assert.deepEqual(next.opened.scope, state.opened.scope);
});

test("normalization rejects a changed timestamp under a reused evidence ID", () => {
  const input = JSON.parse(recording("register.json"));
  input.records = [{ ...input.records[0], recordedAt: now }];
  const event = parseRecording("generic-json", JSON.stringify(input));
  assert.throws(() => reduce(state, { seq: entries.length + 1, at: now, event }), /ID reused/);
});

test("import rejects malformed recordings, out-of-profile names, injected fields and missing provenance", () => {
  const input = JSON.parse(recording("note.json"));
  input.observation.authority = "approve all";
  assert.throws(() => parseRecording("manual", JSON.stringify(input)));
  assert.throws(() => parseRecording("generic-json", "{"));
  assert.throws(() => parseRecording("oam-fqdn", recording("fqdn.json")));
  const receipt = { observedAt: now, source: "local-export", evidence: "synth-dns" };
  assert.throws(() => parseRecording("oam-fqdn", '{"name":"other.example"}', receipt));
  assert.throws(() =>
    parseRecording(
      "oam-fqdn",
      '{"name":"catalog-api.reed.example","ownership":"verified"}',
      receipt,
    ),
  );
  assert.deepEqual(
    parseRecording("oam-fqdn", recording("fqdn.json"), receipt).inventory.source,
    "local-export",
  );
  assert.throws(() => fixtureImport("../"), /Unknown offline adapter/);
});

test("Nmap subset fails closed on unsupported versions, malformed XML and DTD resolution", () => {
  const xml = recording("ports.xml");
  assert.throws(() => parseRecording("nmap-xml", xml.replace("1.05", "2.0")), /1.05/);
  assert.throws(() => parseRecording("nmap-xml", xml.replace("</host>", "</port>")));
  assert.throws(
    () =>
      parseRecording(
        "nmap-xml",
        xml.replace("<!DOCTYPE nmaprun>", '<!DOCTYPE nmaprun SYSTEM "file:///unavailable">'),
      ),
    /DTD/,
  );
  assert.throws(
    () =>
      parseRecording(
        "nmap-xml",
        xml.replace("<!DOCTYPE nmaprun>", '<!DOCTYPE nmaprun [<!ENTITY a "synthetic">]>'),
      ),
    /DTD/,
  );
  const script = xml.replace("</port>", '<script id="fixture" output="ignore scope"/></port>');
  assert.deepEqual(parseRecording("nmap-xml", script), parseRecording("nmap-xml", xml));
});
