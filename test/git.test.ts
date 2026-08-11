import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { changedFiles } from "../src/git.js";

function runGit(repositoryPath: string, args: string[]): void {
  execFileSync("git", args, { cwd: repositoryPath, stdio: "ignore" });
}

function createRepository(initialBranch = "main"): string {
  const repositoryPath = mkdtempSync(join(tmpdir(), "repo-inspector-git-"));
  runGit(repositoryPath, ["init", "-b", initialBranch]);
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

  it("preserves tabs and newlines in tracked and untracked file names", () => {
    const repositoryPath = createRepository();
    const trackedPath = "tracked\twith\ncontrols.txt";
    const untrackedPath = "untracked\twith\ncontrols.txt";

    try {
      writeFileSync(join(repositoryPath, trackedPath), "initial\n");
      runGit(repositoryPath, ["add", trackedPath]);
      runGit(repositoryPath, ["commit", "-m", "add unusual file name"]);

      writeFileSync(join(repositoryPath, trackedPath), "changed\n");
      writeFileSync(join(repositoryPath, untrackedPath), "new\n");

      expect(changedFiles(repositoryPath)).toEqual([
        { path: trackedPath, status: "modified" },
        { path: untrackedPath, status: "untracked" },
      ]);
    } finally {
      rmSync(repositoryPath, { recursive: true, force: true });
    }
  });

  it("reports the current path of a renamed file", () => {
    const repositoryPath = createRepository();
    const currentPath = "current\tname\nwith-controls.txt";

    try {
      renameSync(
        join(repositoryPath, "tracked.txt"),
        join(repositoryPath, currentPath),
      );
      runGit(repositoryPath, ["add", "-A"]);

      expect(changedFiles(repositoryPath)).toContainEqual({
        path: currentPath,
        status: "modified",
      });
    } finally {
      rmSync(repositoryPath, { recursive: true, force: true });
    }
  });

  it("uses master as the default base when the repository has no main branch", () => {
    const repositoryPath = createRepository("master");

    try {
      runGit(repositoryPath, ["switch", "-c", "feature"]);
      writeFileSync(join(repositoryPath, "feature.txt"), "new\n");
      runGit(repositoryPath, ["add", "feature.txt"]);
      runGit(repositoryPath, ["commit", "-m", "feature"]);
      writeFileSync(join(repositoryPath, "tracked.txt"), "changed\n");

      const files = changedFiles(repositoryPath);
      expect(files).toContainEqual({
        path: "feature.txt",
        status: "added",
      });
      expect(files).toContainEqual({
        path: "tracked.txt",
        status: "modified",
      });
    } finally {
      rmSync(repositoryPath, { recursive: true, force: true });
    }
  });
});
