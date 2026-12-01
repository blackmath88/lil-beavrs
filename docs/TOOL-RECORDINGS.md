# Importing AI tool recordings

Start the local workbench, open the synthetic investigation and choose **Capabilities → AI tool recordings**. Select the source tool, subject, run ID, exporter version and capture time. Choose a synthetic file and click **Import tool recording**. Use an existing subject and a stable run ID for the recording. The operator supplies these receipt fields. [Startup instructions](WORKBENCH.md#reproduce-the-investigation)

| Source profiles | Accepted recording | Destination |
| --- | --- | --- |
| Garak | Native JSONL subset. Reads detector-level `eval` lines with probe, detector, passed count and evaluated count. Other entry types are skipped. | Evidence, including mixed and ungraded results |
| Promptfoo | Native JSONL subset. One aggregate result per test index and prompt index per run. Stores pass/fail for graded rows, error when the row supplies an error, and ungraded when the grade is absent. | Evidence |
| SecBot, SandStrike, ARGUS, OpenShell | Little Beaver v1 exchange observation | Evidence |
| Pentest-AI, Senshi, Agentic-Bug-Hunter, CyberClaw, Red CLI, CyberStrike, Specter / VulnClaw | Little Beaver v1 exchange proposal, citing retained evidence | Plans and decisions, pending operator review |

**Try an observation.** Choose Garak, select Catalog API, enter run ID `reed-demo`, exporter version `synthetic-1` and a capture time. Upload the Garak fixture. In **Evidence**, the detector shows two of three evaluations passed. The journal and report retain the normalized outcome and receipt. Raw prompts, responses and ignored exporter fields are discarded. [Garak fixture](../bounty-suite/specimens/tools/garak.jsonl) · [Exporter fields](https://github.com/NVIDIA/garak/blob/main/garak/evaluators/base.py) · [Promptfoo fixture](../bounty-suite/specimens/tools/promptfoo.jsonl) · [Promptfoo export fields](https://www.promptfoo.dev/docs/configuration/outputs/)

**Try a proposal.** Choose Pentest-AI and Catalog API, supply the receipt and upload the proposal fixture. The proposal cites the existing manual evidence record `note-api`. Inspect its source and run under **Plans and decisions**. Accepting the proposal adds the question to **Questions**. Rejection records the decision. [Proposal fixture](../bounty-suite/specimens/tools/pentest-ai.json)

**Exchange format.** Each file contains one JSON object with `format` set to `beaver-tool/v1`, the selected `tool` ID, and a stable source `record` ID. Observation profiles add a `check` and an `outcome` from `pass`, `fail`, `mixed`, `error` or `ungraded`. Proposal profiles add a workbench `proposal` with its subject, kind, supporting evidence and uncertainty. The importer assigns a case proposal ID derived from tool, run, subject and source record. Reports from these eleven products require prior translation into this exchange format. [Observation fixture](../bounty-suite/specimens/tools/secbot.json) · [Proposal schema](../bounty-suite/contracts.ts)

Each upload is limited to 256 KiB and commits atomically. Exact observation retries preserve one evidence record; conflicting content under the same source identity is rejected. A repeated proposal cannot reopen a decision. Case deletion covers the journal, normalized receipts and managed report. The original file stays under the operator’s control.
