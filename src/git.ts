import { execFileSync } from "node:child_process";
import type { ChangedFile } from "./types.js";

function git(repositoryPath: string, args: string[]): string {
  return execFileSync("git", args, {
    cwd: repositoryPath,
    encoding: "utf8",
  });
}

function parseNameStatus(output: string): ChangedFile[] {
  const fields = output.split("\0");
  if (fields.at(-1) === "") {
    fields.pop();
  }

  const files: ChangedFile[] = [];
  for (let index = 0; index < fields.length; ) {
    const code = fields[index++];
    const oldOrCurrentPath = fields[index++];
    const isRenameOrCopy = code?.startsWith("R") || code?.startsWith("C");
    const path = isRenameOrCopy ? fields[index++] : oldOrCurrentPath;

    if (!code || path === undefined) {
      throw new Error("Unexpected NUL-delimited output from git diff --name-status");
    }

    const status = code.startsWith("A")
      ? "added"
      : code.startsWith("D")
        ? "deleted"
        : "modified";

    // Rename and copy records contain old and new paths. Report the current path.
    files.push({ path, status });
  }

  return files;
}

function refExists(repositoryPath: string, ref: string): boolean {
  try {
    execFileSync(
      "git",
      ["rev-parse", "--verify", "--quiet", "--end-of-options", `${ref}^{commit}`],
      { cwd: repositoryPath, stdio: "ignore" },
    );
    return true;
  } catch {
    return false;
  }
}

function defaultBaseRef(repositoryPath: string): string {
  if (refExists(repositoryPath, "main")) {
    return "main";
  }
  if (refExists(repositoryPath, "master")) {
    return "master";
  }
  return "HEAD";
}

export function changedFiles(repositoryPath: string, baseRef?: string): ChangedFile[] {
  const base = baseRef ?? defaultBaseRef(repositoryPath);
  const mergeBase = git(repositoryPath, ["merge-base", "--", base, "HEAD"]).trim();

  // Comparing the merge base with the working tree includes committed, staged,
  // and unstaged tracked changes in one coherent view.
  const tracked = parseNameStatus(
    git(repositoryPath, [
      "diff",
      "--name-status",
      "-z",
      "--find-renames",
      mergeBase,
    ]),
  );
  const untracked = git(repositoryPath, [
    "ls-files",
    "-z",
    "--others",
    "--exclude-standard",
  ])
    .split("\0")
    .filter(Boolean)
    .map((path) => ({ path, status: "untracked" as const }));

  return [...tracked, ...untracked].sort((left, right) =>
    left.path.localeCompare(right.path),
  );
}
