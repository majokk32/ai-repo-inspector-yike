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

  it("captures both stdout and stderr", async () => {
    const result = await runValidation(
      `${node} -e "console.log('stdout'); console.error('stderr')"`,
      process.cwd(),
    );

    expect(result).toMatchObject({ status: "passed" });
    expect(result.output).toContain("stdout");
    expect(result.output).toContain("stderr");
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

  it("reports timeout diagnostics while retaining partial output", async () => {
    const result = await runValidation(
      `${node} -e "console.log('started'); setTimeout(() => {}, 10_000)"`,
      process.cwd(),
      { timeoutMs: 500 },
    );

    expect(result.status).toBe("failed");
    expect(result.output).toContain("started");
    expect(result.output).toContain("Validation timed out after 500 ms");
  });

  it("reports output-limit diagnostics while retaining bounded output", async () => {
    const result = await runValidation(
      `${node} -e "process.stdout.write('x'.repeat(1_024))"`,
      process.cwd(),
      { maxBufferBytes: 128 },
    );

    expect(result.status).toBe("failed");
    expect(result.output).toContain("x");
    expect(result.output).toContain("Validation output exceeded 128 bytes per stream");
    expect(result.output.split("\n")[0]).toHaveLength(128);
  });

  it("continues after an output-limit failure", async () => {
    const results = await runValidations(
      [
        `${node} -e "process.stderr.write('x'.repeat(1_024))"`,
        `${node} -e "console.log('continued')"`,
      ],
      process.cwd(),
      { maxBufferBytes: 128 },
    );

    expect(results.map((result) => result.status)).toEqual(["failed", "passed"]);
    expect(results[1].output).toContain("continued");
  });
});
