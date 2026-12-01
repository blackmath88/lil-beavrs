# P3.5 governance

## Baseline at dfb1ec0

On Node 25.8.2, typecheck, 22 tests, the CLI demo and Chrome verification passed on the merged main revision. Chrome reported zero off-origin requests.

| Entry point | Baseline authority boundary | Gap |
| --- | --- | --- |
| CLI init/import/propose/review/export/delete and demo | Local operator and directory lock | Scope was supplied by the open event. Export and legacy reasoners lacked engagement-level admission. |
| Loopback GET and POST, including file uploads and external proposal intake | Exact Host/Origin, strict commands, session and sequence | Session identified the server process. Direct store callers could skip the HTTP checks. |
| Inventory parsers and tool recording adapters | Pure format checks, literal notes, no execution | Parser success alone did not establish admission. |
| Reasoning runtimes | Bounded projection and output checks | Injected providers had no explicit destination or routing policy. |
| Reducer, replay and store | Sequence, timestamp, scope, evidence and final decision rules | There was no independent policy revision, cross-generation decision binding or distinction between legacy replay and live mutation. |

The threat model covers misleading evidence, hostile proposals, stale decisions, cross-case references, changed policies and accidental disclosure. A local process with filesystem or shell access can rewrite files or act independently of the application. Local attribution and digests do not authenticate a human or establish external consent.

## Binding and command admission

A governed open event embeds a strictly decoded synthetic policy, its SHA-256 canonical JSON digest and a fresh generation UUID. Approved artifact digests are pinned in the application. Each case scope may narrow the artifact. An edit requires a new reviewed revision and explicit reseeding. The reducer offers no revision-changing event. Policy and scope expiry both apply.

Imports may retain source assertions outside the declared subjects. Reasoning and semantic acceptance check included subjects and cited evidence. Proposals and final reviews carry the generation, digest and expected case sequence. The reducer checks these at the recorded transition time. The store checks new operations at its current clock and serializes journal changes under its existing lock. Replaying an old journal is an inspection operation; a legacy open without a binding cannot authorize a new write or saved report.

## Host and provider readiness

The three portable workflows in `skills/` are repository instructions. Codex, Claude Code and Mistral Vibe may read these files without a host installer. The kernel's `models/routing.json` selects a compiled local mock slot separately from engagement admission. An explicit backup slot may serve a missing implementation only after eligibility checks. No API credentials, external connectors or inference calls are implemented. Any future API integration requires separate entitlement, terms, destination and data-handling review; a coding subscription confers no application API authority.

The internal registry and strict preview request are the read-only contract for a future MCP interface. A later host must reuse session/revision checks and the existing mutation path. P3.5 exposes no remote MCP transport.
