import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cliPath = join(projectRoot, "src/cli.ts");
const tsxLoader = pathToFileURL(
  join(projectRoot, "node_modules/tsx/dist/loader.mjs"),
).href;

type Fixture = {
  root: string;
  repositoryPath: string;
  outputPath: string;
};

function runGit(repositoryPath: string, args: string[]): void {
  execFileSync("git", args, { cwd: repositoryPath, stdio: "ignore" });
}

function createFixture(): Fixture {
  const root = mkdtempSync(join(tmpdir(), "repo-inspector-cli-"));
  const repositoryPath = join(root, "repository with spaces");
  const outputPath = join(root, "cli output");
  mkdirSync(repositoryPath);
  mkdirSync(outputPath);

  runGit(repositoryPath, ["init", "-b", "main"]);
  runGit(repositoryPath, ["config", "user.email", "test@example.com"]);
  runGit(repositoryPath, ["config", "user.name", "Test User"]);
  writeFileSync(join(repositoryPath, "tracked.txt"), "initial\n");
  runGit(repositoryPath, ["add", "tracked.txt"]);
  runGit(repositoryPath, ["commit", "-m", "initial"]);
  writeFileSync(join(repositoryPath, "working change.txt"), "untracked\n");

  return { root, repositoryPath, outputPath };
}

function runCli(outputPath: string, args: string[]) {
  const result = spawnSync(
    process.execPath,
    ["--import", tsxLoader, cliPath, ...args],
    {
      cwd: outputPath,
      encoding: "utf8",
      timeout: 15_000,
    },
  );

  if (result.error) {
    throw result.error;
  }
  return result;
}

describe("CLI", () => {
  it("writes Markdown by default through the real CLI entrypoint", () => {
    const fixture = createFixture();

    try {
      const result = runCli(fixture.outputPath, [
        "review",
        "--repo",
        fixture.repositoryPath,
      ]);

      expect(result.status).toBe(0);
      expect(result.stderr).toBe("");
      expect(result.stdout).toContain(
        "Review report written to review-report.md",
      );
      expect(existsSync(join(fixture.outputPath, "review-report.json"))).toBe(
        false,
      );

      const report = readFileSync(
        join(fixture.outputPath, "review-report.md"),
        "utf8",
      );
      expect(report).toContain(`# Review Report: \` ${fixture.repositoryPath} \``);
      expect(report).toContain("` working change.txt ` (untracked)");
    } finally {
      rmSync(fixture.root, { recursive: true, force: true });
    }
  });

  it("preserves a repository path containing spaces in JSON output", () => {
    const fixture = createFixture();

    try {
      const result = runCli(fixture.outputPath, [
        "review",
        "--repo",
        fixture.repositoryPath,
        "--format",
        "json",
      ]);

      expect(result.status).toBe(0);
      expect(result.stderr).toBe("");
      expect(result.stdout).toContain(
        "Review report written to review-report.json",
      );
      expect(existsSync(join(fixture.outputPath, "review-report.md"))).toBe(
        false,
      );

      const report = JSON.parse(
        readFileSync(join(fixture.outputPath, "review-report.json"), "utf8"),
      );
      expect(report).toEqual({
        repositoryPath: fixture.repositoryPath,
        changedFiles: [{ path: "working change.txt", status: "untracked" }],
        validationResults: [],
      });
    } finally {
      rmSync(fixture.root, { recursive: true, force: true });
    }
  });

  it("rejects an unsupported format with exit code 1 and no report", () => {
    const fixture = createFixture();

    try {
      const result = runCli(fixture.outputPath, [
        "review",
        "--repo",
        fixture.repositoryPath,
        "--format",
        "xml",
      ]);

      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("Error: Unsupported format: xml");
      expect(existsSync(join(fixture.outputPath, "review-report.md"))).toBe(
        false,
      );
      expect(existsSync(join(fixture.outputPath, "review-report.json"))).toBe(
        false,
      );
    } finally {
      rmSync(fixture.root, { recursive: true, force: true });
    }
  });

  it("records a failed validation without crashing the CLI", () => {
    const fixture = createFixture();
    const node = JSON.stringify(process.execPath);
    const failingCommand = `${node} -e "console.error('expected validation failure');process.exit(7)"`;

    try {
      const result = runCli(fixture.outputPath, [
        "review",
        "--repo",
        fixture.repositoryPath,
        "--validate",
        failingCommand,
      ]);

      // Validation failure is report data; the inspector itself completed.
      expect(result.status).toBe(0);
      expect(result.stderr).toBe("");
      expect(result.stdout).toContain(
        "Review report written to review-report.md",
      );

      const report = readFileSync(
        join(fixture.outputPath, "review-report.md"),
        "utf8",
      );
      expect(report).toContain("Status: **failed**");
      expect(report).toContain("expected validation failure");
    } finally {
      rmSync(fixture.root, { recursive: true, force: true });
    }
  });
});
