# Submission

## What did you investigate first, and why?

I first ran the documented baseline (`typecheck`, `build`, and tests), then
traced both adapters through `core.ts`, Git inspection, validation execution,
and report generation. I prioritized the execution path and trust boundary
because this tool accepts repository paths and can launch commands.

Three manual smoke checks exposed gaps not covered by the single starter test:

- A real uncommitted `package-lock.json` change was absent from the report.
- A failing validation command rejected the entire review instead of producing
  a failed validation result.
- `--format json` still produced Markdown.

## What did you choose to implement or fix?

- Changed Git inspection to compare the merge base with the working tree, so
  committed, staged, unstaged, deleted, and untracked files are represented.
- Made validation failures first-class results instead of fatal exceptions,
  added a 60-second timeout and 1 MB output bound, and displayed pass/fail
  status explicitly in Markdown reports.
- Chose a CLI-first capability model. CLI users may explicitly request local
  validation commands, while MCP is a read-only Git-inspection adapter and no
  longer accepts model-supplied shell commands.
- Fixed the MCP contract mismatch where the schema exposed `repo_path` but the
  implementation read `repoPath`.
- Scoped Vitest to source tests so compiled tests under `dist/` are not run a
  second time after `npm run build`.
- Added focused Git, validation, and reporting tests.

## What did you intentionally not do?

I did not implement the advertised JSON format, refactor all CLI argument
parsing, propagate failed validations to the CLI process exit code, or build a
general command sandbox. Those are useful follow-ups, but widening the diff
would have reduced the time available to verify the core correctness and MCP
trust-boundary fixes. I also did not run `npm audit fix`; changing the locked
dependency graph automatically was outside the selected scope.

## Interface decision

- Decision: **CLI-first**, with a restricted read-only MCP adapter.
- Primary user and execution environment: A developer reviewing a local Git
  checkout from a trusted shell on Node.js 20 or newer. AI coding agents are a
  secondary user through MCP.
- Trust boundary and allowed capabilities: The local CLI user may explicitly
  request validation commands because they already control the shell. MCP input
  is model-controlled and may select a repository/base reference, but it cannot
  launch arbitrary validation commands.
- Reliability, discoverability, latency/context, and output tradeoffs: CLI is
  transparent, scriptable, and keeps full reports outside an LLM context
  window. MCP is easier for agents to discover and avoids an extra CLI parsing
  step, but broad command execution and unbounded report content would create a
  larger privilege and context-size risk.
- How supported interfaces remain consistent: Both call the same
  `reviewRepository` orchestration and share Git-status and Markdown-report
  behavior. The CLI deliberately exposes an additional trusted-user validation
  capability, and that difference is documented.
- Evidence that would change this decision: Strong usage evidence that agents
  need validations, together with a sandboxed worker, administrator-defined
  command allowlist, repository-root policy, output limits, and audit logging,
  would justify a fully hybrid interface.

## How did you use an AI coding agent?

I used Codex to inspect the repository, enumerate candidate failures, run
baseline and adversarial smoke checks, propose a scoped plan, implement the
patches, and generate tests. I did not treat an agent completion message as
evidence: I reviewed the diff, ran the full checks, and repeated the exact
manual scenarios that failed before the change.

## Where did you check, correct, or reject an AI suggestion? (required)

The agent initially suggested also implementing JSON output and fixing broader
CLI parsing. I rejected that scope expansion after the smoke tests showed that
lost working-tree changes, fatal validation failures, and MCP command execution
were more important. During the first patch attempt, a context mismatch forced
me to re-open `mcp-server.ts`; that review exposed the additional
`repo_path`/`repoPath` contract bug, which I corrected rather than forcing the
original patch assumption.

## Commands used to verify the result, with outcomes

- `npm install --cache /private/tmp/ai-repo-inspector-npm-cache` — dependencies
  installed successfully after moving the cache to a writable location.
- `npm run typecheck` — passed.
- `npm run build` — passed.
- `npm test` — 3 test files and 7 tests passed.
- `git diff --check` — passed with no whitespace errors.
- `node dist/src/cli.js review --repo <this-repo>` — the report included the
  actual modified and untracked working-tree files.
- `node dist/src/cli.js review --repo <this-repo> --validate false` — completed
  without crashing and produced `Status: failed` in the Markdown report.

## A blocker you hit and how you approached it

The first `npm install` stalled because the restricted environment could not
use its normal network/cache/log path. I stopped the hung process rather than
waiting indefinitely, reran installation with a writable temporary npm cache
and explicit network permission, and then verified that the unintended local
lockfile rewrite was not included in the implementation diff.

## Known limitations and the next three things you would do

1. Fix CLI argument parsing for paths containing spaces and either implement
   JSON output or reject the unsupported format explicitly.
2. Add repository-root authorization, NUL-delimited Git parsing for unusual
   filenames, structured Git errors, cancellation, and report-output limits.
3. If MCP validations become a product requirement, run only administrator-
   allowlisted commands in a sandboxed worker with resource limits and audit
   logs; otherwise keep MCP read-only.

## Approximate focused-work time

- Start: 2026-08-11 14:09 PDT
- Finish: 2026-08-11 14:31 PDT (approximately 22 minutes)
