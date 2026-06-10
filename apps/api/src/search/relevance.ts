/** Minimum score for a job to be included in search results. */
export const MIN_RELEVANCE_SCORE = 15;

export function filterRelevantResults<T extends { score: number }>(results: T[]): T[] {
  return results.filter((result) => result.score >= MIN_RELEVANCE_SCORE);
}
