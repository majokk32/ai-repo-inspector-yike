import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function runGit(repositoryPath: string, args: string[]): void {
  execFileSync("git", args, { cwd: repositoryPath, stdio: "ignore" });
}

function createRepository(): string {
  const repositoryPath = mkdtempSync(join(tmpdir(), "repo-inspector-mcp-"));
  runGit(repositoryPath, ["init", "-b", "main"]);
  runGit(repositoryPath, ["config", "user.email", "test@example.com"]);
  runGit(repositoryPath, ["config", "user.name", "Test User"]);
  writeFileSync(join(repositoryPath, "tracked.txt"), "initial\n");
  runGit(repositoryPath, ["add", "tracked.txt"]);
  runGit(repositoryPath, ["commit", "-m", "initial"]);
  writeFileSync(join(repositoryPath, "working-change.txt"), "untracked\n");
  return repositoryPath;
}

describe("MCP server", () => {
  it(
    "publishes a read-only schema and maps repo_path into a repository review",
    async () => {
      const repositoryPath = createRepository();
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: ["--import", "tsx", join(projectRoot, "src/mcp-server.ts")],
        cwd: projectRoot,
        stderr: "pipe",
      });
      const client = new Client({
        name: "repository-inspector-test",
        version: "1.0.0",
      });

      try {
        await client.connect(transport);

        const { tools } = await client.listTools();
        expect(tools).toHaveLength(1);
        expect(tools[0].name).toBe("review_repository");
        expect(Object.keys(tools[0].inputSchema.properties ?? {}).sort()).toEqual([
          "baseRef",
          "repo_path",
        ]);
        expect(tools[0].inputSchema.required).toEqual(["repo_path"]);
        expect(tools[0].inputSchema.properties).not.toHaveProperty(
          "validationCommands",
        );
        expect(tools[0].annotations).toEqual({
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        });

        const result = CallToolResultSchema.parse(
          await client.callTool({
            name: "review_repository",
            arguments: { repo_path: repositoryPath },
          }),
        );

        const text = result.content.find((item) => item.type === "text");
        expect(text).toMatchObject({ type: "text" });
        if (text?.type !== "text") {
          throw new Error("Expected a text review report.");
        }
        expect(text.text).toContain(`# Review Report: \` ${repositoryPath} \``);
        expect(text.text).toContain("` working-change.txt ` (untracked)");
      } finally {
        await client.close();
        rmSync(repositoryPath, { recursive: true, force: true });
      }
    },
    15_000,
  );
});
