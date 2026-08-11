import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { reviewRepository } from "../src/core.js";

function runGit(repositoryPath: string, args: string[]): void {
  execFileSync("git", args, { cwd: repositoryPath, stdio: "ignore" });
}

function createRepository(): string {
  const repositoryPath = mkdtempSync(join(tmpdir(), "repo-inspector-core-"));
  runGit(repositoryPath, ["init", "-b", "main"]);
  runGit(repositoryPath, ["config", "user.email", "test@example.com"]);
  runGit(repositoryPath, ["config", "user.name", "Test User"]);
  writeFileSync(join(repositoryPath, "tracked.txt"), "initial\n");
  runGit(repositoryPath, ["add", "tracked.txt"]);
  runGit(repositoryPath, ["commit", "-m", "initial"]);
  return repositoryPath;
}

describe("reviewRepository", () => {
  it("honors the requested JSON format across the shared core", async () => {
    const repositoryPath = createRepository();

    try {
      writeFileSync(join(repositoryPath, "new.txt"), "untracked\n");
      const report = await reviewRepository({ repositoryPath, format: "json" });

      expect(JSON.parse(report)).toEqual({
        repositoryPath,
        changedFiles: [{ path: "new.txt", status: "untracked" }],
        validationResults: [],
      });
    } finally {
      rmSync(repositoryPath, { recursive: true, force: true });
    }
  });
});
