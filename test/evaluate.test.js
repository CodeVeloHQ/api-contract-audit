import assert from "node:assert/strict";
import test from "node:test";
import { evaluateOperation } from "../src/evaluate.js";

const document = {
  openapi: "3.0.3",
  paths: { "/health": { get: { responses: { "200": { description: "ok", content: { "application/json": { schema: {
    type: "object", required: ["status"], properties: { status: { type: "string", enum: ["ok"] } }
  } } } } } } } }
};
const operation = { name: "Health", path: "/health", method: "GET", query: {}, headers: {}, expectedStatuses: null };
const response = { status: 200, responseTimeMs: 20, headers: { "content-type": "application/json" }, body: '{"status":"ok"}' };

test("validates a matching API response", () => {
  const result = evaluateOperation(document, operation, response);
  assert.equal(result.passed, true);
});

test("reports response schema violations", () => {
  const result = evaluateOperation(document, operation, { ...response, body: '{"status":"down"}' });
  assert.equal(result.passed, false);
  assert.equal(result.failures[0].id, "response-schema");
});
