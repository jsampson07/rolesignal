import type { SearchQueryIntentMeta } from "../types/search.js";
import { buildSearchIntentChips } from "../utils/searchIntentDisplay.js";

export const SEARCH_QUERY_INTENT_HEADING = "Detected from your search";

type SearchQueryIntentPanelProps = {
  queryIntent: SearchQueryIntentMeta;
};

export function SearchQueryIntentPanel({ queryIntent }: SearchQueryIntentPanelProps) {
  const chips = buildSearchIntentChips(queryIntent);

  if (chips.length === 0) {
    return null;
  }

  return (
    <section className="search-intent" aria-label={SEARCH_QUERY_INTENT_HEADING}>
      <h2 className="search-intent__heading">{SEARCH_QUERY_INTENT_HEADING}</h2>
      <ul className="search-intent__chips">
        {chips.map((chip) => (
          <li key={`${chip.category}-${chip.value}`}>
            <span className="search-intent__chip">{chip.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
