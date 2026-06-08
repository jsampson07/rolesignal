import { ashbyConnector } from "./ashby/ashby.connector.js";
import { AtsConnectorError } from "./errors.js";
import { greenhouseConnector } from "./greenhouse/greenhouse.connector.js";
import { leverConnector } from "./lever/lever.connector.js";
import type { AtsConnector, AtsProvider } from "./types.js";

export function getConnector(provider: AtsProvider): AtsConnector {
  switch (provider) {
    case "greenhouse":
      return greenhouseConnector;
    case "lever":
      return leverConnector;
    case "ashby":
      return ashbyConnector;
    default: {
      const exhaustiveCheck: never = provider;
      throw new AtsConnectorError({
        code: "UNSUPPORTED_PROVIDER",
        message: `No connector registered for ATS provider: ${String(exhaustiveCheck)}`,
        retryable: false,
      });
    }
  }
}
