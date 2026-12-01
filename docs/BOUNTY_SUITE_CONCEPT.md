# Little Beaver — Bounty Suite concept

Date: 2026-12-01 · Direction decision: evolve this repository into Bounty Suite, preserving the existing lessons as a controlled learning and evaluation track. This is a product/architecture proposal, not an implemented capability or permission to investigate any target.

## Core product thesis: the integration layer, not another scanner

Little Beaver / Bounty Suite is inspired by the role of Splunk and security orchestration platforms in an enterprise security ecosystem, but applied to authorized security research and adaptive investigations. This is a product analogy, not a claim of feature parity or an affiliation with Cisco or Splunk.

Existing tools are the instruments. Bounty Suite is the shared data, intelligence, case management and governed orchestration layer above them. Prefer adapters, standard data contracts and reusable capabilities over reimplementing scanners. Normalize and correlate approved observations into a shared evidence-backed case model; expose that model through an institution explorer, human workspace and scoped MCP interfaces.

AI-native means replaceable reasoning modules and agent clients can interpret case projections, explain evidence, propose questions and draft plans. Agent-driven does not mean agent-authorized: agents cannot grant themselves permissions, execute arbitrary network actions or determine that their own claims are true. Independent deterministic policy and evidence checks, with human review, remain authoritative. Start with offline imports and synthetic cases; live capabilities require separately approved design and authorization.

The product should be useful without an LLM, better with one, and accessible to multiple agents without making any agent the owner of state. Measure integration quality, provenance, investigation efficiency, reasoning accuracy, and governance rather than scanner count.

## Purpose and argument

Bounty Suite is an AI-native adaptive case management workspace for authorized cybersecurity investigations and enterprise external attack surface management (EASM). Discovery & Recon is the first module. MCP and API exposure assessment are the first proposed specialties. The goal is to understand an institution's digital assets, intended exposure, ownership and evidence, not merely accumulate scanner output or automate exploitation.

Why reuse Little Beaver? Its BEAVR thesis already separates deterministic automation, typed probabilistic reasoning and independent verification. The CTF learning arc (manual → script → recon → map → agent) remains useful as a reproducible test and teaching surface. In professional cases, unlike CTFs, there is no universal flag oracle: evidence checks can be deterministic, while risk and reportability often require human judgment.

Why adaptive case management? The work cannot be fully specified upfront. Observations change claims, questions and proposed plans. Accessibility Red Team already documents this pattern: immutable plan/envelope revisions, signed decisions, admission checks, evidence, replay and bounded workers. Reuse the design patterns; review licensing and implementation compatibility before copying code. Its HTTPS-specific egress mechanism is not a general network authorization layer.

Why integrate existing tools? Mature asset vocabularies, importers, inventories and visualizers are more valuable than duplicating them. The product differentiator is the case engine, evidence-backed interpretation, usable institution graph and governance. No tool output establishes permission or a vulnerability by itself.

## Product modules

1. Discovery & Recon: engagement intake, explicit asset and activity scope, organization/asset inventory, evidence-backed relationship map, technology classification, questions and coverage gaps. First build is offline and uses fictional organizations or explicitly approved owned inventory exports.
2. Assessment: separate specialist modules for MCP/API and infrastructure, each subject to independent authorization and method review. Initial exercises are synthetic, not live-target automation.
3. Evidence: provenance, timestamps, source limitations, confidence, conflicts, review and deletion.
4. Reporting: evidence-linked findings, manual review, submission tracking and remediation comparisons. No automatic submission.

## Case and asset model

Use an Open Asset Model-compatible mapping where practical, rather than inventing competing asset definitions. Keep engagement, case, organization, asset, relationship, observation, evidence, claim, question, hypothesis, proposal, plan, authority decision and attempt distinct. A relationship is a claim with provenance, not permission. An observed service is not a finding. Distinguish source-reported, observed, operator-declared, inferred and hypothetical claims. Preserve contradictory claims and their limitations. Scope is engagement-specific, expires and cannot be expanded by discovery or a model.

Institution Explorer is the central workspace: organization/function, technology, scope, evidence and history lenses over the same case state; inspector, question board, plan review and journal alongside. Use a graph for relationships and tables for records. Do not infer individual identities or collect unnecessary personal data.

## BEAVR architecture

- Deterministic data layer: import, schema validation, normalization, deduplication, graph projection, comparison and evidence bookkeeping.
- Typed semantic capabilities: explain technologies, propose classifications and relationships from supplied evidence, identify contradictions, draft questions and summarize reviewed claims. Each receives a minimal scoped projection and returns a typed proposal with evidence references and uncertainty. Models own neither memory nor authority; no direct network or shell capability.
- Independent verification and authority: validate schema, references, provenance, scope, expiry, method, budget and retention outside the model. Schema validity is not factual validity. Human review resolves ambiguous claims and authorizes any separately permitted action. Fail closed on unresolved scope; no automatic widening or follow-on execution.
- Shared case state, not agent-owned memory. Effect services and schemas form the application boundary; a PydanticAI bridge may be evaluated using the existing lesson's typed output/dependency pattern. Provider-swappable reasoning; local or cheaper models for routine interpretation, frontier models only where permitted and justified. Deterministic operation must remain available without AI.
- Imported pages, banners and tool descriptions are untrusted data, never instructions. Evaluate prompt injection, fabricated evidence and unauthorized action proposals.

