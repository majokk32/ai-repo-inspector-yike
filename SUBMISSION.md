# Submission

## What did you investigate first, and why?

I first ran the documented setup and checks, then ran the build and traced both
adapters through `core.ts`, Git inspection, validation execution, and report
generation. I prioritized the execution path and trust boundary because this
tool accepts repository paths and can launch commands.

Three manual smoke checks exposed gaps not covered by the single starter test:

- A real uncommitted `package-lock.json` change was absent from the report.
- A failing validation command rejected the entire review instead of producing
  a failed validation result.
- `--format json` still produced a Markdown file, and a quoted repository path
  containing spaces was truncated.

I also compared the MCP schema with its handler and inspected the compiled
layout. That found a `repo_path`/`repoPath` mismatch and a package `bin` path
that did not point to the file emitted by the current TypeScript configuration.

## What did you choose to implement or fix?

- Changed Git inspection to compare the merge base with the working tree, so
  committed, staged, unstaged, deleted, and untracked files are represented.
  NUL-delimited parsing now preserves tabs/newlines in legal filenames and
  reports the current path for renames. The default base falls back from
  `main` to `master`, then `HEAD`.
- Made validation failures first-class results instead of fatal exceptions,
  added a 60-second timeout and 1 MB per-stream buffer bound, and displayed
  pass/fail status explicitly in reports. Timeout and output-limit failures now
  retain partial output and explain which operational limit was reached.
- Implemented the advertised JSON format across the shared core and CLI. The
  CLI now writes `review-report.json` for JSON and `review-report.md` for
  Markdown.
- Extracted strict CLI parsing that preserves paths containing spaces and
  rejects missing values, unknown options, and unsupported formats. I also
  corrected the package `bin` path to the actual build output.
- Chose a CLI-first capability model. CLI users may explicitly request local
  validation commands, while MCP cannot execute model-supplied shell commands.
- Fixed the MCP input mismatch and added a real stdio integration test that
  initializes a client, inspects the published schema, and calls the tool with
  `repo_path` against a temporary Git repository. The tool also publishes
  explicit read-only, non-destructive, idempotent, closed-world MCP hints.
- Rendered dynamic paths and command labels as safe inline code and
  prevented validation output containing backticks from breaking Markdown code
  fences. I also scoped Vitest to source tests so compiled tests are not
  duplicated and added focused regression tests for the repaired contracts.
- Added real CLI subprocess coverage for Markdown, JSON, paths with spaces,
  rejected formats, and failed-validation exit semantics. I also refreshed five
  vulnerable transitive lockfile entries within their existing dependency
  ranges and verified a clean install reports zero advisories. After the remote
  workflow exposed a deprecated Action runtime warning, I updated the official
  checkout/setup actions from v4 to v7 while retaining Node 20 as the project's
  tested runtime.

## What did you intentionally not do?

I did not build repository-root authorization or a general command sandbox,
automatically discover every possible custom default-branch name, change the
CLI's default exit status based on failed validations, or add every operational
control described below. Those changes need explicit product semantics and
more adversarial testing than the timebox allowed. I also did not run automatic
`npm audit fix`; I reviewed its proposed changes in a disposable clone and made
only the targeted transitive updates that the clean install and full suite
verified.

## Interface decision

- Decision: **CLI-first**, with a shell-free MCP adapter.
- Primary user and execution environment: A developer reviewing a local Git
  checkout from a trusted shell on Node.js 20 or newer. AI coding agents are a
  secondary user through MCP.
- Trust boundary and allowed capabilities: The local CLI user may explicitly
  request validation commands because they already control the shell. MCP input
  is model-controlled and may select a repository/base reference, but it cannot
  launch validation commands. "Shell-free" does not mean fully isolated: until
  a root policy is added, an MCP caller can still request arbitrary accessible
  Git repositories and learn their changed filenames.
- Reliability, discoverability, latency/context, and output tradeoffs: CLI is
  transparent, scriptable, and keeps full reports outside an LLM context
  window. MCP is easier for agents to discover and avoids an extra CLI parsing
  step, but broad command execution and unbounded report content would create a
  larger privilege and context-size risk.
- How supported interfaces remain consistent: Both call the same
  `reviewRepository` orchestration and share Git semantics and default Markdown
  reporting. JSON is a documented CLI-only serialization, and validation is a
  documented trusted-CLI-only capability; the MCP schema and integration test
  enforce those narrower boundaries.
