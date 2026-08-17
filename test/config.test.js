import assert from "node:assert/strict";
import test from "node:test";
import { validateConfig } from "../src/config.js";

const valid = { version: 1, spec: "openapi.yaml", base_url: "https://example.com/", operations: [{ path: "/health" }] };

test("normalizes safe operations", () => {
  const config = validateConfig(valid);
  assert.equal(config.operations[0].method, "GET");
  assert.equal(config.allowMutatingMethods, false);
});

test("blocks mutating methods by default", () => {
  assert.throws(() => validateConfig({ ...valid, operations: [{ path: "/users", method: "POST" }] }), /allow_mutating_methods/);
});

test("rejects invalid configuration", () => {
  assert.throws(() => validateConfig({ ...valid, base_url: "file:///tmp/a" }), /HTTP or HTTPS/);
  assert.throws(() => validateConfig({ ...valid, operations: [] }), /At least one operation/);
});
