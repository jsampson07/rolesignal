import { describe, expect, it } from "vitest";

import { getConnector } from "../registry.js";

describe("getConnector", () => {
  it('returns the Greenhouse connector for "greenhouse"', () => {
    const connector = getConnector("greenhouse");

    expect(connector.provider).toBe("greenhouse");
    expect(typeof connector.validateConfig).toBe("function");
    expect(typeof connector.fetchJobs).toBe("function");
  });

  it('returns the Lever connector for "lever"', () => {
    const connector = getConnector("lever");

    expect(connector.provider).toBe("lever");
    expect(typeof connector.validateConfig).toBe("function");
    expect(typeof connector.fetchJobs).toBe("function");
  });

  it('returns the Ashby connector for "ashby"', () => {
    const connector = getConnector("ashby");

    expect(connector.provider).toBe("ashby");
    expect(typeof connector.validateConfig).toBe("function");
    expect(typeof connector.fetchJobs).toBe("function");
  });
});
