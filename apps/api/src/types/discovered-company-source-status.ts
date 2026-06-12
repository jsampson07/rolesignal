export const DISCOVERED_SOURCE_STATUS_PENDING = "pending" as const;
export const DISCOVERED_SOURCE_STATUS_REJECTED = "rejected" as const;
export const DISCOVERED_SOURCE_STATUS_CONVERTED = "converted" as const;
export const DISCOVERED_SOURCE_STATUS_FAILED = "failed" as const;

export type DiscoveredCompanySourceStatus =
  | typeof DISCOVERED_SOURCE_STATUS_PENDING
  | typeof DISCOVERED_SOURCE_STATUS_REJECTED
  | typeof DISCOVERED_SOURCE_STATUS_CONVERTED
  | typeof DISCOVERED_SOURCE_STATUS_FAILED;
