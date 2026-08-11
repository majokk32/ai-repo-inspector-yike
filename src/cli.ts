#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { parseArgs } from "./cli-args.js";
import { reviewRepository } from "./core.js";

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.command !== "review" || !args.repositoryPath) {
    console.error(
      "Usage: inspector review --repo <path> [--base-ref <ref>] [--format <markdown|json>] [--validate <command>]",
    );
    process.exitCode = 1;
    return;
  }

  const format = args.format ?? "markdown";
  const report = await reviewRepository({
    repositoryPath: args.repositoryPath,
    baseRef: args.baseRef,
    validationCommands: args.validations,
    format,
  });
  const outputPath = format === "json" ? "review-report.json" : "review-report.md";
  writeFileSync(outputPath, report, "utf8");
  console.log(`Review report written to ${outputPath}`);
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
});
