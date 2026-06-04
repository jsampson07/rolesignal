export function isTerminalIngestionRunStatus(status: string): boolean {
  const normalized = status.toLowerCase();

  return (
    normalized === "success" ||
    normalized === "succeeded" ||
    normalized === "failed" ||
    normalized === "failure"
  );
}
