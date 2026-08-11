import { exec, type ExecException } from "node:child_process";
import type { ValidationResult } from "./types.js";

const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_BUFFER_BYTES = 1_000_000;

export type ValidationOptions = {
  timeoutMs?: number;
  maxBufferBytes?: number;
};

function failureDiagnostic(
  error: ExecException | null,
  timeoutMs: number,
  maxBufferBytes: number,
): string {
  if (String(error?.code) === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
    return `[inspector] Validation output exceeded ${maxBufferBytes} bytes per stream.`;
  }
  if (error?.killed) {
    return `[inspector] Validation timed out after ${timeoutMs} ms.`;
  }
  return "";
}

export function runValidation(
  command: string,
  cwd: string,
  options: ValidationOptions = {},
): Promise<ValidationResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBufferBytes = options.maxBufferBytes ?? DEFAULT_MAX_BUFFER_BYTES;

  return new Promise((resolve) => {
    exec(
      command,
      { cwd, timeout: timeoutMs, maxBuffer: maxBufferBytes },
      (error, stdout, stderr) => {
        const processOutput = [stdout, stderr]
          .map((part) => part.trimEnd())
          .filter(Boolean)
          .join("\n");
        const diagnostic = failureDiagnostic(error, timeoutMs, maxBufferBytes);
        const fallbackError = processOutput ? "" : error?.message;

        resolve({
          command,
          status: error ? "failed" : "passed",
          output: [processOutput, diagnostic || fallbackError]
            .filter(Boolean)
            .join("\n"),
        });
      },
    );
  });
}

export async function runValidations(
  commands: string[],
  cwd: string,
  options: ValidationOptions = {},
): Promise<ValidationResult[]> {
  const results: ValidationResult[] = [];
  for (const command of commands) {
    results.push(await runValidation(command, cwd, options));
  }
  return results;
}
