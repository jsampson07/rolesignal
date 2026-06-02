import { describe, expect, it } from "vitest";

import { AtsConnectorError } from "../errors.js";
import { getConnector } from "../registry.js";

describe("getConnector", () => {
  it('returns the Greenhouse connector for "greenhouse"', () => {
    const connector = getConnector("greenhouse");

    expect(connector.provider).toBe("greenhouse");
    expect(typeof connector.validateConfig).toBe("function");
    expect(typeof connector.fetchJobs).toBe("function");
  });

  it('throws a clear error for unsupported provider "lever"', () => {
    expect(() => getConnector("lever")).toThrow(AtsConnectorError);
    expect(() => getConnector("lever")).toThrow(
      'ATS provider "lever" is not supported yet',
    );

    try {
      getConnector("lever");
    } catch (error) {
      expect(error).toBeInstanceOf(AtsConnectorError);
      expect((error as AtsConnectorError).code).toBe("UNSUPPORTED_PROVIDER");
      expect((error as AtsConnectorError).retryable).toBe(false);
    }
  });
});
