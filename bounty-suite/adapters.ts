import { Schema as S } from "effect";
import {
  AdapterId,
  Category,
  Exposure,
  Hostname,
  Inventory,
  Name,
  Relation,
  Role,
  Timestamp,
  strict,
  type Event,
  type Reading,
} from "./contracts.ts";
import { recordedPorts } from "./nmap-recording.ts";

const Link = S.Struct({ kind: Relation, target: Name });
const AssetRecord = S.Struct({
  id: Name,
  subject: Name,
  category: Category,
  role: Role,
  recordedAt: Timestamp,
  note: S.String,
  link: S.optionalKey(Link),
  exposure: S.optionalKey(Exposure),
  hostname: S.optionalKey(Hostname),
});
const Generic = S.Struct({ format: S.Literal("reed-register/v1"), records: S.Array(AssetRecord) });
const Manual = S.Struct({ format: S.Literal("reed-note/v1"), observation: AssetRecord });
const Fqdn = S.Struct({ name: Hostname });
export const Receipt = S.Struct({ evidence: Name, observedAt: Timestamp, source: Name });
export type Receipt = typeof Receipt.Type;

type Id = typeof AdapterId.Type;
type Import = Extract<Event, { type: "import" }>;
export interface Adapter {
  id: Id;
  name: string;
  version: string;
  inputSchema: string;
  outputSchema: string;
  dataSource: string;
  provenance: string;
  mode: "offline";
  requiredAuthority: string;
  sideEffects: string;
  retention: string;
  limitations: string;
}
const shared = {
  version: "1.0.0",
  outputSchema: "fictional-inventory/v1",
  mode: "offline" as const,
  requiredAuthority: "Operator import into an active local case",
  sideEffects: "Parser returns an import event; caller decides whether to append.",
  retention: "The case journal retains normalized records until case deletion.",
};
export const adapters: Adapter[] = [
  {
    ...shared,
    id: "generic-json",
    name: "Asset register",
    inputSchema: "reed-register/v1",
    dataSource: "reed-service-register",
    provenance: "Register row ID and publisher capture time",
    limitations: "Explicit synthetic subject IDs; each record supports one optional relationship.",
  },
  {
    ...shared,
    id: "manual",
    name: "Manual observation",
    inputSchema: "reed-note/v1",
    dataSource: "reed-operator-note",
    provenance: "Operator-supplied note ID and recorded time",
    limitations:
      "An operator note is a source assertion; scope and ownership require separate verification.",
  },
  {
    ...shared,
    id: "oam-fqdn",
    name: "OAM FQDN",
    inputSchema: "OAM v0.15.1 FQDN.JSON()",
    dataSource: "reed-namespace-register",
    provenance:
      "Local receipt supplies source, evidence ID and capture time absent from FQDN.JSON().",
    limitations:
      "Single FQDN with a .reed.example name. Role remains unclassified. No Amass graph or Asset DB interchange.",
  },
  {
    ...shared,
    id: "nmap-xml",
    name: "Recorded port inventory",
    inputSchema: "Nmap XML 1.05 selected fields",
    dataSource: "reed-port-recording",
    provenance: "Host name, capture time, protocol and port identify the source row",
    limitations:
      "TCP/UDP inventory for one .reed.example name per host. Stylesheets, scripts, address data and fingerprints are ignored. Reachability has no vulnerability verdict.",
  },
];

function fromRecord(row: typeof AssetRecord.Type, adapter: Id): Reading {
  return {
    evidence: row.id,
    asset: row.subject,
    role: row.role,
    category: row.category,
    adapter,
    observedAt: row.recordedAt,
    note: row.note,
    dependency: row.link?.target ?? null,
    ...(row.link && { relation: row.link.kind }),
    ...(row.exposure && { exposure: row.exposure }),
    ...(row.hostname && { hostname: row.hostname }),
  };
}

export function parseRecording(id: Id, contents: string, receipt?: Receipt): Import {
  if (Buffer.byteLength(contents) > 256 * 1024) throw new Error("Recording exceeds 256 KiB");
  const adapter = adapters.find((item) => item.id === id);
  if (!adapter) throw new Error("Unknown offline adapter");
  let rows: Reading[];
  let source = adapter.dataSource;
  switch (id) {
    case "generic-json":
      rows = S.decodeUnknownSync(Generic)(JSON.parse(contents), strict).records.map((row) =>
        fromRecord(row, id),
      );
      break;
    case "manual":
      rows = [
        fromRecord(S.decodeUnknownSync(Manual)(JSON.parse(contents), strict).observation, id),
      ];
      break;
    case "oam-fqdn": {
      const { name } = S.decodeUnknownSync(Fqdn)(JSON.parse(contents), strict);
      const details = S.decodeUnknownSync(Receipt)(receipt, strict);
      source = details.source;
      rows = [
        {
          evidence: details.evidence,
          asset: name.split(".")[0],
          role: "unclassified",
          observedAt: details.observedAt,
          note: "The recorded OAM asset identifies this fully qualified domain name.",
          hostname: name,
          dependency: null,
          adapter: id,
        },
      ];
      break;
    }
    case "nmap-xml":
      rows = recordedPorts(contents);
      break;
  }
  const inventory = S.decodeUnknownSync(Inventory)(
    { format: "fictional-inventory/v1", source, rows },
    strict,
  );
  return { type: "import", inventory };
}
