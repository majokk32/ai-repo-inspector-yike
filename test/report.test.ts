import { describe, expect, it } from "vitest";
import { jsonReport, markdownReport } from "../src/report.js";

describe("markdownReport", () => {
  it("lists changed files and validation output", () => {
    const report = markdownReport({
      repositoryPath: "/work/sample",
      changedFiles: [{ path: "src/index.ts", status: "modified" }],
      validationResults: [{ command: "npm test", status: "passed", output: "ok" }],
    });

    expect(report).toContain("` src/index.ts ` (modified)");
    expect(report).toContain("npm test");
    expect(report).toContain("Status: **passed**");
    expect(report).toContain("ok");
  });

  it("makes failed validation status visible in the report", () => {
    const report = markdownReport({
      repositoryPath: "/work/sample",
      changedFiles: [],
      validationResults: [
        { command: "npm test", status: "failed", output: "one test failed" },
      ],
    });

    expect(report).toContain("Status: **failed**");
    expect(report).toContain("one test failed");
  });

  it("uses a safe fence when validation output contains Markdown fences", () => {
    const report = markdownReport({
      repositoryPath: "/work/sample",
      changedFiles: [],
      validationResults: [
        { command: "custom check", status: "passed", output: "```\nuntrusted" },
      ],
    });

    expect(report).toContain("````\n```\nuntrusted\n````");
  });

  it("renders dynamic Markdown fields as inline code", () => {
    const report = markdownReport({
      repositoryPath: "/work/\n# injected-heading",
      changedFiles: [
        { path: "![tracking](https://example.test/image)", status: "untracked" },
      ],
      validationResults: [
        { command: "check\n# injected-command", status: "passed", output: "ok" },
      ],
    });

    expect(report).toContain(
      "# Review Report: ` /work/\\n# injected-heading `",
    );
    expect(report).toContain(
      "- ` ![tracking](https://example.test/image) ` (untracked)",
    );
    expect(report).toContain("### ` check\\n# injected-command `");
    expect(report).not.toContain("\n# injected-heading");
    expect(report).not.toContain("\n# injected-command");
  });
});

describe("jsonReport", () => {
  it("returns a machine-readable representation of the review", () => {
    const input = {
      repositoryPath: "/work/sample",
      changedFiles: [{ path: "src/index.ts", status: "modified" as const }],
      validationResults: [
        { command: "npm test", status: "passed" as const, output: "ok" },
      ],
    };

    expect(JSON.parse(jsonReport(input))).toEqual(input);
  });
});
