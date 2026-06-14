import type { DiscoveredCompanySourceStatus } from "../types/source-discovery.js";

export function isActionableDiscoveryStatus(status: DiscoveredCompanySourceStatus): boolean {
  return status === "pending" || status === "failed";
}

export function formatDiscoveryStatusLabel(status: DiscoveredCompanySourceStatus): string {
  switch (status) {
    case "pending":
      return "Pending";
    case "rejected":
      return "Rejected";
    case "converted":
      return "Converted";
    case "failed":
      return "Failed";
    default:
      return status;
  }
}

export function discoveryStatusClassName(status: DiscoveredCompanySourceStatus): string {
  switch (status) {
    case "pending":
      return "admin-discovery-status admin-discovery-status--pending";
    case "converted":
      return "admin-discovery-status admin-discovery-status--converted";
    case "rejected":
      return "admin-discovery-status admin-discovery-status--rejected";
    case "failed":
      return "admin-discovery-status admin-discovery-status--failed";
    default:
      return "admin-discovery-status";
  }
}
