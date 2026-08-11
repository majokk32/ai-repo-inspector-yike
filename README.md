# Repository Inspector

This is a small TypeScript developer tool that inspects changes in a Git
repository, runs optional validation commands, and produces a Markdown or JSON
report. It can be used from a command line or exposed to AI clients through
MCP.

## Your task

Investigate the repository and improve it as you judge best. The starter works
for a narrow happy path, but production use may expose correctness, safety,
reliability, contract, output, documentation, or testing weaknesses.

You are not expected to finish everything. We care about how you investigate,
prioritize, implement, verify, and explain a meaningful scope.

## Product decision

This tool may be used directly by developers and by AI coding agents. Decide
whether its production interface should be **CLI-first**, **MCP-first**, or
**hybrid**. Implement improvements consistent with your decision.

There is no preferred label. Explain:

- The primary user and execution environment you assumed.
- The trust boundary and allowed capabilities.
- Reliability, discoverability, latency/context, and output-size tradeoffs.
- How the interfaces you continue to advertise stay behaviorally consistent.
- What evidence would change your decision.

## Time and rules

- Maximum **90 focused minutes** within 48 hours of receiving the invitation.
- Use AI coding tools freely. Verify their work and document at least one
  suggestion you corrected or rejected.
- Work in your own repository created from this template.
- Commit as you work and complete `SUBMISSION.md` in your final commit.
- Completion is not required. Accurate scope and verification matter more than
  a large diff.

## Setup

```bash
npm install
npm run typecheck
npm test
```

## CLI

```bash
npm run inspector -- review --repo ./path/to/repo --format markdown
npm run inspector -- review --repo "./path with spaces/to/repo" --format json
npm run inspector -- review --repo ./path/to/repo --validate "npm test"
```

The report is written to `review-report.md` or `review-report.json`, according
to the selected format. Unknown options, missing option values, and unsupported
formats are rejected instead of being silently ignored.

If `--base-ref` is omitted, the inspector uses a local `main` branch, then
`master`, and finally `HEAD` when neither conventional branch exists. Git
filenames are parsed with NUL delimiters so tabs and newlines are preserved.

Validation commands run sequentially with a 60-second timeout and a 1 MB
per-stream buffer limit. A failed validation is recorded as report data; the
CLI still exits successfully when inspection and report generation complete.

### Interface policy

This implementation is **CLI-first**. The primary user is a developer running
the inspector in a trusted local shell, so validation commands remain an
explicit CLI capability. The MCP adapter is intentionally read-only: it can
inspect Git changes, but it does not accept or execute model-supplied shell
commands. Both interfaces share the same core Git inspection and Markdown
reporting behavior. JSON is an explicitly CLI-only serialization; MCP remains
Markdown-only to keep its contract narrow.

## MCP

Start the stdio server with:

```bash
npm run mcp-server
```

It exposes a `review_repository` tool. Inspect the implementation to determine
its current input contract and whether it is suitable for the production model
you propose.

The MCP tool accepts `repo_path` and an optional `baseRef`; it does not expose
the CLI's validation-command capability.

## Project layout

```text
src/core.ts         shared review orchestration
src/cli.ts          command-line adapter
src/cli-args.ts     command-line parsing and validation
src/mcp-server.ts   MCP adapter
src/git.ts          Git inspection
src/validation.ts   validation execution
src/report.ts       Markdown and JSON report generation
test/               regression and integration tests
```

When finished, submit via **Security → Report a vulnerability** on this
repo — see `SECURITY.md` for exactly what to include. Do not reply by email;
that submission channel is not monitored.
