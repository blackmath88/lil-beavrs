import { randomUUID, createHash } from "node:crypto";
import { requireAdmission } from "./engagement.ts";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { Schema } from "effect";
import { Entry, strict, Event } from "./contracts.ts";
import { reduce, replay, report } from "./kernel.ts";

// One dedicated private directory per case. All cooperating readers and writers take the same lock.
export function caseStore(directory: string, clock: () => number = Date.now) {
  const journal = join(directory, "journal.json");
  const draft = join(directory, "report.json");
  const staging = join(directory, "pending.json");
  const lock = join(directory, ".busy");
  function locked<A>(operation: () => A): A {
    mkdirSync(lock, { mode: 0o700 });
    try {
      return operation();
    } finally {
      rmdirSync(lock);
    }
  }
  function load() {
    if (!existsSync(journal)) return [];
    return Schema.decodeUnknownSync(Schema.Array(Entry))(
      JSON.parse(readFileSync(journal, "utf8")),
      strict,
    );
  }
  function identity(entries: ReadonlyArray<typeof Entry.Type>) {
    const first = entries[0]?.event;
    if (first?.type !== "open") return undefined;
    return first.authority?.generation ??
      "legacy-" + createHash("sha256").update(JSON.stringify(entries)).digest("hex");
  }
  function replace(path: string, data: unknown) {
    writeFileSync(staging, JSON.stringify(data, null, 2), { mode: 0o600, flush: true });
    renameSync(staging, path);
  }
  function write(events: readonly [Event, ...Event[]], expected?: number, generation?: string) {
    return locked(() => {
      const entries = [...load()];
      if (expected !== undefined && entries.length !== expected)
        throw new Error("Case revision changed");
      let state = replay(entries);
      if (generation !== undefined && generation !== identity(entries))
        throw new Error("Case generation changed");
      for (const requested of events) {
        if (requested.type === "open") Schema.decodeUnknownSync(Event)(requested, strict);
        const event =
          requested.type === "open" && requested.authority
            ? { ...requested, authority: { ...requested.authority, generation: randomUUID() } }
            : requested;
        const entry = { seq: entries.length + 1, at: clock(), event };
        state = reduce(state, entry);
        entries.push(entry);
      }
      rmSync(draft, { force: true });
      replace(journal, entries);
      return state!;
    });
  }
  function recoveryStatus() {
    if (!existsSync(journal)) return null;
    try {
      replay(load());
      return null;
    } catch {
      const bytes = readFileSync(journal);
      return {
        status: "unreadable" as const,
        bytes: bytes.length,
        token: createHash("sha256").update(bytes).digest("hex"),
      };
    }
  }
  function erasePayload() {
    for (const file of [draft, staging, journal]) rmSync(file, { force: true });
  }
  return {
    recovery: () => locked(recoveryStatus),
    eraseInvalid: (token: string) =>
      locked(() => {
        const retained = recoveryStatus();
        if (!retained || retained.token !== token) throw new Error("Retained case changed");
        erasePayload();
      }),
    read: () => locked(() => replay(load())),
    history: () =>
      locked(() => {
        const entries = load();
        return { state: replay(entries), entries, identity: identity(entries) };
      }),
    write,
    append: (event: Event) => write([event]),
    exportDraft: (expected?: number, generation?: string) =>
      locked(() => {
        const entries = load();
        const state = replay(entries);
        if (!state) throw new Error("No case");
        if (
          (expected !== undefined && state.seq !== expected) ||
          (generation !== undefined && identity(entries) !== generation)
        )
          throw new Error("Case changed");
        requireAdmission(state.opened, "export", clock());
        replace(draft, report(state));
        return draft;
      }),
    erase: (expected?: number, generation?: string) =>
      locked(() => {
        if (generation !== undefined && identity(load()) !== generation)
          throw new Error("Case generation changed");
        if (expected !== undefined && load().length !== expected)
          throw new Error("Case revision changed");
        erasePayload();
      }),
  };
}