- Evidence that would change this decision: Strong usage evidence that agents
  need validations, together with a sandboxed worker, administrator-defined
  command allowlist, repository-root policy, output limits, and audit logging,
  would justify a fully hybrid interface.

## How did you use an AI coding agent?

I used Codex to inspect the repository, enumerate candidate failures, run
baseline and adversarial smoke checks, propose a scoped plan, implement
patches, and generate tests. I did not treat an agent completion message as
evidence: I reviewed the diff, ran the full checks, and repeated the exact
manual scenarios that failed before the changes.

## Where did you check, correct, or reject an AI suggestion? (required)

One proposed direction was to retain model-triggered MCP validation commands
and add a lightweight command filter or general sandbox. I rejected that
suggestion because string filtering is not a meaningful shell-security
boundary, while a real sandbox would also require repository authorization,
process isolation, administrator-controlled policies, resource limits, and
audit logging. Within this assessment's timebox, I chose the smaller enforceable
contract: validations remain available to the trusted local CLI, while MCP is
limited to Git inspection.

I also checked generated changes against the actual build layout rather than
assuming the existing package metadata was correct; that review found and
corrected the stale `dist/cli.js` bin target to `dist/src/cli.js`.

Later, npm suggested a broad automatic `audit fix`. Its dry run included
unrelated optional-package churn, so I rejected that patch shape. I reproduced
the update in a disposable clone, selected only five patched transitive
versions already allowed by their parent ranges, preserved unrelated lockfile
metadata, and accepted the change only after `npm ci`, the full suite, and a
zero-advisory audit succeeded.

## Commands used to verify the result, with outcomes

- `npm install --cache /private/tmp/ai-repo-inspector-npm-cache` — dependencies
  installed successfully after moving the cache to a writable location.
- `npm ci --cache /private/tmp/ai-repo-inspector-npm-cache` — clean installation
  of 199 packages completed and reported zero vulnerabilities.
- `npm audit --json --cache /private/tmp/ai-repo-inspector-npm-cache` — passed
  with zero production or development advisories after the targeted refresh.
- `npm run typecheck` — passed.
- `npm run build` — passed and emitted the corrected CLI entrypoint.
- `npm test` — 7 test files and 26 tests passed, including real CLI subprocess
  tests and an MCP stdio initialize/list-tools/call-tool round trip.
- `git diff --check` — passed with no whitespace errors.
- The three new Git regression scenarios failed against the prior
  line-delimited implementation, then passed after NUL parsing and base
  fallback were implemented. They cover control characters, rename/current
  paths, and a `master`-only repository with a feature commit.
- Built CLI with a quoted temporary repository path and `--format json` — wrote
  `review-report.json`; `JSON.parse` succeeded and retained the complete path.
- Built CLI with the same path and `--format markdown --validate false` —
  completed without crashing and produced `Status: **failed**` in
  `review-report.md`.
- `node dist/src/cli.js review --repo . --format xml` — rejected the unsupported
  format with exit code 1.
- GitHub Actions `build-and-test` — passed independently on the pushed commits;
  the final workflow refresh also removed the deprecated Action-runtime
  warning.

## A blocker you hit and how you approached it

The first `npm install` stalled because the restricted environment could not
use its normal network/cache/log path. I stopped the hung process rather than
waiting indefinitely, reran installation with a writable temporary npm cache
and explicit network permission, and then verified that the unintended local
platform-metadata rewrite was not included. The later intentional security
refresh was investigated and committed separately.

## Known limitations and the next three things you would do

1. Enforce an administrator-configured repository root using canonical
   realpaths for MCP, and return structured errors for invalid repositories and
   base references.
2. Add configurable/custom default-branch discovery beyond `main`/`master`,
   plus cancellation, process-tree termination, and aggregate command/report
   limits.
3. Add an opt-in `--fail-on-validation-error` mode for CI users without
   changing the report-oriented default, and add a packaged-binary smoke test
   to CI.

## Approximate focused-work time

- Session 1: 2026-08-11 14:09–14:50 PDT (approximately 41 minutes)
- Session 2: 2026-08-11 15:05–15:21 PDT (approximately 16 minutes)
- Total focused time: approximately 57 minutes
