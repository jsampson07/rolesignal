import { AUDIT_QUERIES } from "../evaluation/auditQuerySet.js";

export const SEARCH_PERFORMANCE_QUERY_SET = {
  id: "audit-v1",
  source: "apps/api/src/search/evaluation/auditQuerySet.ts",
  queries: AUDIT_QUERIES,
} as const;
