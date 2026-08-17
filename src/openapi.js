import { readFile } from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";

export async function loadDocument(location, fetchImplementation = fetch) {
  const text = /^https?:\/\//.test(location)
    ? await (async () => { const response = await fetchImplementation(location); if (!response.ok) throw new Error(`Specification returned ${response.status}`); return response.text(); })()
    : await readFile(path.resolve(location), "utf8");
  const document = YAML.parse(text);
  if (!document?.openapi?.startsWith("3.")) throw new Error("Specification must use OpenAPI 3.x");
  return document;
}

export function resolveReference(document, value, seen = new Set()) {
  if (Array.isArray(value)) return value.map((item) => resolveReference(document, item, seen));
  if (!value || typeof value !== "object") return value;
  if (value.$ref) {
    if (!value.$ref.startsWith("#/")) throw new Error(`External reference ${value.$ref} is unsupported`);
    if (seen.has(value.$ref)) return {};
    const target = value.$ref.slice(2).split("/").reduce((current, part) => current?.[part.replaceAll("~1", "/").replaceAll("~0", "~")], document);
    if (!target) throw new Error(`Reference ${value.$ref} was not found`);
    return resolveReference(document, { ...target, ...Object.fromEntries(Object.entries(value).filter(([key]) => key !== "$ref")) }, new Set([...seen, value.$ref]));
  }
  const resolved = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveReference(document, item, seen)]));
  if (resolved.nullable === true) {
    delete resolved.nullable;
    resolved.type = Array.isArray(resolved.type) ? [...new Set([...resolved.type, "null"])] : [resolved.type, "null"];
  }
  delete resolved.example;
  delete resolved.discriminator;
  return resolved;
}

export function operationFor(document, pathName, method) {
  const operation = document.paths?.[pathName]?.[method.toLowerCase()];
  if (!operation) throw new Error(`${method} ${pathName} is absent from the OpenAPI specification`);
  return operation;
}