## Tool integration decisions

Start with recorded fixtures and offline imports; evaluate upstream versions, output contracts, licenses and maintenance before installation. No live integrations are authorized by this concept.

| Candidate | Role | First integration |
|---|---|---|
| [OWASP Open Asset Model](https://github.com/owasp-amass/open-asset-model) | Shared asset vocabulary | schema mapping and round-trip tests |
| [Amass](https://github.com/owasp-amass/amass) and asset-db | External asset inventory ecosystem | evaluate recorded/synthetic exports |
| [SpiderFoot](https://github.com/smicallef/spiderfoot) | OSINT correlation reference | offline fixture import evaluation |
| Shodan / Censys | Third-party observations | approved exported records, provenance and staleness |
| [Nmap](https://github.com/nmap/nmap) | Network inventory | synthetic or owned lab output import |
| Wireshark | Protocol education | synthetic capture interpretation |
| [Cartography](https://github.com/cartography-cncf/cartography) | Authorized internal inventories | later, approved inventory exports |
| [Open ASM](https://github.com/oasm-platform/open-asm) | Product reference | architecture/license review |
| [MCP Lab](https://github.com/blackmath88/mcp) | Capability taxonomy and synthetic protocol specimens | reuse concepts and fixtures |
| [Cytoscape.js](https://github.com/cytoscape/cytoscape.js) | Interactive graph | first UI prototype |
| Sigma.js / Gephi | Larger graphs / exploratory analysis | later evaluation |

Tool descriptors should express input/output contracts, provenance, mode, side effects, required authority, resource limits and retention. The first runtime only admits offline capabilities. Any future live adapter requires separate design, explicit owner permission, independently enforced bounds and manual validation. No automatic targeting or exploitation.

## Confidentiality and retention

Public repository contains general concepts, code and synthetic examples only. Private engagement details, real findings, credentials, target evidence and identifying logs never enter GitHub, shared knowledge, external model prompts or telemetry by default. Store engagement-specific evidence locally under explicit policy. Unlike durable append-only accessibility evidence, bounty evidence may require immediate deletion; separate deletable payloads from minimal permitted audit metadata, and ensure derived indexes, caches, backups and model routing honor deletion obligations. Do not promise irreversible audit history and full erasure simultaneously. If policy is ambiguous, block collection until resolved.

## Roadmap and acceptance gates

- P0: preserve lessons; document architecture, domain contracts, non-goals and threat model. Create Effect/Foldkit shell with offline synthetic case.
- P1: Institution Explorer, typed graph relationships, provenance and scope lenses; fixture with intended, unknown and excluded assets.
- P2: offline adapters and OAM compatibility; validate malformed, stale and conflicting imports. No live network needed.
- P3: BEAVR typed semantic modules and provider boundary; compare deterministic baseline against model-assisted interpretation.
- P4: adaptive question/claim/proposal workflow, review and replay; distinguish evidence from conjecture.
- P5: evaluation and retention: classification accuracy, unsupported relationship rate, uncertainty calibration, invalid proposal rejection, prompt injection resistance, latency/cost, deletion verification and offline operation.
- P6: MCP/API specialist synthetic cases using capability taxonomy and trust boundaries.
- P7: reporting and remediation workflows; deployment/any live assessment separately reviewed.

First vertical slice: import a synthetic inventory, inspect its relationships, propose one evidence-linked classification, reject an unsupported relationship, record a question, block a request without authority, produce a reviewed report draft and delete the case payload. Acceptance requires reproducible tests and no external requests.

## References and decisions

- [Little Beaver handoff](../LITTLE_BEAVER_HANDOFF.md): capabilities rather than agents, typed reasoning, manual → script → recon → map → agent.
- [Accessibility Red Team mission workflow](https://github.com/blackmath88/accessibility-red-team/blob/main/docs/product/MISSION_WORKFLOW.md): adaptive investigations and authority.
- [Mission core](https://github.com/blackmath88/accessibility-red-team/blob/main/src/mission/README.md): replay, admission, bounded execution and limitations.
- [Control center architecture](https://github.com/blackmath88/accessibility-red-team/blob/main/docs/CONTROL_CENTER_ARCHITECTURE.md): worker/control-plane separation.
- [MCP Lab](https://github.com/blackmath88/mcp): capability taxonomy and protocol specimens.
- Knowledge Lab: reusable general knowledge only, never private engagement evidence by default.
- Effect/Foldkit: proposed implementation stack; no migration of existing Python lessons required.

Decision: keep repository name and existing lesson URLs for now. Product name Bounty Suite is a working direction. No scanner installation, live reconnaissance, deployment or code migration is part of this documentation change.
