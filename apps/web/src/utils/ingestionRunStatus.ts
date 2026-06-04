export function isTerminalIngestionRunStatus(status: string): boolean {
  const normalized = status.toLowerCase();

  return (
    normalized === "success" ||
    normalized === "succeeded" ||
    normalized === "failed" ||
    normalized === "failure"
  );
}

export function ingestionRunStatusClassName(status: string): string {
  const normalized = status.toLowerCase();

  if (normalized === "success" || normalized === "succeeded") {
    return "admin-run-status admin-run-status--success";
  }

  if (normalized === "failed" || normalized === "failure") {
    return "admin-run-status admin-run-status--failed";
  }

  if (normalized === "running" || normalized === "in_progress") {
    return "admin-run-status admin-run-status--running";
  }

  return "admin-run-status";
}
