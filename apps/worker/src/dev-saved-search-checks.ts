import "./env.js";

import {
  parseSavedSearchCheckSchedulerConfig,
  runScheduledSavedSearchChecksOnce,
} from "./scheduled-saved-search-checks.js";

const config = parseSavedSearchCheckSchedulerConfig(process.env);

try {
  const result = await runScheduledSavedSearchChecksOnce({
    config: { cooldownMs: config.cooldownMs },
  });

  console.log(
    `[dev-saved-search-checks] complete checked=${result.checked} skipped=${result.skipped} errors=${result.errors} total=${result.total}`,
  );

  if (result.errors > 0) {
    process.exitCode = 1;
  }
} catch (error) {
  console.error("[dev-saved-search-checks] failed:", error);
  process.exitCode = 1;
}
