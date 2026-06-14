const MAX_JSON_PREVIEW_LENGTH = 120;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatStringArray(value: unknown): string | null {
  if (!Array.isArray(value) || value.length === 0) {
    return null;
  }

  const strings = value.filter((item): item is string => typeof item === "string");
  if (strings.length === 0) {
    return null;
  }

  if (strings.length === 1) {
    return strings[0];
  }

  return `${strings.length} matches`;
}

export function formatDiscoveryEvidence(evidence: unknown): string {
  if (evidence === null || evidence === undefined) {
    return "—";
  }

  if (!isRecord(evidence)) {
    return compactJsonPreview(evidence);
  }

  const scanUrl = typeof evidence.scanUrl === "string" ? evidence.scanUrl : null;
  const scannedAt = typeof evidence.scannedAt === "string" ? evidence.scannedAt : null;
  const matchedUrls = formatStringArray(evidence.matchedUrls);
  const matchTypes = formatStringArray(evidence.matchTypes);

  const parts: string[] = [];

  if (scanUrl !== null) {
    parts.push(`Scanned ${scanUrl}`);
  }

  if (scannedAt !== null) {
    parts.push(`at ${scannedAt}`);
  }

  if (matchedUrls !== null) {
    parts.push(`URLs: ${matchedUrls}`);
  }

  if (matchTypes !== null) {
    parts.push(`match types: ${matchTypes}`);
  }

  if (parts.length > 0) {
    return parts.join(" · ");
  }

  return compactJsonPreview(evidence);
}

function compactJsonPreview(value: unknown): string {
  try {
    const json = JSON.stringify(value);
    if (json.length <= MAX_JSON_PREVIEW_LENGTH) {
      return json;
    }

    return `${json.slice(0, MAX_JSON_PREVIEW_LENGTH)}…`;
  } catch {
    return "Evidence available";
  }
}
