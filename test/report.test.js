import assert from "node:assert/strict";
import test from "node:test";
import { createMarkdownReport } from "../src/report.js";

test("creates a readable contract report", () => {
  const markdown = createMarkdownReport({ passed: false, generatedAt: "2026-08-16T00:00:00Z", breakingChanges: [{ type: "removed-path", location: "/users", message: "Path /users was removed" }], operations: [] });
  assert.match(markdown, /❌ Failed/);
  assert.match(markdown, /removed-path/);
});
