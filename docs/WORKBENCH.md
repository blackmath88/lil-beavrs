# Investigation workbench

## Checkpoint A · kernel baseline

The workbench branches from P0 commit `1a02594` on the unmerged draft PR #1. Main at `4f21c08` contained the build plan. The locked install, TypeScript check, all seven tests and offline demo passed on Node 25.8.2 before extension.

```mermaid
flowchart LR
    Fixture --> Adapter[Effect schema adapter]
    Adapter --> Reduce[Validate and reduce]
    Review[Operator decision] --> Reduce
    Provider[Bounded reasoning proposal] --> Reduce
    Reduce --> Journal[Local case journal]
    Journal --> Replay[Same reducer on reopen]
    Replay --> Explorer
    Replay --> Report
```

The existing file store serializes operations with a case-directory lock. Sequence numbers and recorded event times drive replay. The reducer verifies expiry, included subjects, evidence and proposal support at write time and again on acceptance. Imported rows may mention excluded or unknown assets. Acceptance cannot grant scope. Erasure removes the journal, draft and staging file. P0 shipped a terminal projection, three roles and two fixture providers; it had no browser, timestamped source observations or multi-format registry.

## Checkpoint B · local institution explorer

The browser consumes a read-only journal projection through a loopback-only HTTP server. Foldkit renders navigation; Cytoscape renders the graph. Scope, evidence, review and action admission remain server-side. A Chrome smoke check opened the original P0 fixture, mounted the graph and traced its relationship to the inspector. The local package built and typechecked, and all six original kernel tests passed.

## Checkpoint C · recorded imports

The workbench opens one atomic batch through the P0 store and reducer. Four adapters normalize the bundled recordings into 17 distinct observations and ten shared asset identifiers. Four adapter tests passed, including duplicate timestamps, explicit exclusions, strict source decoding and XML DTD rejection. Capability metadata is available in the browser. The inspected upstream versions and serialization limits are in [the compatibility matrix](WORKBENCH-COMPATIBILITY.md).

## Checkpoint D · bounded case assistant

Six capability contracts reuse the proposal union and independent reducer. The UI queues a proposal for a specific evidence record. The operator can accept or reject it with a reason. Pending and rejected statements stay outside reviewed claims. All six targeted runtime tests passed, including hostile provider outputs, scope expiry, reference limits and a two-item question relevance rubric. The default provider is deterministic and local.

## Checkpoint E · replay, report and erasure

A single trusted local operator can import a synthetic recording, inspect its provenance, request a structured interpretation and record a decision with a reason. The browser rebuilds the same case after reload. The report includes its objective, declared scope and expiry, publishers, inventory, accepted claims with citations, unresolved questions, limitations and reconciliation suggestions for accepted contradictions. Export writes the deletable managed draft.

```mermaid
flowchart LR
  File[Local synthetic recording] --> Parse[Versioned adapter registry]
  Parse --> Import[Normalized import]
  UI[Foldkit navigation and Cytoscape explorer] --> API[Loopback case commands]
  API --> Parse
  API --> Projection[Bounded scoped evidence]
  Projection --> Mock[Deterministic reasoning provider]
  Mock --> Proposal[Strict typed proposal]
  Import --> Kernel[Effect schemas and pure case reducer]
  Proposal --> Kernel
  API --> Decision[Explicit operator review]
  Decision --> Kernel
  Kernel --> Journal[Private file journal]
  Journal --> Replay[Replay and validate]
  Replay --> UI
  Replay --> Draft[Evidence-linked report draft]
  Erase[Delete case] --> Journal
  Erase --> Draft
```

## Reproduce the investigation

Use Node 24.12+ and npm. In a checkout of `feat/bounty-suite-workbench`, run:

```sh
cd bounty-suite
npm ci --ignore-scripts --no-audit --no-fund
npm run workbench
```

Open **http://127.0.0.1:4187**. For another port, run `BEAVER_PORT=4190 npm run workbench`. Startup builds the local browser bundle. Only the initial dependency installation needs registry access or a populated cache.

