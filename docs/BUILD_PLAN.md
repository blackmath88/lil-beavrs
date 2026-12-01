# Build plan — P0: investigation kernel first

Date: 2026-12-01. Parent: [Concept](BOUNTY_SUITE_CONCEPT.md). This plan supersedes the UI-first sequencing in the concept for the initial slice. Budget constraint: only 9% of the user's weekly Codex allowance remains; prioritize one verified small PR, not a broad autonomous build.

## Objective
Deliver a runnable offline case-management kernel with one end-to-end synthetic investigation. The product is the integration/intelligence layer, not a scanner. Preserve all existing Python lessons and their URLs.

## Work packets (sequential; stop at a green checkpoint)
1. Reuse audit (short): inspect current repo, Accessibility Red Team mission contracts/reducer/store/admission and Effect/Foldkit template; document what can be adapted, licensing caveats, and actual available runtime. Prefer patterns over copying unlicensed code. Verify upstream OAM serialization only if readily available; otherwise label fixture schema OAM-inspired, not compatible. No dependency on upstream services.
2. Kernel: minimal TypeScript/Effect project alongside lessons; use a pure reducer and typed event contracts. Case, scope snapshot, source observation, asset, relationship, evidence, question, proposal, decision and report projection. Single writer; reject invalid references and transitions. Backend/CLI owns validation, not UI. Low-risk deterministic import can be policy accepted; semantic claims need review. A local decision record is not a cryptographic signature.
3. Storage: local SQLite if a straightforward supported driver is available; otherwise use a small local file journal for P0 and document the trade-off. Separate deletable case payload from permitted audit metadata; replay while data exists, then verify deletion of case payload, derived projections and caches. Do not retain hashes or identifiers when retention policy forbids them. No real engagement data.
4. Offline adapter: one fictional institution inventory fixture, with duplicate records, conflicting claims, an excluded dependency, and an injected instruction treated as data. Typed import adapter; no network methods, subprocess scanners or target discovery. Normalize with provenance; don't claim upstream format compatibility without evidence.
5. BEAVR capability boundary: deterministic baseline plus injectable fake reasoning provider returning typed proposals for evidence-linked questions/classifications. No API keys, external model calls or agent execution. Validate references and uncertainty, reject unsupported claims, and record operator accept/reject decisions. An attempted live action must fail closed; there is no live adapter.
6. CLI/demo: create case, import fixture, list assets/questions, propose, review, replay, export a local report draft and delete. A single demo command may exercise the whole flow. Minimal UI is optional only after tests pass; defer graph and remote MCP.
7. Tests and handoff: replay equivalence; malformed import; duplicates/conflicts; invented evidence ref; injected instruction cannot alter authority; denied live action; expired/contradictory scope; rejected proposal does not change accepted claims; deletion incl. derived data; existing lessons unchanged. Run available typecheck/test commands, document exact results and gaps. Open one draft PR if supported.

## Non-goals
No scanner installation, real target research, internet reconnaissance, live adapters, credential tests, exploitation, cloud deployment, external model calls, remote MCP, multi-agent framework or graph database. No secrets or private campaign details in repo, logs, fixtures or prompts. No automatic submission. Do not weaken tests or guards to make the demo pass.

## Definition of done
One reproducible offline command and automated tests demonstrate observation → evidence → question → reviewed decision → report → replay → deletion. Report distinguishes source-reported, observed and inferred claims; no vulnerability is inferred solely from reachability. README links to exact run instructions. If budget is tight, finish kernel + fixture + replay and report remaining work honestly.

## Handoff to Codex
Use a dedicated branch from current main, inspect status first, and avoid unrelated changes. Work locally; use the existing repository's documentation as the authority for product scope. Keep effort bounded to P0, no parallel coding agents or long-running model experiments. Report changed files, commit/PR, verification commands and unresolved items. Do not merge or deploy. 
