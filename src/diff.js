const METHODS = ["get", "head", "post", "put", "patch", "delete"];

function change(type, location, message) { return { type, location, message, breaking: true }; }

function requiredParameters(operation) {
  return new Set((operation?.parameters ?? []).filter((parameter) => parameter.required).map((parameter) => `${parameter.in}:${parameter.name}`));
}

export function compareContracts(baseline, current) {
  const changes = [];
  for (const [pathName, oldPath] of Object.entries(baseline.paths ?? {})) {
    const newPath = current.paths?.[pathName];
    if (!newPath) { changes.push(change("removed-path", pathName, `Path ${pathName} was removed`)); continue; }
    for (const method of METHODS) {
      const oldOperation = oldPath[method];
      if (!oldOperation) continue;
      const nextOperation = newPath[method];
      if (!nextOperation) { changes.push(change("removed-operation", `${method.toUpperCase()} ${pathName}`, `${method.toUpperCase()} ${pathName} was removed`)); continue; }
      for (const status of Object.keys(oldOperation.responses ?? {})) {
        if (!nextOperation.responses?.[status]) changes.push(change("removed-response", `${method.toUpperCase()} ${pathName} ${status}`, `Response ${status} was removed`));
      }
      const oldRequired = requiredParameters(oldOperation);
      for (const parameter of requiredParameters(nextOperation)) {
        if (!oldRequired.has(parameter)) changes.push(change("new-required-parameter", `${method.toUpperCase()} ${pathName}`, `Required parameter ${parameter} was added`));
      }
    }
  }
  return changes;
}
