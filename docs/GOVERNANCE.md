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

## Operator guide and migration

Choose Standard investigation or Recorded intake only when opening the synthetic workbench. The intake engagement admits the same observation fixtures and denies semantic proposals, provider selection, operator reviews and draft export. In **Authority**, inspect the effective expiry, allowed classes, scope, digest, retention and destinations. Select a capability and subject for a read-only backend preview. Even an allowed scope preview still requires valid evidence, a supported operation and a current revision when submitted.

For the CLI, run `npm run case -- inspect` and copy its `reviewToken` before each `review TOKEN ID accept|reject OPERATOR REASON` command. The token binds the inspection to a generation and sequence; re-inspect after a change. It is a concurrency token visible to the local user. The store allocates a new generation at creation even if a caller reuses an old open event.

Existing unbound journals stay available for read-only local inspection and erasure. There is no in-place upgrade or blanket authorization. To work under a new policy, the operator explicitly deletes the old case after deciding its retention and opens a fresh synthetic case. CLI and browser directories are independent. If a journal cannot be validated, the recovery inspector reports its byte count and an ephemeral content digest. The browser can erase precisely that unreadable journal. A changed or newly valid journal invalidates the recovery receipt. The CLI's local delete command also works without replay. Erasure covers the managed journal, staging file and report. Prior copies, terminal output, snapshots and backups are outside that boundary.

## Validation and handoff

Run the following in `bounty-suite/` with Node 24.12+ and installed dependencies.

```sh
npm run typecheck
npm test
npm run demo
npm run test:browser
```

The independent read-only review identified missing direct-open admission and a CLI review command that could approve a newly seeded proposal with a reused ID. Both received fixes and regression coverage. Generation issuance now belongs to the store. Ordinary runtime calls use the registered mock; explicitly named in-process test seams still require trusted JavaScript. The workbench retains its loopback/Host/Origin boundary. No OS sandbox, signing service, network testing or external inference was added.

The approved revision digests are packaged with the application. Their reproducibility supports integrity checks against accidental or untrusted input. An operator controlling the executable or raw journal can replace both data and checks. The runtime uses the host clock. Expiry prevents new authority-dependent operations; retained evidence is erased by operator action. The preview reports permission for a class and subject; the reducer evaluates the actual proposal and evidence at commit time.

Next session: review the pinned policy publication process and local multi-user identity requirements before adding any identity or provider connector. Keep policy renewal explicit; design a separate migration event and stale-proposal rules before preserving cases across revisions.

Final verification on Node 25.8.2 passed typecheck, all 28 automated tests, the demo and the Chrome workflow at desktop and mobile sizes. Chrome exercised the standard and intake-only engagements, the excluded-subject preview, case review and replay, and deletion of an unreadable journal. It recorded zero off-origin requests or page exceptions. The recovery path also rejects an absent receipt from direct JavaScript callers. No lesson or deployment changes appeared in the diff against main.

[Governance tests](../bounty-suite/test/governance.test.ts) · [Routing tests](../bounty-suite/test/routing.test.ts) · [CLI generation checks](../bounty-suite/test/cli.test.ts) · [Browser workflow](../bounty-suite/scripts/browser.mjs)
