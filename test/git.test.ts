import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { changedFiles } from "../src/git.js";

function runGit(repositoryPath: string, args: string[]): void {
  execFileSync("git", args, { cwd: repositoryPath, stdio: "ignore" });
}

function createRepository(): string {
  const repositoryPath = mkdtempSync(join(tmpdir(), "repo-inspector-git-"));
  runGit(repositoryPath, ["init", "-b", "main"]);
  runGit(repositoryPath, ["config", "user.email", "test@example.com"]);
  runGit(repositoryPath, ["config", "user.name", "Test User"]);

  writeFileSync(join(repositoryPath, "tracked.txt"), "initial\n");
  writeFileSync(join(repositoryPath, "deleted.txt"), "initial\n");
  runGit(repositoryPath, ["add", "."]);
  runGit(repositoryPath, ["commit", "-m", "initial"]);
  return repositoryPath;
}

describe("changedFiles", () => {
  it("includes staged, unstaged, deleted, and untracked files", () => {
    const repositoryPath = createRepository();

    try {
      writeFileSync(join(repositoryPath, "tracked.txt"), "changed\n");
      runGit(repositoryPath, ["add", "tracked.txt"]);
      unlinkSync(join(repositoryPath, "deleted.txt"));
      writeFileSync(join(repositoryPath, "untracked.txt"), "new\n");

      expect(changedFiles(repositoryPath)).toEqual([
        { path: "deleted.txt", status: "deleted" },
        { path: "tracked.txt", status: "modified" },
        { path: "untracked.txt", status: "untracked" },
      ]);
    } finally {
      rmSync(repositoryPath, { recursive: true, force: true });
    }
  });

  it("includes changes committed after the base reference", () => {
    const repositoryPath = createRepository();

    try {
      runGit(repositoryPath, ["switch", "-c", "feature"]);
      writeFileSync(join(repositoryPath, "feature.txt"), "new\n");
      runGit(repositoryPath, ["add", "feature.txt"]);
      runGit(repositoryPath, ["commit", "-m", "feature"]);

      expect(changedFiles(repositoryPath, "main")).toContainEqual({
        path: "feature.txt",
        status: "added",
      });
    } finally {
      rmSync(repositoryPath, { recursive: true, force: true });
    }
  });
});
