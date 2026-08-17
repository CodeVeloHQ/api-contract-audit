import Ajv from "ajv";
import addFormats from "ajv-formats";
import { operationFor, resolveReference } from "./openapi.js";

const ajv = new Ajv({ allErrors: true, strict: false, validateFormats: true });
addFormats(ajv);

function finding(id, passed, message, details = {}) { return { id, passed, message, ...details }; }

function responseDefinition(operation, status) {
  return operation.responses?.[String(status)] ?? operation.responses?.default ?? null;
}

function mediaDefinition(response, contentType) {
  const mediaType = contentType?.split(";")[0].trim().toLowerCase();
  return response?.content?.[mediaType] ?? response?.content?.["application/json"] ?? null;
}

export function evaluateOperation(document, configured, response) {
  const contract = operationFor(document, configured.path, configured.method);
  const findings = [];
  const expectedStatuses = configured.expectedStatuses ?? Object.keys(contract.responses ?? {}).filter((key) => /^\d{3}$/.test(key)).map(Number);
  findings.push(finding("status", expectedStatuses.includes(response.status) || Boolean(contract.responses?.default), `HTTP status is ${response.status}; expected ${expectedStatuses.join(", ") || "default"}`));
  const definition = responseDefinition(contract, response.status);
  findings.push(finding("response-declared", Boolean(definition), definition ? `Response ${response.status} is declared` : `Response ${response.status} is absent from the contract`));
  const contentType = response.headers["content-type"] ?? "";
  const media = mediaDefinition(definition, contentType);
  if (definition?.content && Object.keys(definition.content).length) {
    findings.push(finding("content-type", Boolean(media), `Content-Type is ${contentType || "missing"}`));
  }
  if (media?.schema) {
    let body;
    try { body = JSON.parse(response.body); }
    catch { findings.push(finding("response-json", false, "Response body is not valid JSON")); }
    if (body !== undefined) {
      try {
        const validate = ajv.compile(resolveReference(document, media.schema));
        const passed = validate(body);
        findings.push(finding("response-schema", passed, passed ? "Response body matches the schema" : "Response body violates the schema", { errors: validate.errors ?? [] }));
      } catch (error) { findings.push(finding("response-schema", false, `Schema could not be evaluated: ${error.message}`)); }
    }
  }
  const parameters = [...(document.paths?.[configured.path]?.parameters ?? []), ...(contract.parameters ?? [])].map((parameter) => resolveReference(document, parameter));
  for (const parameter of parameters.filter((parameter) => parameter.required)) {
    const present = parameter.in === "query" ? Object.hasOwn(configured.query, parameter.name) : parameter.in === "header" ? Object.hasOwn(configured.headers, parameter.name.toLowerCase()) : true;
    findings.push(finding(`required-${parameter.in}:${parameter.name}`, present, `${parameter.in} parameter ${parameter.name} is configured`));
  }
  return {
    name: configured.name, path: configured.path, method: configured.method, response, findings,
    failures: findings.filter((item) => !item.passed), passed: findings.every((item) => item.passed)
  };
}
