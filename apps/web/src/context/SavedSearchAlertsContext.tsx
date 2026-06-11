import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  acknowledgeSavedSearchAlerts,
  fetchSavedSearches,
  SavedSearchesRequestError,
} from "../api/saved-searches.js";
import type { SavedSearch, SavedSearchCheckStatus } from "../types/saved-search.js";
import {
  getSavedSearchesWithUnseenAlerts,
  sumUnseenNewMatchCount,
} from "../utils/savedSearchAlerts.js";
import { useAuth } from "./AuthContext.js";

const SAVED_SEARCH_ALERTS_POLL_INTERVAL_MS = 60_000;

type RefreshSavedSearchesOptions = {
  showLoading?: boolean;
};

type SavedSearchAlertsContextValue = {
  savedSearches: SavedSearch[];
  isLoadingSavedSearches: boolean;
  savedSearchesLoadError: string | null;
  refreshSavedSearches: (options?: RefreshSavedSearchesOptions) => Promise<void>;
  updateCheckStatus: (savedSearchId: string, checkStatus: SavedSearchCheckStatus) => void;
  prependSavedSearch: (savedSearch: SavedSearch) => void;
  replaceSavedSearch: (savedSearch: SavedSearch) => void;
  removeSavedSearch: (savedSearchId: string) => void;
  totalUnseenNewMatchCount: number;
  savedSearchesWithUnseenAlerts: SavedSearch[];
  pendingApplySavedSearchId: string | null;
  requestApplySavedSearch: (savedSearchId: string) => void;
  clearPendingApplySavedSearch: () => void;
  isClearingAllBellAlerts: boolean;
  clearAllBellAlertsError: string | null;
  clearAllBellAlerts: () => Promise<void>;
};

const SavedSearchAlertsContext = createContext<SavedSearchAlertsContextValue | null>(null);

