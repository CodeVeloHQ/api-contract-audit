const mark = (passed) => passed ? "✅" : "❌";

export function createMarkdownReport(report) {
  const lines = ["# API contract audit", "", `**Status:** ${mark(report.passed)} ${report.passed ? "Passed" : "Failed"}`, "", `Generated: ${report.generatedAt}`, ""];
  if (report.breakingChanges.length) {
    lines.push("## Breaking contract changes", "", "| Type | Location | Detail |", "| --- | --- | --- |");
    for (const item of report.breakingChanges) lines.push(`| ${item.type} | \`${item.location}\` | ${item.message} |`);
    lines.push("");
  }
  for (const operation of report.operations) {
    lines.push(`## ${mark(operation.passed)} ${operation.name}`, "", `\`${operation.method} ${operation.path}\` · HTTP ${operation.response?.status ?? "error"} · ${operation.response ? `${Math.round(operation.response.responseTimeMs)} ms` : "request failed"}`, "",
      "| Check | Result | Detail |", "| --- | :---: | --- |");
    for (const item of operation.findings) lines.push(`| ${item.id} | ${mark(item.passed)} | ${item.message.replaceAll("|", "\\|")} |`);
    for (const item of operation.failures.filter((failure) => !operation.findings.includes(failure))) lines.push(`| ${item.id} | ❌ | ${item.message.replaceAll("|", "\\|")} |`);
    lines.push("");
  }
  return `${lines.join("\n")}\n`;
}
