import type { DiscoveredCompanySourceResponse } from "../types/source-discovery.js";

export function finalizeDiscoveryListLoadFlags(
  refreshing: boolean,
  actions: {
    setRefreshing: (value: boolean) => void;
    setLoading: (value: boolean) => void;
  },
): void {
  if (refreshing) {
    actions.setRefreshing(false);
  } else {
    actions.setLoading(false);
  }
}

export type LoadActionableDiscoveriesRequestOptions = {
  refreshing: boolean;
  isMounted: () => boolean;
  fetchActionable: () => Promise<{ discoveries: DiscoveredCompanySourceResponse[] }>;
  setRefreshing: (value: boolean) => void;
  setLoading: (value: boolean) => void;
  clearError: () => void;
  applySuccess: (discoveries: DiscoveredCompanySourceResponse[]) => void;
  applyError: (error: unknown) => void;
};

export async function runActionableDiscoveriesLoad(
  options: LoadActionableDiscoveriesRequestOptions,
): Promise<void> {
  const { refreshing, isMounted } = options;

  if (refreshing) {
    options.setRefreshing(true);
  } else {
    options.setLoading(true);
  }

  options.clearError();

  try {
    const response = await options.fetchActionable();
    if (isMounted()) {
      options.applySuccess(response.discoveries);
    }
  } catch (error) {
    if (isMounted()) {
      options.applyError(error);
    }
  } finally {
    finalizeDiscoveryListLoadFlags(refreshing, {
      setRefreshing: options.setRefreshing,
      setLoading: options.setLoading,
    });
  }
}

export type LoadCompanyDiscoveriesRequestOptions = {
  refreshing: boolean;
  isMounted: () => boolean;
  fetchDiscoveries: () => Promise<{ discoveries: DiscoveredCompanySourceResponse[] }>;
  setRefreshing: (value: boolean) => void;
  setLoading: (value: boolean) => void;
  clearError: () => void;
  applySuccess: (discoveries: DiscoveredCompanySourceResponse[]) => void;
  applyError: (error: unknown) => void;
};

export async function runCompanyDiscoveriesLoad(
  options: LoadCompanyDiscoveriesRequestOptions,
): Promise<void> {
  const { refreshing, isMounted } = options;

  if (refreshing) {
    options.setRefreshing(true);
  } else {
    options.setLoading(true);
  }

  options.clearError();

  try {
    const response = await options.fetchDiscoveries();
    if (isMounted()) {
      options.applySuccess(response.discoveries);
    }
  } catch (error) {
    if (isMounted()) {
      options.applyError(error);
    }
  } finally {
    finalizeDiscoveryListLoadFlags(refreshing, {
      setRefreshing: options.setRefreshing,
      setLoading: options.setLoading,
    });
  }
}
