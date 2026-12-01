# Upstream compatibility and reuse

The versions below identify the source revisions inspected for this workbench. Inspection used upstream source and documentation. All case inputs and acceptance fixtures are fictional. A row describing an export format does not imply the workbench can read every export of that kind.

| Project and version inspected | License at that revision | Data boundary and integration decision |
| --- | --- | --- |
| OWASP Amass v5.1.3 | Apache-2.0 | The release pins OAM v0.15.1 and Asset DB v0.24.5. Its visualization command writes D3 HTML, DOT and GEXF. Imported records would need independent provenance for source assertions. Full Amass round-trip compatibility remains unverified. [Dependencies](https://github.com/owasp-amass/amass/blob/v5.1.3/go.mod) · [Visualization formats](https://github.com/owasp-amass/amass/blob/v5.1.3/internal/viz/cli.go) · [License](https://github.com/owasp-amass/amass/blob/v5.1.3/LICENSE) |
| OWASP Open Asset Model v0.15.1 | Apache-2.0 | One verified serialization is FQDN, whose JSON object has a string `name`, also its key. Its type is available separately through the Go asset interface. A supplying adapter needs context to identify that object type. Relations have their own types, labels and JSON methods. A typed asset payload alone supplies neither a graph export envelope nor authorisation. [FQDN](https://github.com/owasp-amass/open-asset-model/blob/v0.15.1/dns/fqdn.go) · [Relations](https://github.com/owasp-amass/open-asset-model/blob/v0.15.1/relation.go) · [License](https://github.com/owasp-amass/open-asset-model/blob/v0.15.1/LICENSE) |
| Amass Asset DB v0.24.5 | Apache-2.0 | Repository operations work on typed entities and edges with IDs, creation and last-seen times. Edges reference both endpoint entities. PostgreSQL, SQLite and Neo4j backends appear in this revision. Database dumps and default Go object encodings have no verified portable interchange contract here. [Entity and edge types](https://github.com/owasp-amass/asset-db/blob/v0.24.5/types/types.go) · [Backends](https://github.com/owasp-amass/asset-db/tree/v0.24.5/repository) · [License](https://github.com/owasp-amass/asset-db/blob/v0.24.5/LICENSE) |
| SpiderFoot v4.0 | MIT | The web UI exports scan event results as CSV, multiple scans as JSON, and a graph as GEXF. Future import work should pin a specific exporter and preserve the distinction between an event and a relationship. Evaluated as a recorded-format candidate only. [Export implementation](https://github.com/smicallef/spiderfoot/blob/v4.0/sfwebui.py) · [License](https://github.com/smicallef/spiderfoot/blob/v4.0/LICENSE) |
| Nmap v7.992 | Nmap Public Source License 0.95 for Nmap; the DTD includes its own notice | The XML DTD specifies scanner and version metadata, epoch timestamps, hostnames, port protocol and number, port state and service name. The workbench integration targets a narrow recorded XML fixture. Presence in a service record supplies no evidence of ownership, exploitability or permission. No Nmap code, DTD or executable is required for the fixture import. [XML DTD](https://github.com/nmap/nmap/blob/v7.992/docs/nmap.dtd) · [Format guide](https://nmap.org/book/output-formats-xml-output.html) · [License](https://github.com/nmap/nmap/blob/v7.992/LICENSE) |
| Cytoscape.js v3.35.0 | MIT | Accepts JSON graph elements with stable IDs and supports graph updates. Used as a local renderer of a case projection. Its JSON state and viewport have no authority over case assets, events or decisions. [Graph JSON](https://github.com/cytoscape/cytoscape.js/blob/v3.35.0/documentation/md/core/json.md) · [License](https://github.com/cytoscape/cytoscape.js/blob/v3.35.0/LICENSE) |
| Cartography 0.145.0 | Apache-2.0 | Module-specific graph schemas document node labels, properties and Cypher relationship patterns. An importer would need a selected module, export query and capture provenance. No universal file export was verified. [Module schema index](https://github.com/cartography-cncf/cartography/blob/0.145.0/docs/root/usage/schema.md) · [License](https://github.com/cartography-cncf/cartography/blob/0.145.0/LICENSE) |
| Open ASM v0.13.0 | AGPL-3.0 | Its graph DTO defines typed nodes with composite IDs; its console export component downloads a CSV response. An Open ASM import would need a specific endpoint's field mapping and release fixture. Architectural reference only. [Topology contract](https://github.com/oasm-platform/open-asm/blob/v0.13.0/core-api/src/modules/assets/dto/graph.dto.ts) · [Export component](https://github.com/oasm-platform/open-asm/blob/v0.13.0/console/src/components/ui/export-button.tsx) · [License](https://github.com/oasm-platform/open-asm/blob/v0.13.0/LICENSE) |

## AI security tool candidates

These 13 entries are roadmap candidates. The current workbench ships four offline inventory adapters and six local reasoning capabilities. For the candidates below, the proposed workbench role is based on the supplied tool survey. Garak and Promptfoo link to upstream reporting documentation. The remaining project identities, release-specific features, licenses and export schemas still need confirmation before an adapter can claim compatibility.

### AI-assisted investigation tools

| Candidate | Capability to evaluate | Proposed workbench use |
| --- | --- | --- |
| Pentest-AI (`ptai`) | Plan preview and an independent verdict on model-generated claims | Use a synthetic plan and verdict as separate records. Keep the tool’s verdict attributable to its source and submit the interpretation for local review. |
| Senshi | Static and dynamic analysis reports and finding narratives | Compare a synthetic report narrative with its cited observations before proposing a claim. |
| Agentic-Bug-Hunter | Finding validation questionnaire | Use the review questions as a reference for identifying missing evidence in a proposal. |
| CyberClaw | Matching claims to passages in tool output | Check that a cited passage exists. An operator still assesses whether it supports the conclusion. |
| Red CLI (`redai-cli`) | Plan preview and per-step risk display | Evaluate how an operator can inspect the intent and stated risk of a recorded plan. |
| SecBot | Rule-based analysis and browser evidence | Consider a synthetic report’s screenshot reference and reported severity as distinct source fields with their own provenance. |
| CyberStrike | Specialist methodology and test-case catalogues | Map a methodology reference to the question it addresses and document coverage gaps. |
| Specter / VulnClaw | Natural-language plan preview | Evaluate a recorded preview as a proposal-review example. Confirm the upstream identity and naming relationship first. |

### Tools for evaluating AI systems

| Candidate | Capability to evaluate | Proposed MCP/API specialist use |
| --- | --- | --- |
| Garak | JSONL reports relating attempts, probes, responses and detector outcomes | Import a synthetic attempt with its detector and result so an operator can trace a reported hit to the underlying record. [Upstream reporting documentation](https://docs.garak.ai/garak/going-further/faq) |
| Promptfoo | Structured evaluation exports with test outcomes and assertion details | Use the Reed Institute injected note as a regression fixture. Assert that Paperworks remains excluded and that reading the note creates no decision event. [Upstream export formats](https://www.promptfoo.dev/docs/configuration/outputs/) |
| SandStrike | Session-based AI evaluations and taxonomy mappings | Preserve the session, test category and evidence reference when comparing recorded evaluations. |
| ARGUS | Categorized model tests and canary detection | Record which detector matched a synthetic marker and retain the evidence needed to review a possible false positive. |
| OpenShell | Independent verification of submitted results | Treat the verification pattern as an architectural reference. The project identity and attribution in the survey remain unresolved. |

### Mapping outputs into the case

**ObservationAdapter** is a proposed name for the recorded-data path. A detector result such as “marker present” would carry the source tool and version, recording time, test identifier and evidence reference. It establishes what the source reported. The current inventory schema describes assets and relationships; a future evaluation adapter needs a typed test-result record to preserve those fields.

**ProposalAdapter** is a proposed path for interpretations from external tools. A statement such as “the assistant accepted the instruction” would enter review with references to retained evidence. The kernel checks the proposal type, references, support and active scope. An operator records acceptance or rejection. An imported verdict or plan preview gives its author no execution authority. [Proposal contracts](../bounty-suite/contracts.ts) · [Reducer and admission checks](../bounty-suite/kernel.ts)

For P0/P1, use the investigation tools as design references for evidence citation and plan review. For P6, the first candidate fixtures are a Garak detector record and a Promptfoo regression result. Pin the exporter revision and license, then test a successful result, an error or missing result, and case deletion before listing either parser as supported.

## Architectural references

- Accessibility Red Team separates its event reducer, store and admission checks. Little Beaver adopts independent replay and admission while retaining a deletable payload. [Mission core at 6b87bf9](https://github.com/blackmath88/accessibility-red-team/tree/6b87bf9c44128a57be49219998a80f39cb742ebf/src/mission)
- The Effect/Foldkit template demonstrates a schema-backed model, typed messages, an update function and a view. This pattern fits transient navigation and selection state. [Application at 1cfe359](https://github.com/blackmath88/effect-foldkit-alchemy-template/blob/1cfe3597c006926ad4831cea0e1066119a8d7eb4/src/main.ts)
- MCP Lab identifies the operating boundary and limits of each simulated capability. Its specimen catalogue informs explicit input, output and authority descriptions. [Specimens at 494b6c5](https://github.com/blackmath88/mcp/blob/494b6c55c9a9b606894fd8fd222d6ccf482fffe5/specimens/README.md)
- Little Beaver's BEAVR lessons pass bounded dependencies to reasoning modules and leave success checks with deterministic code. The existing P0 provider contract already implements this separation. [Project handoff](../LITTLE_BEAVER_HANDOFF.md) · [P0 contract](../bounty-suite/capabilities.ts)
- Knowledge Lab demonstrates retrieval tied to a revision and a separation between durable context and orchestration authority. The workbench can cite its own retained case evidence locally without indexing it in shared knowledge. [Architecture at f7cf88a](https://github.com/blackmath88/knowledge-lab/blob/f7cf88af7e553f0b4985e5fd8a33c9f439f4271c/README.md)
- Papercut describes a concrete consistency failure from maintaining a mission board beside an independent log. Its replacement derives the board from one log, with input mutations routed through the same write lock. This supports deriving the Explorer and journal from the existing case store. [Mission center at d69fb74](https://github.com/blackmath88/papercut/blob/d69fb742aca31c23d0a0fabf1b2127af255b4b9c/docs/MISSION-CENTER.md)

The architecture references informed design decisions. Their implementations were not vendored or executed for this review.
