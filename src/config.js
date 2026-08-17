import { readFile } from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function object(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} must be an object`);
}

function expandEnvironment(value) {
  if (typeof value === "string") return value.replace(/\$\{([A-Z0-9_]+)\}/g, (_, name) => {
    if (process.env[name] === undefined) throw new Error(`Environment variable ${name} is required`);
    return process.env[name];
  });
  if (Array.isArray(value)) return value.map(expandEnvironment);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, expandEnvironment(item)]));
  return value;
}

export function validateConfig(raw) {
  object(raw, "Configuration");
  if (raw.version !== 1) throw new Error("Configuration version must be 1");
  if (typeof raw.spec !== "string" || !raw.spec) throw new Error("spec is required");
  let baseUrl;
  try { baseUrl = new URL(raw.base_url); } catch { throw new Error("base_url must be a valid URL"); }
  if (!["http:", "https:"].includes(baseUrl.protocol)) throw new Error("base_url must use HTTP or HTTPS");
  if (!Array.isArray(raw.operations) || raw.operations.length === 0) throw new Error("At least one operation is required");
  const allowMutatingMethods = raw.allow_mutating_methods ?? false;
  const operations = raw.operations.map((operation, index) => {
    object(operation, `Operation ${index + 1}`);
    if (typeof operation.path !== "string") throw new Error(`Operation ${index + 1} requires a path`);
    const method = (operation.method ?? "GET").toUpperCase();
    if (!["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].includes(method)) throw new Error(`Operation ${operation.path} has unsupported method ${method}`);
    if (MUTATING.has(method) && !allowMutatingMethods) throw new Error(`${method} ${operation.path} requires allow_mutating_methods: true`);
    return {
      name: operation.name ?? `${method} ${operation.path}`, path: operation.path, method,
      query: operation.query ?? {}, headers: Object.fromEntries(Object.entries(operation.headers ?? {}).map(([key, value]) => [key.toLowerCase(), value])),
      body: operation.body, expectedStatuses: operation.expected_statuses ?? null
    };
  });
  const settings = raw.settings ?? {};
  object(settings, "settings");
  const timeoutMs = settings.timeout_ms ?? 10000;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1) throw new Error("settings.timeout_ms must be a positive integer");
  return {
    version: 1, spec: raw.spec, baseUrl: baseUrl.toString(), allowMutatingMethods, operations,
    settings: { timeoutMs, outputDirectory: settings.output_directory ?? "reports" }
  };
}

export async function loadConfig(filePath) {
  const absolute = path.resolve(filePath);
  const raw = YAML.parse(await readFile(absolute, "utf8"));
  const config = validateConfig(raw);
  config.spec = /^https?:\/\//.test(config.spec) ? config.spec : path.resolve(path.dirname(absolute), config.spec);
  return expandEnvironment(config);
}
