export type CliArgs = {
  command: string;
  repositoryPath?: string;
  baseRef?: string;
  format?: "markdown" | "json";
  validations: string[];
};

function optionValue(argv: string[], index: number, option: string): string {
  const value = argv[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`Missing value for ${option}`);
  }
  return value;
}

export function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { command: argv[0] ?? "", validations: [] };

  for (let index = 1; index < argv.length; index++) {
    const token = argv[index];
    if (token === "--repo") {
      args.repositoryPath = optionValue(argv, index, token);
      index++;
    } else if (token === "--base-ref") {
      args.baseRef = optionValue(argv, index, token);
      index++;
    } else if (token === "--format") {
      const format = optionValue(argv, index, token);
      if (format !== "markdown" && format !== "json") {
        throw new Error(`Unsupported format: ${format}`);
      }
      args.format = format;
      index++;
    } else if (token === "--validate") {
      args.validations.push(optionValue(argv, index, token));
      index++;
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }

  return args;
}
