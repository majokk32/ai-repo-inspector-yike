import type { ChangedFile, ValidationResult } from "./types.js";

export type ReportInput = {
  repositoryPath: string;
  changedFiles: ChangedFile[];
  validationResults: ValidationResult[];
};

function codeFence(output: string): string {
  const longestRun = Math.max(
    2,
    ...(output.match(/`+/g) ?? []).map((run) => run.length),
  );
  return "`".repeat(longestRun + 1);
}

function inlineCode(value: string): string {
  const singleLine = value.replaceAll("\r", "\\r").replaceAll("\n", "\\n");
  const longestRun = Math.max(
    0,
    ...(singleLine.match(/`+/g) ?? []).map((run) => run.length),
  );
  const fence = "`".repeat(longestRun + 1);
  return `${fence} ${singleLine} ${fence}`;
}

export function markdownReport(input: ReportInput): string {
  const lines = [
    `# Review Report: ${inlineCode(input.repositoryPath)}`,
    "",
    "## Changed files",
  ];
  for (const file of input.changedFiles) {
    lines.push(`- ${inlineCode(file.path)} (${file.status})`);
  }
  lines.push("", "## Validation output");
  for (const result of input.validationResults) {
    const fence = codeFence(result.output);
    lines.push(
      `### ${inlineCode(result.command)}`,
      `Status: **${result.status}**`,
      fence,
      result.output,
      fence,
    );
  }
  return lines.join("\n");
}

export function jsonReport(input: ReportInput): string {
  return JSON.stringify(input, null, 2);
}
