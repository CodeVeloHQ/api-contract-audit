#!/usr/bin/env node
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { loadConfig } from "./config.js";
import { compareContracts } from "./diff.js";
import { evaluateOperation } from "./evaluate.js";
import { loadDocument } from "./openapi.js";
import { executeOperation } from "./request.js";
import { createMarkdownReport } from "./report.js";

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === "--help") args.help = true;
    else if (value === "--validate") args.validate = true;
    else if (["--config", "--baseline-spec", "--output"].includes(value)) {
      if (argv[index + 1] === undefined || argv[index + 1].startsWith("--")) throw new Error(`${value} requires a value`);
      args[value.slice(2).replace("-", "_")] = argv[++index];
    } else throw new Error(`Unknown option: ${value}`);
  }
  return args;
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (args.help) { process.stdout.write("Usage: api-contract-audit --config <file> [--baseline-spec <file>] [--output <directory>] [--validate]\n"); return 0; }
  if (!args.config) throw new Error("--config is required");
  const config = await loadConfig(args.config);
  const document = await loadDocument(config.spec);
  const baseline = args.baseline_spec ? await loadDocument(args.baseline_spec) : null;
  const breakingChanges = baseline ? compareContracts(baseline, document) : [];
  if (args.validate) { process.stdout.write(`Configuration and OpenAPI document valid: ${config.operations.length} operation(s)\n`); return breakingChanges.length ? 1 : 0; }
  const operations = [];
  for (const configured of config.operations) {
    try { operations.push(evaluateOperation(document, configured, await executeOperation(config, configured))); }
    catch (error) { operations.push({ name: configured.name, path: configured.path, method: configured.method, response: null, findings: [], failures: [{ id: "execution", message: error.message }], passed: false }); }
  }
  const report = { schemaVersion: 1, generatedAt: new Date().toISOString(), passed: !breakingChanges.length && operations.every((item) => item.passed), breakingChanges, operations };
  const directory = path.resolve(args.output ?? config.settings.outputDirectory);
  await mkdir(directory, { recursive: true });
  const markdown = createMarkdownReport(report);
  await writeFile(path.join(directory, "api-contract-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await writeFile(path.join(directory, "api-contract-report.md"), markdown);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown);
  process.stdout.write(`${markdown}\nReports: ${directory}\n`);
  return report.passed ? 0 : 1;
}

main().then((code) => { process.exitCode = code; }).catch((error) => {
  process.stderr.write(`api-contract-audit: ${error.message}\n`); process.exitCode = 2;
});
