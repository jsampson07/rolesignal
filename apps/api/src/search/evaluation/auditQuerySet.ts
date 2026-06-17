export type AuditQueryDefinition = {
  id: string;
  query: string;
  group?: string;
  relatedQueryIds?: readonly string[];
  /** When true, specialized results should be roughly subset-like vs this broad query id. */
  monotonicityBroadQueryId?: string;
};

export const AUDIT_QUERIES: readonly AuditQueryDefinition[] = [
  {
    id: "entry-level-swe",
    query: "entry level software engineer",
    group: "swe-entry",
    relatedQueryIds: [
      "entry-level-backend",
      "entry-level-backend-engineer",
      "entry-level-frontend",
      "entry-level-fullstack",
    ],
  },
  {
    id: "new-grad-swe",
    query: "new grad software engineer",
    group: "swe-entry",
  },
  {
    id: "software-engineer",
    query: "software engineer",
    group: "swe-general",
  },
  {
    id: "senior-swe",
    query: "senior software engineer",
    group: "swe-senior",
  },
  {
    id: "backend-engineer",
    query: "backend engineer",
    group: "specialization-backend",
  },
  {
    id: "entry-level-backend",
    query: "entry level backend",
    group: "specialization-backend",
    relatedQueryIds: ["entry-level-backend-engineer"],
    monotonicityBroadQueryId: "entry-level-swe",
  },
  {
    id: "entry-level-backend-engineer",
    query: "entry level backend engineer",
    group: "specialization-backend",
    relatedQueryIds: ["entry-level-backend"],
    monotonicityBroadQueryId: "entry-level-swe",
  },
  {
    id: "frontend-engineer",
    query: "frontend engineer",
    group: "specialization-frontend",
  },
  {
    id: "entry-level-frontend",
    query: "entry level frontend",
    group: "specialization-frontend",
    monotonicityBroadQueryId: "entry-level-swe",
  },
  {
    id: "fullstack",
    query: "fullstack",
    group: "specialization-fullstack",
    relatedQueryIds: ["full-stack-engineer"],
  },
  {
    id: "entry-level-fullstack",
    query: "entry level fullstack",
    group: "specialization-fullstack",
    monotonicityBroadQueryId: "entry-level-swe",
  },
  {
    id: "full-stack-engineer",
    query: "full stack engineer",
    group: "specialization-fullstack",
    relatedQueryIds: ["fullstack"],
  },
  {
    id: "sales-engineer",
    query: "sales engineer",
    group: "role-family-sales",
    relatedQueryIds: ["solutions-engineer"],
  },
  {
    id: "solutions-engineer",
    query: "solutions engineer",
    group: "role-family-sales",
    relatedQueryIds: ["sales-engineer"],
  },
  {
    id: "data-scientist-new-grad",
    query: "data scientist new grad",
    group: "role-family-data",
  },
  {
    id: "engineering-manager",
    query: "engineering manager",
    group: "role-family-management",
  },
] as const;

export function getAuditQueryById(id: string): AuditQueryDefinition | undefined {
  return AUDIT_QUERIES.find((definition) => definition.id === id);
}

export function buildRelatedQueryPairs(): Array<{
  left: AuditQueryDefinition;
  right: AuditQueryDefinition;
}> {
  const pairs: Array<{ left: AuditQueryDefinition; right: AuditQueryDefinition }> = [];
  const seen = new Set<string>();

  for (const left of AUDIT_QUERIES) {
    for (const rightId of left.relatedQueryIds ?? []) {
      const right = getAuditQueryById(rightId);
      if (!right) {
        continue;
      }

      const key = [left.id, right.id].sort().join("|");
      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      pairs.push({ left, right });
    }
  }

  return pairs;
}

export function buildMonotonicityChecks(): Array<{
  broad: AuditQueryDefinition;
  specialized: AuditQueryDefinition;
}> {
  const checks: Array<{ broad: AuditQueryDefinition; specialized: AuditQueryDefinition }> = [];

  for (const specialized of AUDIT_QUERIES) {
    if (!specialized.monotonicityBroadQueryId) {
      continue;
    }

    const broad = getAuditQueryById(specialized.monotonicityBroadQueryId);
    if (!broad) {
      continue;
    }

    checks.push({ broad, specialized });
  }

  return checks;
}
