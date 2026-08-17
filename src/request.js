export async function executeOperation(config, operation, fetchImplementation = fetch) {
  const url = new URL(operation.path, config.baseUrl);
  for (const [name, value] of Object.entries(operation.query)) url.searchParams.set(name, String(value));
  const headers = { accept: "application/json", ...operation.headers };
  let body;
  if (operation.body !== undefined) { body = JSON.stringify(operation.body); headers["content-type"] ??= "application/json"; }
  const started = performance.now();
  const response = await fetchImplementation(url, { method: operation.method, headers, body, signal: AbortSignal.timeout(config.settings.timeoutMs) });
  const text = operation.method === "HEAD" ? "" : await response.text();
  return { requestedUrl: url.toString(), finalUrl: response.url || url.toString(), status: response.status, responseTimeMs: performance.now() - started, headers: Object.fromEntries(response.headers.entries()), body: text };
}
