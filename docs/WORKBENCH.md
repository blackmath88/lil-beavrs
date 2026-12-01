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