export function SavedSearchAlertsProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [isLoadingSavedSearches, setIsLoadingSavedSearches] = useState(false);
  const [savedSearchesLoadError, setSavedSearchesLoadError] = useState<string | null>(null);
  const [pendingApplySavedSearchId, setPendingApplySavedSearchId] = useState<string | null>(null);
  const [isClearingAllBellAlerts, setIsClearingAllBellAlerts] = useState(false);
  const [clearAllBellAlertsError, setClearAllBellAlertsError] = useState<string | null>(null);
  const fetchInFlightRef = useRef(false);

  const refreshSavedSearches = useCallback(async (options?: RefreshSavedSearchesOptions) => {
    if (fetchInFlightRef.current) {
      return;
    }

    fetchInFlightRef.current = true;
    const showLoading = options?.showLoading ?? false;

    if (showLoading) {
      setIsLoadingSavedSearches(true);
      setSavedSearchesLoadError(null);
    }

    try {
      const response = await fetchSavedSearches();
      setSavedSearches(response.savedSearches);
      if (showLoading) {
        setSavedSearchesLoadError(null);
      }
    } catch (error) {
      if (showLoading) {
        if (error instanceof SavedSearchesRequestError) {
          setSavedSearchesLoadError(error.message);
        } else {
          setSavedSearchesLoadError("Something went wrong while loading saved searches.");
        }
      }
    } finally {
      fetchInFlightRef.current = false;
      if (showLoading) {
        setIsLoadingSavedSearches(false);
      }
    }
  }, []);

  const updateCheckStatus = useCallback(
    (savedSearchId: string, checkStatus: SavedSearchCheckStatus) => {
      setSavedSearches((current) =>
        current.map((entry) =>
          entry.id === savedSearchId ? { ...entry, checkStatus } : entry,
        ),
      );
    },
    [],
  );

  const prependSavedSearch = useCallback((savedSearch: SavedSearch) => {
    setSavedSearches((current) => [savedSearch, ...current]);
  }, []);

  const replaceSavedSearch = useCallback((savedSearch: SavedSearch) => {
    setSavedSearches((current) =>
      current.map((entry) => (entry.id === savedSearch.id ? savedSearch : entry)),
    );
  }, []);

  const removeSavedSearch = useCallback((savedSearchId: string) => {
    setSavedSearches((current) => current.filter((entry) => entry.id !== savedSearchId));
  }, []);

  const requestApplySavedSearch = useCallback((savedSearchId: string) => {
    setPendingApplySavedSearchId(savedSearchId);
  }, []);

  const clearPendingApplySavedSearch = useCallback(() => {
    setPendingApplySavedSearchId(null);
  }, []);

  const clearAllBellAlerts = useCallback(async () => {
    const searchesWithAlerts = getSavedSearchesWithUnseenAlerts(savedSearches);
    if (searchesWithAlerts.length === 0) {
      return;
    }

    setIsClearingAllBellAlerts(true);
    setClearAllBellAlertsError(null);

    const results = await Promise.allSettled(
      searchesWithAlerts.map(async (savedSearch) => {
        const response = await acknowledgeSavedSearchAlerts(savedSearch.id);
        return { id: savedSearch.id, checkStatus: response.checkStatus };
      }),
    );

    for (const result of results) {
      if (result.status === "fulfilled") {
        updateCheckStatus(result.value.id, result.value.checkStatus);
      }
    }

    if (results.some((result) => result.status === "rejected")) {
      setClearAllBellAlertsError("Something went wrong while clearing some alerts.");
    }

    setIsClearingAllBellAlerts(false);
  }, [savedSearches, updateCheckStatus]);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (user === null) {
      setSavedSearches([]);
      setSavedSearchesLoadError(null);
      setIsLoadingSavedSearches(false);
      setPendingApplySavedSearchId(null);
      setIsClearingAllBellAlerts(false);
      setClearAllBellAlertsError(null);
      return;
    }

    void refreshSavedSearches({ showLoading: true });
  }, [user?.id, isAuthLoading, refreshSavedSearches]);

  useEffect(() => {
    if (isAuthLoading || user === null) {
      return;
    }

    const pollSavedSearches = () => {
      void refreshSavedSearches();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        pollSavedSearches();
      }
    };

    const handleWindowFocus = () => {
      pollSavedSearches();
    };

    const intervalId = window.setInterval(
      pollSavedSearches,
      SAVED_SEARCH_ALERTS_POLL_INTERVAL_MS,
    );

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleWindowFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [user?.id, isAuthLoading, refreshSavedSearches]);

  const totalUnseenNewMatchCount = useMemo(
    () => sumUnseenNewMatchCount(savedSearches),
    [savedSearches],
  );

  const savedSearchesWithUnseenAlerts = useMemo(
    () => getSavedSearchesWithUnseenAlerts(savedSearches),
    [savedSearches],
  );

  const value = useMemo(
    () => ({
      savedSearches,
      isLoadingSavedSearches,
      savedSearchesLoadError,
      refreshSavedSearches,
      updateCheckStatus,
      prependSavedSearch,
      replaceSavedSearch,
      removeSavedSearch,
      totalUnseenNewMatchCount,
      savedSearchesWithUnseenAlerts,
      pendingApplySavedSearchId,
      requestApplySavedSearch,
      clearPendingApplySavedSearch,
      isClearingAllBellAlerts,
      clearAllBellAlertsError,
      clearAllBellAlerts,
    }),
    [
      savedSearches,
      isLoadingSavedSearches,
      savedSearchesLoadError,
      refreshSavedSearches,
      updateCheckStatus,
      prependSavedSearch,
      replaceSavedSearch,
      removeSavedSearch,
      totalUnseenNewMatchCount,
      savedSearchesWithUnseenAlerts,
      pendingApplySavedSearchId,
      requestApplySavedSearch,
      clearPendingApplySavedSearch,
      isClearingAllBellAlerts,
      clearAllBellAlertsError,
      clearAllBellAlerts,
    ],
  );

  return (
    <SavedSearchAlertsContext.Provider value={value}>{children}</SavedSearchAlertsContext.Provider>
  );
}

export function useSavedSearchAlerts(): SavedSearchAlertsContextValue {
  const context = useContext(SavedSearchAlertsContext);

  if (context === null) {
    throw new Error("useSavedSearchAlerts must be used within a SavedSearchAlertsProvider");
  }

  return context;
}
