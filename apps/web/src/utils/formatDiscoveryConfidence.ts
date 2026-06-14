export function formatDiscoveryConfidence(confidence: number): string {
  if (!Number.isFinite(confidence)) {
    return "—";
  }

  if (confidence >= 0 && confidence <= 1) {
    return `${Math.round(confidence * 100)}%`;
  }

  return confidence.toFixed(2);
}
