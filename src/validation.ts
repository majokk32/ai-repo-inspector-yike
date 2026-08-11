import { exec } from "node:child_process";
import type { ValidationResult } from "./types.js";

export function runValidation(command: string, cwd: string): Promise<ValidationResult> {
  return new Promise((resolve) => {
    exec(
      command,
      { cwd, timeout: 60_000, maxBuffer: 1_000_000 },
      (error, stdout, stderr) => {
        const processOutput = [stdout, stderr]
          .filter(Boolean)
          .map((part) => part.trimEnd())
          .join("\n");

        resolve({
          command,
          status: error ? "failed" : "passed",
          output: processOutput || error?.message || "",
        });
      },
    );
  });
}

export async function runValidations(commands: string[], cwd: string): Promise<ValidationResult[]> {
  const results: ValidationResult[] = [];
  for (const command of commands) {
    results.push(await runValidation(command, cwd));
  }
  return results;
}
