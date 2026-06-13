import type { AtsProvider } from "../connectors/types.js";

export type AtsSignalMatchType = "href" | "iframe" | "script" | "regex";

export type RawAtsSignal = {
  raw: string;
  matchType: AtsSignalMatchType;
  confidence: number;
};

export type RawDiscoveredCandidate = {
  provider: AtsProvider;
  externalId: string;
  sourceUrl: string;
  confidence: number;
  matchedUrls: string[];
  matchTypes: AtsSignalMatchType[];
};
