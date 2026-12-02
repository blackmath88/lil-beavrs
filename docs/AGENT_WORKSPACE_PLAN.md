# Proposed agent-assisted workspace

The operator keeps the Institution Explorer or evidence view open while assigning tasks in a case conversation. Selecting an asset gives the task an explicit starting point. A collapsible activity view shows the commands the application actually processed, the evidence read, the outcome, and any error. Each evidence reference opens the corresponding record.

## First workflow

Select Catalog API and ask the assistant to compare the two reports of its exposure. Read reg-api and note-api, cite each one in the reply, then draft a follow-up question. The operator can ask which record is newer, accept or reject the proposal, and inspect the decision in the case journal. Refreshing the page should restore the task and conversation. Erasing the case should also erase those records.

## Implementation sequence

1. Add a local CLI mode that attaches to the running workbench. Start with case-scoped reads of an asset, cited evidence and open questions. Preserve the existing standalone CLI. Show a command issued from a second terminal in the browser's activity view.
2. Add case chat, task identity, follow-ups, cancellation and proposal review. Exercise the complete comparison using the deterministic mock. Record observed application events and link decisions to the existing journal. Recheck the case identity and revision before committing a change.
3. Evaluate an explicitly approved local reasoning provider on frozen synthetic examples. Compare citations, handling of disagreement, unsupported conclusions, latency and failure behaviour with the mock. Keep operator review and policy enforcement in the kernel.

This is a planning snapshot. The existing roadmap tracks [reasoning providers](https://github.com/blackmath88/lil-beavrs/issues/6), [local agent access](https://github.com/blackmath88/lil-beavrs/issues/9) and [question resolution](https://github.com/blackmath88/lil-beavrs/issues/4).
