import { describe, expect, it } from "vitest";
import { runValidation, runValidations } from "../src/validation.js";

const node = JSON.stringify(process.execPath);

describe("runValidation", () => {
  it("captures successful command output", async () => {
    const result = await runValidation(
      `${node} -e "console.log('ok')"`,
      process.cwd(),
    );

    expect(result.status).toBe("passed");
    expect(result.output).toContain("ok");
  });

  it("reports a failed command instead of rejecting the review", async () => {
    const result = await runValidation(
      `${node} -e "console.error('boom'); process.exit(2)"`,
      process.cwd(),
    );

    expect(result.status).toBe("failed");
    expect(result.output).toContain("boom");
  });

  it("continues with later validations after a failure", async () => {
    const results = await runValidations(
      [
        `${node} -e "process.exit(1)"`,
        `${node} -e "console.log('second command ran')"`,
      ],
      process.cwd(),
    );

    expect(results.map((result) => result.status)).toEqual(["failed", "passed"]);
    expect(results[1].output).toContain("second command ran");
  });
});
