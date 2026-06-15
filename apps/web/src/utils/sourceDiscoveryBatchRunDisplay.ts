import type { SourceDiscoveryBatchRun } from "../types/source-discovery-batch.js";
import {
  SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL,
  SOURCE_DISCOVERY_BATCH_SCOPE_SELECTED_COMPANIES,
  SOURCE_DISCOVERY_RUN_STATUS_COMPLETED,
  SOURCE_DISCOVERY_RUN_STATUS_FAILED,
  SOURCE_DISCOVERY_RUN_STATUS_QUEUED,
  SOURCE_DISCOVERY_RUN_STATUS_RUNNING,
} from "../types/source-discovery-batch.js";

export function isActiveSourceDiscoveryBatchRunStatus(status: string): boolean {
  return status === SOURCE_DISCOVERY_RUN_STATUS_QUEUED || status === SOURCE_DISCOVERY_RUN_STATUS_RUNNING;
}

export function isTerminalSourceDiscoveryBatchRunStatus(status: string): boolean {
  return (
    status === SOURCE_DISCOVERY_RUN_STATUS_COMPLETED ||
    status === SOURCE_DISCOVERY_RUN_STATUS_FAILED
  );
}

export function formatSourceDiscoveryBatchRunStatusLabel(status: string): string {
  switch (status) {
    case SOURCE_DISCOVERY_RUN_STATUS_QUEUED:
      return "Queued";
    case SOURCE_DISCOVERY_RUN_STATUS_RUNNING:
      return "Running";
    case SOURCE_DISCOVERY_RUN_STATUS_COMPLETED:
      return "Completed";
    case SOURCE_DISCOVERY_RUN_STATUS_FAILED:
      return "Failed";
    default:
      return status;
  }
}

export function sourceDiscoveryBatchRunStatusClassName(status: string): string {
  switch (status) {
    case SOURCE_DISCOVERY_RUN_STATUS_QUEUED:
      return "admin-discovery-status admin-discovery-status--pending";
    case SOURCE_DISCOVERY_RUN_STATUS_RUNNING:
      return "admin-discovery-status admin-discovery-status--pending";
    case SOURCE_DISCOVERY_RUN_STATUS_COMPLETED:
      return "admin-discovery-status admin-discovery-status--converted";
    case SOURCE_DISCOVERY_RUN_STATUS_FAILED:
      return "admin-discovery-status admin-discovery-status--failed";
    default:
      return "admin-discovery-status";
  }
}

export function findActiveSourceDiscoveryBatchRun(
  runs: SourceDiscoveryBatchRun[],
): SourceDiscoveryBatchRun | null {
  return runs.find((run) => isActiveSourceDiscoveryBatchRunStatus(run.status)) ?? null;
}

export function shouldRefreshDiscoveriesAfterBatchRun(
  run: SourceDiscoveryBatchRun,
  selectedCompanyId: string | null,
): boolean {
  if (selectedCompanyId === null) {
    return false;
  }

  if (run.scope === SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL) {
    return true;
  }

  return run.companyIds?.includes(selectedCompanyId) ?? false;
}

export function formatBatchDiscoveryRunScopeLabel(run: SourceDiscoveryBatchRun): string {
  if (run.scope === SOURCE_DISCOVERY_BATCH_SCOPE_SELECTED_COMPANIES) {
    const count = run.companyIds?.length ?? 0;
    return `Selected companies (${count})`;
  }

  return "All eligible companies";
}

export function formatBatchDiscoveryRunSummary(run: SourceDiscoveryBatchRun): string {
  const parts: string[] = [formatBatchDiscoveryRunScopeLabel(run)];

  if (run.status === SOURCE_DISCOVERY_RUN_STATUS_COMPLETED) {
    parts.push("Batch complete");
  } else if (run.status === SOURCE_DISCOVERY_RUN_STATUS_FAILED) {
    parts.push("Batch failed");
  } else {
    parts.push(formatSourceDiscoveryBatchRunStatusLabel(run.status));
  }

  if (run.companiesConsidered > 0 || isTerminalSourceDiscoveryBatchRunStatus(run.status)) {
    parts.push(
      `${run.companiesConsidered} considered, ${run.companiesScanned} scanned, ${run.companiesFailed} failed`,
    );
  }

  const candidateParts: string[] = [];
  if (run.candidatesCreated > 0) {
    candidateParts.push(`${run.candidatesCreated} created`);
  }
  if (run.candidatesUpdated > 0) {
    candidateParts.push(`${run.candidatesUpdated} updated`);
  }
  if (run.candidatesSkipped > 0) {
    candidateParts.push(`${run.candidatesSkipped} skipped`);
  }

  if (candidateParts.length > 0) {
    parts.push(candidateParts.join(", "));
  }

  return parts.join(" — ");
}
