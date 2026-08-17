import assert from "node:assert/strict";
import test from "node:test";
import { resolveReference } from "../src/openapi.js";

test("resolves local references and nullable schemas", () => {
  const document = { components: { schemas: { Status: { type: "string", nullable: true } } } };
  assert.deepEqual(resolveReference(document, { $ref: "#/components/schemas/Status" }), { type: ["string", "null"] });
});
