import assert from "node:assert/strict";
import test from "node:test";
import { compareContracts } from "../src/diff.js";

test("detects removed operations and new required parameters", () => {
  const baseline = { paths: {
    "/users": { get: { responses: { "200": {} } } },
    "/health": { get: { responses: { "200": {} }, parameters: [] } }
  }};
  const current = { paths: {
    "/users": {},
    "/health": { get: { responses: { "200": {} }, parameters: [{ in: "query", name: "region", required: true }] } }
  }};
  assert.deepEqual(compareContracts(baseline, current).map((item) => item.type), ["removed-operation", "new-required-parameter"]);
});
