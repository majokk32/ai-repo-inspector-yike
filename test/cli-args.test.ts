import { describe, expect, it } from "vitest";
import { parseArgs } from "../src/cli-args.js";

describe("parseArgs", () => {
  it("preserves repository paths containing spaces and repeated validations", () => {
    expect(
      parseArgs([
        "review",
        "--repo",
        "/work/repository with spaces",
        "--format",
        "json",
        "--validate",
        "npm test",
        "--validate",
        "npm run typecheck",
      ]),
    ).toEqual({
      command: "review",
      repositoryPath: "/work/repository with spaces",
      format: "json",
      validations: ["npm test", "npm run typecheck"],
    });
  });

  it("rejects missing option values", () => {
    expect(() => parseArgs(["review", "--repo"])).toThrow(
      "Missing value for --repo",
    );
  });

  it("rejects unsupported formats and unknown arguments", () => {
    expect(() => parseArgs(["review", "--format", "xml"])).toThrow(
      "Unsupported format: xml",
    );
    expect(() => parseArgs(["review", "--verbose"])).toThrow(
      "Unknown argument: --verbose",
    );
  });
});
