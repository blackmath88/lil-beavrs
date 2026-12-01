# Investigation workbench and offline case kernel

From this directory, install dependencies with the command below and run `npm run workbench`. Open **http://127.0.0.1:4187** and choose **Open synthetic investigation**. [Workbench walkthrough, architecture and verification](../docs/WORKBENCH.md#reproduce-the-investigation) · [Adapter compatibility](../docs/WORKBENCH-COMPATIBILITY.md)

## Original P0 demonstration

Use Node 24.12+ and npm. From the repository root:

```sh
cd bounty-suite
npm ci --ignore-scripts --no-audit --no-fund
npm run demo
npm run typecheck
npm test
```

Installation needs the npm registry or a populated npm cache. With dependencies installed, the demo and tests use only local fixtures. The demo creates a private temporary directory for the fictional Reed Institute, imports its register, prints the asset list and reviewed question, writes and reads a JSON draft, reopens the journal, and removes both files. Demo decisions are scripted and attributed to a fixture operator.

## Work a fictional case from the terminal

From `bounty-suite/`, run these in order. Before each review set `REVIEW_TOKEN` to the token from the current inspection. Each command reopens the same private `.reed-case/` directory. The synthetic scope expires 24 hours after initialization. Use a fictional operator name and review reason.

```sh
npm run case -- init
npm run case -- import
npm run case -- inspect
npm run case -- propose question reed-b
npm run case -- propose classify reed-a
npm run case -- inspect
npm run case -- inspect  # Copy reviewToken from this inspection
npm run case -- review "$REVIEW_TOKEN" q-reed-b accept reviewer "Resolve conflicting register entries"
npm run case -- inspect  # Update REVIEW_TOKEN after the decision
npm run case -- review "$REVIEW_TOKEN" c-reed-a reject reviewer "Role is disputed"
npm run case -- replay
npm run case -- export
```

In the inspection output, bookroom has two conflicting source roles. Paperworks appears as an excluded dependency, with its source and evidence ID. Old-ledger has unknown scope. Pending proposals have a null decision. The report contains accepted questions and inferences alongside the original source records. Export writes `.reed-case/report.json`. A subsequent event invalidates that file.

Run `npm run case -- delete` to erase the saved journal and draft. The empty directory can hold a fresh case.

## Case contracts and trust boundaries

- `contracts.ts` defines strict Effect schemas for the scope snapshot, inventory, proposals and version-one journal entries. Each entry has a sequence number and a recorded UTC epoch time in milliseconds. `kernel.ts` applies the same ordered transition rules during writes and replay. Replay evaluates expiry at the recorded time.
- The original CLI adapter admits one fictional register format. Each source row has a stable evidence ID, a subject, a reported role, an optional dependency and a literal note. Exact repeats collapse in the projection. Reuse of an ID for different contents rejects the entire batch. Conflicting rows with different IDs survive. Asset names identify fixture records, including unknown and excluded dependencies. Import establishes provenance and never changes scope. This schema has no verified OAM serialization mapping.
- `capabilities.ts` gives the deterministic question provider and injectable fixture classifier only a scoped asset, reported role and evidence ID. Notes stay in the data layer. The provider returns a proposal through Effect. The reducer checks evidence, uncertainty, scope and support for the specific classification or relationship. Acceptance rechecks support and expiry. Only a separate operator review can add an inference or question to the draft. A report keeps source assertions, instrument observations (empty for this adapter), and reviewed inferences separate.
- The event union contains no action execution. Local code and the operator are trusted. Proposal schemas restrict data coming back from a provider. An in-process JavaScript provider must itself be trusted. Operator names are local attribution, with no authentication or signature. Replay checks consistency and cannot authenticate a rewritten journal.

## Storage and retention

`caseStore` takes a dedicated, existing private directory. Its local JSON journal is authoritative. Each commit validates the entire transition before replacing the journal by same-directory rename. Readers, writers, report export and deletion use the same exclusive directory lock. A busy store fails immediately. A crash can leave a stale lock. After confirming no process is using the directory, the operator can remove the empty `.busy` directory and reopen or erase the case. A failed export or append can leave a staging file; deletion includes it.

The report is the only persisted projection. An append invalidates it. Erasure removes the report, staging file and full journal, including identifiers and decisions. No separate audit trail or index is retained. Deletion covers application-managed files. Filesystem snapshots, backups, terminal captures, copies and physical media erasure are outside this prototype. Full-journal rewriting suits a small single-writer fixture. Larger histories and crash durability across power loss need a transactional store.

## Reuse audit and deferred work

| Source inspected | Pattern adapted |
| --- | --- |
| Accessibility Red Team `6b87bf9`, mission contracts, reduce, store and admission | Event order, independent transition checks and rebuildable projections. The local case payload has a deletion lifecycle. |
| Effect/Foldkit/Alchemy template `1cfe359` | Pinned Effect 4.1.4, typed application boundary and a separate TypeScript check. The CLI needs no browser or deployment runtime. |
| MCP Lab `494b6c5`, specimen catalogue | Explicit simulated capability with a bounded input, output and stated limits. |
| Little Beaver handoff and lessons | Minimal dependencies into reasoning, typed proposal out, separate deterministic validation and operator decision. |

These are original implementations of the patterns. MCP Lab carries an MIT license. The inspected template and accessibility checkouts had no top-level license file; their implementation code was not copied. The workbench adds a graph and the OAM FQDN subset. Full OAM graph interchange, remote MCP and individual evidence redaction remain deferred. The deletion unit is the whole case.

For engagement selection, admission preview, legacy case inspection and recovery, see the [P3.5 operator guide](../docs/GOVERNANCE.md#operator-guide-and-migration).
