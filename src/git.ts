import { execFileSync } from "node:child_process";
import type { ChangedFile } from "./types.js";

function git(repositoryPath: string, args: string[]): string {
  return execFileSync("git", args, {
    cwd: repositoryPath,
    encoding: "utf8",
  }).trim();
}

function parseNameStatus(output: string): ChangedFile[] {
  return output
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [code, ...pathParts] = line.split("\t");
      const status = code.startsWith("A")
        ? "added"
        : code.startsWith("D")
          ? "deleted"
          : "modified";

      // Rename and copy records contain old and new paths. Report the current path.
      return { path: pathParts.at(-1) ?? "", status };
    });
}

export function changedFiles(repositoryPath: string, baseRef?: string): ChangedFile[] {
  const base = baseRef ?? "main";
  const mergeBase = git(repositoryPath, ["merge-base", "--", base, "HEAD"]);

  // Comparing the merge base with the working tree includes committed, staged,
  // and unstaged tracked changes in one coherent view.
  const tracked = parseNameStatus(
    git(repositoryPath, ["diff", "--name-status", "--find-renames", mergeBase]),
  );
  const untracked = git(repositoryPath, [
    "ls-files",
    "--others",
    "--exclude-standard",
  ])
    .split("\n")
    .filter(Boolean)
    .map((path) => ({ path, status: "untracked" as const }));

  return [...tracked, ...untracked].sort((left, right) =>
    left.path.localeCompare(right.path),
  );
}
