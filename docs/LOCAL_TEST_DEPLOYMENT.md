# Little Beaver local test deployment

## Running release

On 2026-12-02 the Mac named `mac-mini-bruh` ran the synthetic workbench at **http://127.0.0.1:4188/**. The existing Codex development server held port 4187 and still had its own case directory. Future development servers should choose a free port and their own case directory.

| Item | Test service |
| --- | --- |
| Branch and release | `feat/bounty-suite-governance`, `bf1a082f33294c1c7ba56df8aca8a04df51036f9` from [PR #15](https://github.com/blackmath88/lil-beavrs/pull/15) |
| Base directory | `~/Library/Application Support/LittleBeaverTest` |
| Dedicated checkout | `releases/<full SHA>` under the base, detached at that SHA. The `current` symlink selects the installed release. |
| Case directory | `data/.workbench-case` under the base, independent of release and development checkouts |
| Service | User LaunchAgent `com.blackmath88.little-beaver-test` in the logged-in user's GUI domain, configured under `~/Library/LaunchAgents/` |
| Process | Homebrew Node 25.8.2, launchd parent PID 1, no controlling terminal. PID 19161 after the repeat recovery test. Use status for the current PID. |
| Logs | `~/Library/Logs/LittleBeaverTest/service.log`, rotated at startup, retaining four previous runs |
| PR status at handoff | [PR #15](https://github.com/blackmath88/lil-beavrs/pull/15) merged into main at `1d5c577` on December 2. The service remains pinned to the verified PR head. [PR #16](https://github.com/blackmath88/lil-beavrs/pull/16) contains this runbook and service management script. |

The layout follows Bruh's existing Application Support and per-user LaunchAgent convention. The plist uses RunAtLoad, KeepAlive, five-second throttling, private umask 077 and the persistent data working directory. It executes the installed `beaverctl run`; the wrapper resolves the physical release path before invoking Node. Using the symlink in the Node argument caused the entry-point check to exit successfully without listening during installation.

## Operations

Run as the service owner in the existing login session.

```sh
ctl="$HOME/Library/Application Support/LittleBeaverTest/beaverctl"
"$ctl" status
"$ctl" logs
"$ctl" stop
"$ctl" start
"$ctl" restart
curl --noproxy '*' -fsS http://127.0.0.1:4188/ -o /dev/null
```

Status reports the release and socket owner and checks the workbench title. Stop unloads this one job. Start bootstraps its plist and waits for HTTP readiness. The running job recovered from SIGKILL without a terminal. It was loaded in the GUI domain while its owner was logged in. There was no system-domain job. After reboot, availability requires the user's graphical login. Pre-login startup, logout and a cold reboot were not exercised.

On Blackbird or another authorised Tailscale device, use its existing SSH login to Bruh. Keep the same loopback port at both ends for Host and Origin validation. If local port 4188 is occupied on the client, free it before connecting.

```sh
ssh -NT -o ExitOnForwardFailure=yes -L 127.0.0.1:4188:127.0.0.1:4188 <existing-bruh-ssh-alias>
```

Open **http://127.0.0.1:4188/** on that device. Closing SSH ends the tunnel. Bruh's Tailscale connection and a Blackbird peer were online at verification time. The client-side tunnel was not exercised. The workbench has no direct tailnet or public listener.

## Update and rollback

The installed [management script](../ops/macos/beaverctl) takes a verified full SHA. Run updates from a shell with git, npm, Node 24.12+ and installed Chrome. A new release is cloned into staging. The script runs the locked dependency install, typecheck, tests, demo and browser suite before selecting it. A failed verification leaves the running release in place. Source and dependency caches stay outside case storage.

```sh
"$ctl" update FULL_VERIFIED_COMMIT_SHA
"$ctl" status
"$ctl" rollback
"$ctl" status
```

Rollback selects the previous verified release and restarts the job. The initial install has one release, so no rollback target exists yet. A failed startup after switching triggers restoration of the old release. Release switching does not revert case data. Check journal compatibility before changing versions. Retain previous release directories for rollback. If management was interrupted, inspect the current link, job status and any staging directory. Remove a stale empty .manage directory only after confirming no manager process holds it. Update and rollback between *distinct* releases remain untested on Bruh.

## Verification and operator observations

- The initial installation and the repeat verification used the same release. Typecheck, all 28 tests, the demo and both Chrome workflows passed again after the governance merge. The dedicated checkout installed 16 packages offline from the lockfile with npm ci --offline --ignore-scripts --no-audit --no-fund. Typecheck passed, all 28 automated tests passed, the offline demo passed, and the repository Chrome test passed at 1440 × 960 and 390 × 844.
- A separate Chrome run against the deployed port opened Standard investigation, exercised all five Explorer lenses, used a recorded tool import, accepted a question, rejected a second proposal, saved a draft, inspected the journal and checked the Authority inspector. Intake-only and excluded-subject previews showed denials. Automated tests also exercised backend denials.
- After a forced idle process failure, launchd replaced PID 94079 with 94202 on initial verification and PID 94202 with 19161 on repeat verification. The case generation and complete API projection matched before and after restart, and the managed report remained present. Both disposable cases were erased through the UI. The managed directory was empty afterward.
- The browser observed zero off-origin HTTP requests and zero page exceptions. Direct requests with a mismatched Host or Origin returned 403. No changes to lesson or public deployment workflows appeared against main.
- At desktop width, the selected Catalog API node, source-role conflict and cited register entry are visible together. The assistant controls start below the graph, requiring vertical travel between evidence and proposal actions. The mobile page fit 390 pixels without horizontal scrolling. Larger graph usability remains unmeasured.
- An independent read-only reviewer found a same-revision replacement race in legacy browser and CLI operations. The corrected store compares the inspected journal identity while holding its mutation lock. Regression coverage includes legacy and governed replacements. The reviewer cleared both findings on the deployed commit.

## Data retention and handoff

The private case directory persists across restarts and release switches. Delete a disposable case through Cases to erase its journal, staging file and saved draft. A process failure during a write can leave a stale lock. Follow the [storage recovery procedure](../bounty-suite/README.md#storage-and-retention) before resuming. Independently saved screenshots, exported copies, backups and filesystem snapshots have separate retention. This deployment contains synthetic data only.

Inspection found one pre-existing local repository and one registered worktree there. Its governance checkout remains clean at the original head 202fa07. The session verification checkout retains an untracked synthetic browser harness, bounty-suite/mission-browser.mjs. Its local main branch lagged the merged remote main. No unpublished implementation was identified. The development checkout, its data and the port-4187 process were preserved. The permanent release is clean and detached. Session checkouts, browser verification scratch files and local screenshots are separate from the service.

Recommended next build is [#8, human usability and graph scale](https://github.com/blackmath88/lil-beavrs/issues/8). Measure the path from cited evidence to a reviewed proposal on a larger synthetic case. The [living roadmap](https://github.com/blackmath88/lil-beavrs/issues/14) tracks current status.