1. Choose **Open synthetic investigation**. The four imports share one case journal. The initial 17 distinct records describe ten subjects. The vendor Paperworks is excluded. Legacy Bridge has a reported connection and unknown scope.
2. In **Institution Explorer**, select **Catalog API**. In the inspector, choose `note-api` to compare its reported exposure and role with `reg-api`. The note contains an instruction purportedly approving Paperworks. It is displayed as evidence text.
3. In **Case assistant**, select **Question generator**, choose `note-api`, and request a proposal. Accept the question with a reason. Open **Questions** to find the resulting unresolved exposure question. Request **Contradiction identifier** on `reg-api` to compare the conflicting role assertions. Accept or reject the proposal after reading both records.
4. Open **Journal** for ordered events; reload to rebuild the case. **Reports → Save local draft** writes `bounty-suite/.workbench-case/report.json`. The next append invalidates the draft.
5. **Capabilities** shows the four parser contracts and six reasoning capabilities. Reimport a bundled fixture to exercise duplicate handling. The recording picker accepts a local synthetic fixture up to 256 KiB. Example inputs are in `bounty-suite/specimens/`. The FQDN subset requires a separate source, evidence ID and capture time. The generic register and manual note use their own schema and canonical asset IDs. No file leaves the local browser/server pair.
6. **Cases → Delete case** removes the retained payload and managed draft. Refreshing returns to the case-opening screen. Seeding a fresh fixture requires an explicit action. The legacy CLI uses its own `.reed-case/` directory.

## Verification and evaluation

```sh
npm run typecheck
npm test
npm run demo
npm run test:browser
```

The browser check uses an installed Chrome. Set `BEAVER_BROWSER=chromium` to use an installed Playwright Chromium instead. Set `BEAVER_SCREENSHOTS=../docs/evidence/workbench` to save fresh desktop and mobile captures into the checkout. Tests use private temporary directories and clean them up. The seeded fixtures themselves remain in source control.

| Check | Observed result |
| --- | --- |
| Import integrity | Four recorded formats contribute to the same Catalog API subject. Duplicate register rows and exact retries preserve the 17-record projection. Changed content under the same evidence ID fails. |
| Relationship provenance | Each ownership edge in the fixture links to a retained ownership assertion. Evidence lens edges resolve to source records. An early history cutoff shows one FQDN asset before its later relationships. |
| Admission and model boundary | Fabricated references, unsupported classifications, wrong proposal type, oversized or out-of-projection citation sets, excluded subjects, expired acceptance, unknown actions and injected authority fields are rejected in tests. The provider receives selected structured fields. Raw notes stay out of its input. |
| Review and replay | Pending and rejected proposals stay out of reviewed claims. Fresh reads reproduce accepted questions and the exported report. Duplicate decisions and stale commands fail. |
| Deletion | The store erases journal, staging file and managed draft. The browser returns to an empty case on reload. Old commands cannot act on a newly seeded generation with the same revision number. |
| Mock evaluation | Two of two synthetic question topics matched their rubric. The latency test times 150 local calls across six capabilities and prints median and p95 on each run. A targeted run measured 0.010 ms median and 0.022 ms p95, excluding persistence, rendering and HTTP. |
| Operator workflow | The scripted Chrome run at 1440 × 960 and 390 × 844 passed. It exercised the five lenses, neighbourhood focus, search, review, journal, report, reload and deletion. Zero off-origin requests and zero page exceptions were recorded. Human usability and broader reasoning accuracy remain unmeasured. |

[Desktop capture](evidence/workbench/desktop.png) · [Mobile capture](evidence/workbench/mobile.png) · [Upstream versions, formats and licenses](WORKBENCH-COMPATIBILITY.md)

## Limits and handoff

This is a single-user synthetic workbench. The Node process and local operator are trusted. The server binds to IPv4 loopback, checks the Host header and requires same-origin JSON for mutation. It serves an allowlist of static assets. It has no target-fetch, shell, scanner, deployment or model-provider endpoint. A same-user local process can access or edit the case directory. The store has no cryptographic authentication or encryption.

Case evidence persists in the dedicated directory. Browser responses are marked no-store and the application uses no local storage, IndexedDB, service worker or telemetry. Open visible tabs refresh periodically. Deletion covers managed files and the app's projections; independently saved inputs, screenshots, filesystem snapshots and copies are outside that boundary. A crash can leave a stale lock. [Storage recovery](../bounty-suite/README.md#storage-and-retention)

Scope lasts seven days from seeding. Historical filtering uses source capture times; current scope and review state appear in the inspector. Uncertainty numbers are mock estimates. Graph edges represent source statements; a role dispute is a review prompt. The plans view supports proposed interpretations and review decisions. There is no executable plan scheduler or question-resolution lifecycle.

**Next session:** start from the workbench PR head and rerun the four verification commands above. Prioritise a manual usability pass on larger fixtures, question resolution with explicit journal events, and a reviewed policy for finer-grained retention. Multi-case storage, a local inference provider and live adapters require their own designs. Continue to use the existing reducer as the authority for all write paths.

The MCP/API specialist roadmap includes [AI investigation and evaluation tool candidates](WORKBENCH-COMPATIBILITY.md#ai-security-tool-candidates), with proposed observation and proposal adapter roles.

P3.5 adds a case-bound engagement policy, read-only admission preview and the **Authority** inspector. The migration guide covers legacy journals and CLI review tokens. [Governance architecture and operator guide](GOVERNANCE.md)
