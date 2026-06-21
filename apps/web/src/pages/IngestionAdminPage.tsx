import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  CompanySourcesRequestError,
  fetchCompanySources,
  registerCompanySource,
  updateCompanySource,
} from "../api/company-sources.js";
import {
  CompaniesRequestError,
  bulkImportCompanies,
  createCompany,
  fetchAdminCompanies,
  updateCompany,
} from "../api/companies.js";
import {
  batchEnqueueIngestion,
  enqueueIngestion,
  fetchIngestionRuns,
  fetchIngestionSources,
  fetchSourceHealthOverview,
  IngestionRequestError,
} from "../api/ingestion.js";
import {
  createSourceDiscoveryBatchRun,
  fetchSourceDiscoveryBatchRun,
  fetchSourceDiscoveryBatchRuns,
  SourceDiscoveryBatchRequestError,
} from "../api/source-discovery-batch.js";
import {
  bulkConvertSourceDiscoveries,
  convertSourceDiscovery,
  fetchActionableSourceDiscoveries,
  fetchSourceDiscoveries,
  rejectSourceDiscovery,
  runSourceDiscovery,
  SourceDiscoveriesRequestError,
} from "../api/source-discoveries.js";
import {
  CompanyCreateForm,
  type CompanyCreateFormValues,
} from "../components/admin/CompanyCreateForm.js";
import { CompanyBulkImportPanel } from "../components/admin/CompanyBulkImportPanel.js";
import {
  CompanyEditPanel,
  type CompanyEditFormValues,
} from "../components/admin/CompanyEditPanel.js";
import { CompanyPicker } from "../components/admin/CompanyPicker.js";
import { CompanySourceList } from "../components/admin/CompanySourceList.js";
import { CompanySourcePanel } from "../components/admin/CompanySourcePanel.js";
import { CompanySourceRegisterForm } from "../components/admin/CompanySourceRegisterForm.js";
import { IngestionRunDetailDrawer } from "../components/admin/IngestionRunDetailDrawer.js";
import { IngestionRunsTable } from "../components/admin/IngestionRunsTable.js";
import { SourceHealthOverviewPanel } from "../components/admin/SourceHealthOverviewPanel.js";
import { SourceDiscoveryBatchPanel } from "../components/admin/SourceDiscoveryBatchPanel.js";
import type { SourceDiscoveryBatchRunMode } from "../components/admin/SourceDiscoveryBatchPanel.js";
import { SourceDiscoveryBulkConvertPanel } from "../components/admin/SourceDiscoveryBulkConvertPanel.js";
import { SourceIngestionBatchPanel } from "../components/admin/SourceIngestionBatchPanel.js";
import { SourceDiscoveryReviewPanel } from "../components/admin/SourceDiscoveryReviewPanel.js";
import type {
  BulkImportCompaniesResponse,
  BulkImportCompanyRow,
} from "../types/company-bulk-import.js";
import type {
  CompanySourceResponse,
  RegisterCompanySourceResponse,
} from "../types/company-source.js";
import type { IngestionRunListItem } from "../types/ingestion.js";
import type {
  BatchIngestionRowResult,
  BatchIngestionSummary,
  IngestionSourceListItem,
  RecentBatchIngestionFeedback,
} from "../types/ingestion.js";
import type { CompanyResponse } from "../types/search.js";
import type {
  BulkConvertDiscoveryRowResult,
  BulkConvertDiscoveriesSummary,
  ConvertCompanySourceResult,
  DiscoveredCompanySourceResponse,
  RecentBulkConvertFeedback,
} from "../types/source-discovery.js";
import type { SourceDiscoveryBatchRun } from "../types/source-discovery-batch.js";
import { formatRunDiscoverySuccessMessage } from "../utils/formatRunDiscoverySuccessMessage.js";
import { isTerminalIngestionRunStatus } from "../utils/ingestionRunStatus.js";
import {
  pickBatchDiscoveryRunOnMount,
  resolveLatestCompletedBatchDiscoveryRun,
  shouldClearTransientBatchDiscoveryCompletion,
} from "../admin/batchDiscoveryAdminState.js";
import {
  isActiveSourceDiscoveryBatchRunStatus,
  isTerminalSourceDiscoveryBatchRunStatus,
  shouldRefreshDiscoveriesAfterBatchRun,
} from "../utils/sourceDiscoveryBatchRunDisplay.js";
import {
  runActionableDiscoveriesLoad,
  runCompanyDiscoveriesLoad,
} from "../admin/discoveryListLoad.js";
import {
  buildRecentBulkConvertFeedback,
  extractRecentlyConvertedSourceIds,
  reconcileNewlySurfacedDiscoveryIds,
} from "../admin/bulkConvertAdminState.js";
import {
  buildRecentBatchIngestionFeedback,
  DEFAULT_BATCH_INGESTION_HEALTH_FILTER,
  filterBatchIngestionSourcesByHealth,
  buildBatchIngestionHealthFilterOptions,
  reconcileBatchIngestionSelection,
  listSelectableEnabledBatchIngestionSourceIds,
  type BatchIngestionHealthFilter,
} from "../admin/batchIngestionAdminState.js";
import {
  deriveNewlySurfacedDiscoveryIdsFromRefresh,
  runTerminalBatchActionableDiscoveryRefresh,
} from "../admin/batchDiscoveryActionableRefreshState.js";
import { DEFAULT_SOURCE_HEALTH_OVERVIEW_FILTERS } from "../types/source-health-overview.js";
import type {
  SourceHealthOverview,
  SourceHealthOverviewFilters,
} from "../types/source-health-overview.js";
import {
  areAllBatchIngestionPollTargetsComplete,
  BATCH_INGESTION_POLL_INTERVAL_MS,
  buildBatchIngestionPollTargets,
  computeBatchIngestionPollMaxDurationMs,
  mergePolledIngestionSources,
  type BatchIngestionPollTarget,
} from "../admin/batchIngestionPollingState.js";

const RUNS_POLL_INTERVAL_MS = 2000;
const RUNS_POLL_MAX_DURATION_MS = 60_000;
const BATCH_DISCOVERY_POLL_INTERVAL_MS = 2000;
const BATCH_DISCOVERY_POLL_MAX_DURATION_MS = 30 * 60_000;
const ADMIN_COMPANY_WORKFLOW_ID = "admin-company-workflow";

type RunsPollingTarget = {
  sourceId: string;
  baselineTopRunId: string | null;
};

function shouldStopRunsPolling(
  fetchedRuns: IngestionRunListItem[] | null,
  target: RunsPollingTarget,
): boolean {
  if (fetchedRuns === null || fetchedRuns.length === 0) {
    return false;
  }

  const topRun = fetchedRuns[0];

  return (
    topRun.id !== target.baselineTopRunId && isTerminalIngestionRunStatus(topRun.status)
  );
}

function formatRegisterSuccessMessage(
  result: RegisterCompanySourceResponse | ConvertCompanySourceResult,
): string {
  const label = result.displayName ?? result.externalId;
  const providerLabels: Record<
    RegisterCompanySourceResponse["provider"],
    string
  > = {
    greenhouse: "Greenhouse",
    lever: "Lever",
    ashby: "Ashby",
  };
  const providerLabel = providerLabels[result.provider];

  if (result.outcome === "created") {
    return `${providerLabel} source registered (${label}).`;
  }

  return `Existing ${providerLabel} source reused (${label}).`;
}

export function IngestionAdminPage() {
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [isLoadingCompanies, setIsLoadingCompanies] = useState(true);
  const [companiesErrorMessage, setCompaniesErrorMessage] = useState<string | null>(null);

  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [sources, setSources] = useState<CompanySourceResponse[]>([]);
  const [isLoadingSources, setIsLoadingSources] = useState(false);
  const [sourcesErrorMessage, setSourcesErrorMessage] = useState<string | null>(null);

  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [runs, setRuns] = useState<IngestionRunListItem[]>([]);
  const [isLoadingRuns, setIsLoadingRuns] = useState(false);
  const [isRefreshingRuns, setIsRefreshingRuns] = useState(false);
  const [runsErrorMessage, setRunsErrorMessage] = useState<string | null>(null);

  const [isUpdatingSource, setIsUpdatingSource] = useState(false);
  const [updateErrorMessage, setUpdateErrorMessage] = useState<string | null>(null);

  const [isEnqueueing, setIsEnqueueing] = useState(false);
  const [enqueueMessage, setEnqueueMessage] = useState<string | null>(null);
  const [enqueueErrorMessage, setEnqueueErrorMessage] = useState<string | null>(null);

  const [isRegistering, setIsRegistering] = useState(false);
  const [registerErrorMessage, setRegisterErrorMessage] = useState<string | null>(null);
  const [registerSuccessMessage, setRegisterSuccessMessage] = useState<string | null>(null);
  const [registrationInputResetKey, setRegistrationInputResetKey] = useState(0);

  const [isCreatingCompany, setIsCreatingCompany] = useState(false);
  const [createCompanyErrorMessage, setCreateCompanyErrorMessage] = useState<string | null>(
    null,
  );
  const [createCompanySuccessMessage, setCreateCompanySuccessMessage] = useState<
    string | null
  >(null);
  const [companyFormResetKey, setCompanyFormResetKey] = useState(0);

  const [isUpdatingCompany, setIsUpdatingCompany] = useState(false);
  const [updateCompanyErrorMessage, setUpdateCompanyErrorMessage] = useState<string | null>(
    null,
  );
  const [updateCompanySuccessMessage, setUpdateCompanySuccessMessage] = useState<
    string | null
  >(null);

  const [isBulkImporting, setIsBulkImporting] = useState(false);
  const [bulkImportRequestErrorMessage, setBulkImportRequestErrorMessage] = useState<
    string | null
  >(null);
  const [bulkImportResult, setBulkImportResult] = useState<BulkImportCompaniesResponse | null>(
    null,
  );

  const [discoveries, setDiscoveries] = useState<DiscoveredCompanySourceResponse[]>([]);
  const [isLoadingDiscoveries, setIsLoadingDiscoveries] = useState(false);
  const [isRefreshingDiscoveries, setIsRefreshingDiscoveries] = useState(false);
  const [discoveriesErrorMessage, setDiscoveriesErrorMessage] = useState<string | null>(null);
  const [isRunningDiscovery, setIsRunningDiscovery] = useState(false);
  const [runDiscoveryMessage, setRunDiscoveryMessage] = useState<string | null>(null);
  const [runDiscoveryErrorMessage, setRunDiscoveryErrorMessage] = useState<string | null>(null);
  const [actingDiscoveryId, setActingDiscoveryId] = useState<string | null>(null);
  const [discoveryActionErrorMessage, setDiscoveryActionErrorMessage] = useState<string | null>(
    null,
  );
  const [convertDiscoverySuccessMessage, setConvertDiscoverySuccessMessage] = useState<
    string | null
  >(null);

  const [actionableDiscoveries, setActionableDiscoveries] = useState<
    DiscoveredCompanySourceResponse[]
  >([]);
  const [selectedBulkDiscoveryIds, setSelectedBulkDiscoveryIds] = useState<string[]>([]);
  const [bulkConvertRowResults, setBulkConvertRowResults] = useState<
    Record<string, BulkConvertDiscoveryRowResult>
  >({});
  const [bulkConvertSummary, setBulkConvertSummary] = useState<BulkConvertDiscoveriesSummary | null>(
    null,
  );
  const [isLoadingActionableDiscoveries, setIsLoadingActionableDiscoveries] = useState(false);
  const [isRefreshingActionableDiscoveries, setIsRefreshingActionableDiscoveries] = useState(false);
  const [actionableDiscoveriesErrorMessage, setActionableDiscoveriesErrorMessage] = useState<
    string | null
  >(null);
  const [isBulkConverting, setIsBulkConverting] = useState(false);
  const [bulkConvertRequestErrorMessage, setBulkConvertRequestErrorMessage] = useState<
    string | null
  >(null);
  const [recentBulkConvertFeedback, setRecentBulkConvertFeedback] =
    useState<RecentBulkConvertFeedback | null>(null);
  const [newlySurfacedDiscoveryIds, setNewlySurfacedDiscoveryIds] = useState<string[]>([]);
  const [actionableDiscoveriesRefreshTimedOut, setActionableDiscoveriesRefreshTimedOut] =
    useState(false);

  const [batchIngestionSources, setBatchIngestionSources] = useState<IngestionSourceListItem[]>([]);
  const [selectedBatchIngestionSourceIds, setSelectedBatchIngestionSourceIds] = useState<string[]>(
    [],
  );
  const [batchIngestionRowResults, setBatchIngestionRowResults] = useState<
    Record<string, BatchIngestionRowResult>
  >({});
  const [batchIngestionSummary, setBatchIngestionSummary] =
    useState<BatchIngestionSummary | null>(null);
  const [isLoadingBatchIngestionSources, setIsLoadingBatchIngestionSources] = useState(false);
  const [isRefreshingBatchIngestionSources, setIsRefreshingBatchIngestionSources] = useState(false);
  const [batchIngestionSourcesErrorMessage, setBatchIngestionSourcesErrorMessage] = useState<
    string | null
  >(null);
  const [isBatchEnqueueing, setIsBatchEnqueueing] = useState(false);
  const [batchIngestionRequestErrorMessage, setBatchIngestionRequestErrorMessage] = useState<
    string | null
  >(null);
  const [recentBatchIngestionFeedback, setRecentBatchIngestionFeedback] =
    useState<RecentBatchIngestionFeedback | null>(null);
  const [recentlyConvertedSourceIds, setRecentlyConvertedSourceIds] = useState<string[]>([]);
  const [batchIngestionPollTargets, setBatchIngestionPollTargets] = useState<
    BatchIngestionPollTarget[] | null
  >(null);
  const [isPollingBatchIngestion, setIsPollingBatchIngestion] = useState(false);
  const [batchIngestionPollTimedOut, setBatchIngestionPollTimedOut] = useState(false);
  const [batchIngestionHealthFilter, setBatchIngestionHealthFilter] =
    useState<BatchIngestionHealthFilter>(DEFAULT_BATCH_INGESTION_HEALTH_FILTER);

  const [batchDiscoveryRun, setBatchDiscoveryRun] = useState<SourceDiscoveryBatchRun | null>(null);
  const [batchDiscoveryRunMode, setBatchDiscoveryRunMode] =
    useState<SourceDiscoveryBatchRunMode>("all");
  const [batchSelectedCompanyIds, setBatchSelectedCompanyIds] = useState<string[]>([]);
  const [isStartingBatchDiscovery, setIsStartingBatchDiscovery] = useState(false);
  const [isPollingBatchDiscovery, setIsPollingBatchDiscovery] = useState(false);
  const [batchDiscoveryErrorMessage, setBatchDiscoveryErrorMessage] = useState<string | null>(
    null,
  );
  const batchDiscoveryPollInFlightRef = useRef(false);
  const batchIngestionPollInFlightRef = useRef(false);
  const actionableDiscoveriesBeforeBatchRef = useRef<DiscoveredCompanySourceResponse[]>([]);
  const lastHandledTerminalBatchDiscoveryRunIdRef = useRef<string | null>(null);
  const [dismissedBatchRunId, setDismissedBatchRunId] = useState<string | null>(null);

  const [runsPollingTarget, setRunsPollingTarget] = useState<RunsPollingTarget | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const runsLoadInFlightRef = useRef(false);

  const [sourceHealthOverview, setSourceHealthOverview] = useState<SourceHealthOverview | null>(
    null,
  );
  const [isLoadingSourceHealthOverview, setIsLoadingSourceHealthOverview] = useState(true);
  const [isRefreshingSourceHealthOverview, setIsRefreshingSourceHealthOverview] = useState(false);
  const [sourceHealthOverviewErrorMessage, setSourceHealthOverviewErrorMessage] = useState<
    string | null
  >(null);
  const [sourceHealthOverviewFilters, setSourceHealthOverviewFilters] =
    useState<SourceHealthOverviewFilters>(DEFAULT_SOURCE_HEALTH_OVERVIEW_FILTERS);

  const clearBulkConvertFeedback = useCallback(() => {
    setBulkConvertSummary(null);
    setBulkConvertRowResults({});
    setBulkConvertRequestErrorMessage(null);
    setRecentBulkConvertFeedback(null);
  }, []);

  const clearTransientBatchDiscoveryCompletion = useCallback(() => {
    setBatchDiscoveryRun((current) => {
      if (shouldClearTransientBatchDiscoveryCompletion(current)) {
        if (current !== null) {
          setDismissedBatchRunId(current.id);
        }
        return null;
      }

      return current;
    });
  }, []);

  const clearBatchIngestionFeedback = useCallback(() => {
    setBatchIngestionSummary(null);
    setBatchIngestionRowResults({});
    setBatchIngestionRequestErrorMessage(null);
    setRecentBatchIngestionFeedback(null);
  }, []);

  const loadCompanies = useCallback(async (options?: { isMounted?: () => boolean }) => {
    const isMounted = options?.isMounted ?? (() => true);

    setIsLoadingCompanies(true);
    setCompaniesErrorMessage(null);

    try {
      const response = await fetchAdminCompanies();
      if (isMounted()) {
        setCompanies(response.companies);
      }
      return response.companies;
    } catch (error) {
      if (isMounted()) {
        if (error instanceof CompaniesRequestError) {
          setCompaniesErrorMessage(error.message);
        } else {
          setCompaniesErrorMessage("Something went wrong while loading companies.");
        }
      }
      return null;
    } finally {
      if (isMounted()) {
        setIsLoadingCompanies(false);
      }
    }
  }, []);

  const loadSources = useCallback(
    async (
      companyId: string,
      options?: { clearSelection?: boolean; isMounted?: () => boolean },
    ) => {
      const clearSelection = options?.clearSelection ?? false;
      const isMounted = options?.isMounted ?? (() => true);

      setIsLoadingSources(true);
      setSourcesErrorMessage(null);

      if (clearSelection) {
        setSelectedSourceId(null);
      }

      try {
        const response = await fetchCompanySources(companyId);
        if (isMounted()) {
          setSources(response.sources);
        }
      } catch (error) {
        if (isMounted()) {
          setSources([]);
          if (error instanceof CompanySourcesRequestError) {
            setSourcesErrorMessage(error.message);
          } else {
            setSourcesErrorMessage("Something went wrong while loading sources.");
          }
        }
      } finally {
        if (isMounted()) {
          setIsLoadingSources(false);
        }
      }
    },
    [],
  );

  const loadDiscoveries = useCallback(
    async (
      companyId: string,
      options?: { refreshing?: boolean; isMounted?: () => boolean },
    ) => {
      const refreshing = options?.refreshing ?? false;
      const isMounted = options?.isMounted ?? (() => true);

      await runCompanyDiscoveriesLoad({
        refreshing,
        isMounted,
        fetchDiscoveries: () => fetchSourceDiscoveries(companyId),
        setRefreshing: setIsRefreshingDiscoveries,
        setLoading: setIsLoadingDiscoveries,
        clearError: () => setDiscoveriesErrorMessage(null),
        applySuccess: (discoveries) => setDiscoveries(discoveries),
        applyError: (error) => {
          setDiscoveries([]);
          if (error instanceof SourceDiscoveriesRequestError) {
            setDiscoveriesErrorMessage(error.message);
          } else {
            setDiscoveriesErrorMessage("Something went wrong while loading discovered sources.");
          }
        },
      });
    },
    [],
  );

  const loadActionableDiscoveries = useCallback(
    async (options?: { refreshing?: boolean; isMounted?: () => boolean }) => {
      const refreshing = options?.refreshing ?? false;
      const isMounted = options?.isMounted ?? (() => true);

      await runActionableDiscoveriesLoad({
        refreshing,
        isMounted,
        fetchActionable: fetchActionableSourceDiscoveries,
        setRefreshing: setIsRefreshingActionableDiscoveries,
        setLoading: setIsLoadingActionableDiscoveries,
        clearError: () => setActionableDiscoveriesErrorMessage(null),
        applySuccess: (discoveries) => {
          setActionableDiscoveries(discoveries);
          setSelectedBulkDiscoveryIds((currentSelected) =>
            currentSelected.filter((id) => discoveries.some((discovery) => discovery.id === id)),
          );
          setBulkConvertRowResults((currentRowResults) =>
            Object.fromEntries(
              Object.entries(currentRowResults).filter(([id]) =>
                discoveries.some((discovery) => discovery.id === id),
              ),
            ),
          );
          setNewlySurfacedDiscoveryIds((current) =>
            reconcileNewlySurfacedDiscoveryIds(
              current,
              discoveries.map((discovery) => discovery.id),
            ),
          );
        },
        applyError: (error) => {
          setActionableDiscoveries([]);
          if (error instanceof SourceDiscoveriesRequestError) {
            setActionableDiscoveriesErrorMessage(error.message);
          } else {
            setActionableDiscoveriesErrorMessage(
              "Something went wrong while loading actionable discoveries.",
            );
          }
        },
      });
    },
    [],
  );

  const refreshActionableDiscoveriesAfterTerminalBatch = useCallback(
    async (run: SourceDiscoveryBatchRun) => {
      const beforeDiscoveryIds = actionableDiscoveriesBeforeBatchRef.current.map(
        (discovery) => discovery.id,
      );

      setIsRefreshingActionableDiscoveries(true);
      setActionableDiscoveriesRefreshTimedOut(false);
      setActionableDiscoveriesErrorMessage(null);

      let timedOut = false;

      try {
        const result = await runTerminalBatchActionableDiscoveryRefresh({
          run,
          beforeDiscoveries: actionableDiscoveriesBeforeBatchRef.current,
          fetchActionable: async () => {
            const response = await fetchActionableSourceDiscoveries();
            return response.discoveries;
          },
          onDiscoveries: (discoveries) => {
            setActionableDiscoveries(discoveries);
            setSelectedBulkDiscoveryIds((currentSelected) =>
              currentSelected.filter((id) => discoveries.some((discovery) => discovery.id === id)),
            );
            setBulkConvertRowResults((currentRowResults) =>
              Object.fromEntries(
                Object.entries(currentRowResults).filter(([id]) =>
                  discoveries.some((discovery) => discovery.id === id),
                ),
              ),
            );
            setNewlySurfacedDiscoveryIds(
              deriveNewlySurfacedDiscoveryIdsFromRefresh(beforeDiscoveryIds, discoveries),
            );
          },
          onError: (error) => {
            setActionableDiscoveries([]);
            if (error instanceof SourceDiscoveriesRequestError) {
              setActionableDiscoveriesErrorMessage(error.message);
            } else {
              setActionableDiscoveriesErrorMessage(
                "Something went wrong while loading actionable discoveries.",
              );
            }
          },
        });
        timedOut = result.timedOut;
      } finally {
        setIsRefreshingActionableDiscoveries(false);
        if (timedOut) {
          setActionableDiscoveriesRefreshTimedOut(true);
        }
      }
    },
    [],
  );

  const loadBatchIngestionSources = useCallback(
    async (options?: { refreshing?: boolean; isMounted?: () => boolean }) => {
      const refreshing = options?.refreshing ?? false;
      const isMounted = options?.isMounted ?? (() => true);

      if (refreshing) {
        setIsRefreshingBatchIngestionSources(true);
      } else {
        setIsLoadingBatchIngestionSources(true);
      }

      setBatchIngestionSourcesErrorMessage(null);

      try {
        const response = await fetchIngestionSources();
        if (isMounted()) {
          setBatchIngestionSources(response.sources);
          setSelectedBatchIngestionSourceIds((currentSelected) =>
            currentSelected.filter((id) => response.sources.some((source) => source.id === id)),
          );
          setBatchIngestionRowResults((currentRowResults) =>
            Object.fromEntries(
              Object.entries(currentRowResults).filter(([id]) =>
                response.sources.some((source) => source.id === id),
              ),
            ),
          );
        }
      } catch (error) {
        if (isMounted()) {
          setBatchIngestionSources([]);
          if (error instanceof IngestionRequestError) {
            setBatchIngestionSourcesErrorMessage(error.message);
          } else {
            setBatchIngestionSourcesErrorMessage(
              "Something went wrong while loading verified sources.",
            );
          }
        }
      } finally {
        if (refreshing) {
          setIsRefreshingBatchIngestionSources(false);
        } else {
          setIsLoadingBatchIngestionSources(false);
        }
      }
    },
    [],
  );

  const loadSourceHealthOverview = useCallback(
    async (options?: { refreshing?: boolean; isMounted?: () => boolean }) => {
      const refreshing = options?.refreshing ?? false;
      const isMounted = options?.isMounted ?? (() => true);

      if (refreshing) {
        setIsRefreshingSourceHealthOverview(true);
      } else {
        setIsLoadingSourceHealthOverview(true);
      }

      setSourceHealthOverviewErrorMessage(null);

      try {
        const response = await fetchSourceHealthOverview();
        if (isMounted()) {
          setSourceHealthOverview(response);
        }
      } catch (error) {
        if (isMounted()) {
          setSourceHealthOverview(null);
          if (error instanceof IngestionRequestError) {
            setSourceHealthOverviewErrorMessage(error.message);
          } else {
            setSourceHealthOverviewErrorMessage(
              "Something went wrong while loading the source health overview.",
            );
          }
        }
      } finally {
        if (isMounted()) {
          if (refreshing) {
            setIsRefreshingSourceHealthOverview(false);
          } else {
            setIsLoadingSourceHealthOverview(false);
          }
        }
      }
    },
    [],
  );

  const loadBatchDiscoveryRuns = useCallback(async (options?: { isMounted?: () => boolean }) => {
    const isMounted = options?.isMounted ?? (() => true);

    try {
      const response = await fetchSourceDiscoveryBatchRuns(10);
      if (!isMounted()) {
        return;
      }

      const runToRestore = pickBatchDiscoveryRunOnMount(response.runs);
      if (runToRestore !== null) {
        setBatchDiscoveryRun(runToRestore);
      }
    } catch (error) {
      if (!isMounted()) {
        return;
      }

      if (error instanceof SourceDiscoveryBatchRequestError) {
        setBatchDiscoveryErrorMessage(error.message);
      } else {
        setBatchDiscoveryErrorMessage("Something went wrong while loading batch discovery runs.");
      }
    }
  }, []);

  const refreshBatchDiscoveryRun = useCallback(
    async (runId: string, options?: { isMounted?: () => boolean }) => {
      const isMounted = options?.isMounted ?? (() => true);

      try {
        const response = await fetchSourceDiscoveryBatchRun(runId);
        if (isMounted()) {
          setBatchDiscoveryRun(response.run);
        }
        return response.run;
      } catch (error) {
        if (isMounted() && error instanceof SourceDiscoveryBatchRequestError) {
          setBatchDiscoveryErrorMessage(error.message);
        }
        return null;
      }
    },
    [],
  );

  useEffect(() => {
    let isMounted = true;

    void loadSourceHealthOverview({ isMounted: () => isMounted });

    return () => {
      isMounted = false;
    };
  }, [loadSourceHealthOverview]);

  useEffect(() => {
    let isMounted = true;

    void loadCompanies({ isMounted: () => isMounted });

    return () => {
      isMounted = false;
    };
  }, [loadCompanies]);

  useEffect(() => {
    let isMounted = true;

    void loadBatchDiscoveryRuns({ isMounted: () => isMounted });

    return () => {
      isMounted = false;
    };
  }, [loadBatchDiscoveryRuns]);

  useEffect(() => {
    let isMounted = true;

    void loadActionableDiscoveries({ isMounted: () => isMounted });

    return () => {
      isMounted = false;
    };
  }, [loadActionableDiscoveries]);

  useEffect(() => {
    let isMounted = true;

    void loadBatchIngestionSources({ isMounted: () => isMounted });

    return () => {
      isMounted = false;
    };
  }, [loadBatchIngestionSources]);

  useEffect(() => {
    if (selectedCompanyId === null) {
      setSources([]);
      setSourcesErrorMessage(null);
      setIsLoadingSources(false);
      return;
    }

    let isMounted = true;

    void loadSources(selectedCompanyId, {
      clearSelection: true,
      isMounted: () => isMounted,
    });

    return () => {
      isMounted = false;
    };
  }, [selectedCompanyId, loadSources]);

  useEffect(() => {
    if (selectedCompanyId === null) {
      setDiscoveries([]);
      setDiscoveriesErrorMessage(null);
      setIsLoadingDiscoveries(false);
      setIsRefreshingDiscoveries(false);
      return;
    }

    let isMounted = true;

    void loadDiscoveries(selectedCompanyId, { isMounted: () => isMounted });

    return () => {
      isMounted = false;
    };
  }, [selectedCompanyId, loadDiscoveries]);

  const loadRuns = useCallback(
    async (
      sourceId: string,
      options?: { refreshing?: boolean; isMounted?: () => boolean },
    ): Promise<IngestionRunListItem[] | null> => {
      const refreshing = options?.refreshing ?? false;
      const isMounted = options?.isMounted ?? (() => true);

      if (refreshing) {
        setIsRefreshingRuns(true);
      } else {
        setIsLoadingRuns(true);
      }

      setRunsErrorMessage(null);

      try {
        const response = await fetchIngestionRuns(sourceId);
        if (isMounted()) {
          setRuns(response.runs);
        }
        return response.runs;
      } catch (error) {
        if (isMounted()) {
          setRuns([]);
          if (error instanceof IngestionRequestError) {
            setRunsErrorMessage(error.message);
          } else {
            setRunsErrorMessage("Something went wrong while loading ingestion runs.");
          }
        }
        return null;
      } finally {
        if (isMounted()) {
          if (refreshing) {
            setIsRefreshingRuns(false);
          } else {
            setIsLoadingRuns(false);
          }
        }
      }
    },
    [],
  );

  useEffect(() => {
    setRunsPollingTarget(null);
    setSelectedRunId(null);
  }, [selectedCompanyId, selectedSourceId]);

  useEffect(() => {
    if (selectedSourceId === null) {
      setRuns([]);
      setRunsErrorMessage(null);
      setIsLoadingRuns(false);
      setIsRefreshingRuns(false);
      return;
    }

    void loadRuns(selectedSourceId);
  }, [selectedSourceId, loadRuns]);

  useEffect(() => {
    if (runsPollingTarget === null) {
      return;
    }

    let isMounted = true;
    const startedAt = Date.now();
    const target = runsPollingTarget;

    const stopPolling = () => {
      if (isMounted) {
        setRunsPollingTarget(null);
      }
    };

    const poll = async () => {
      if (!isMounted) {
        return;
      }

      if (selectedSourceId !== target.sourceId) {
        stopPolling();
        return;
      }

      if (Date.now() - startedAt >= RUNS_POLL_MAX_DURATION_MS) {
        stopPolling();
        return;
      }

      if (runsLoadInFlightRef.current) {
        return;
      }

      runsLoadInFlightRef.current = true;

      try {
        const fetchedRuns = await loadRuns(target.sourceId, {
          refreshing: true,
          isMounted: () => isMounted,
        });

        if (!isMounted) {
          return;
        }

        if (shouldStopRunsPolling(fetchedRuns, target)) {
          stopPolling();
          if (selectedCompanyId !== null) {
            void loadSources(selectedCompanyId, { clearSelection: false });
          }
        }
      } finally {
        runsLoadInFlightRef.current = false;
      }
    };

    const intervalId = window.setInterval(() => {
      void poll();
    }, RUNS_POLL_INTERVAL_MS);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, [runsPollingTarget, loadRuns, selectedSourceId, selectedCompanyId, loadSources]);

  useEffect(() => {
    if (
      batchDiscoveryRun === null ||
      !isActiveSourceDiscoveryBatchRunStatus(batchDiscoveryRun.status)
    ) {
      setIsPollingBatchDiscovery(false);
      return;
    }

    let isMounted = true;
    const startedAt = Date.now();
    const runId = batchDiscoveryRun.id;

    const poll = async () => {
      if (!isMounted) {
        return;
      }

      if (Date.now() - startedAt >= BATCH_DISCOVERY_POLL_MAX_DURATION_MS) {
        setIsPollingBatchDiscovery(false);
        return;
      }

      if (batchDiscoveryPollInFlightRef.current) {
        return;
      }

      batchDiscoveryPollInFlightRef.current = true;
      setIsPollingBatchDiscovery(true);

      try {
        const updatedRun = await refreshBatchDiscoveryRun(runId, { isMounted: () => isMounted });
        if (!isMounted || updatedRun === null) {
          return;
        }

        if (isTerminalSourceDiscoveryBatchRunStatus(updatedRun.status)) {
          setIsPollingBatchDiscovery(false);
          clearBulkConvertFeedback();

          if (shouldRefreshDiscoveriesAfterBatchRun(updatedRun, selectedCompanyId)) {
            void loadDiscoveries(selectedCompanyId!, { refreshing: true });
          }
        }
      } finally {
        batchDiscoveryPollInFlightRef.current = false;
      }
    };

    void poll();

    const intervalId = window.setInterval(() => {
      void poll();
    }, BATCH_DISCOVERY_POLL_INTERVAL_MS);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
      setIsPollingBatchDiscovery(false);
    };
  }, [batchDiscoveryRun, refreshBatchDiscoveryRun, selectedCompanyId, loadDiscoveries, clearBulkConvertFeedback]);

  useEffect(() => {
    if (batchDiscoveryRun === null) {
      return;
    }

    if (!isTerminalSourceDiscoveryBatchRunStatus(batchDiscoveryRun.status)) {
      return;
    }

    if (lastHandledTerminalBatchDiscoveryRunIdRef.current === batchDiscoveryRun.id) {
      return;
    }

    lastHandledTerminalBatchDiscoveryRunIdRef.current = batchDiscoveryRun.id;
    void refreshActionableDiscoveriesAfterTerminalBatch(batchDiscoveryRun);
  }, [batchDiscoveryRun, refreshActionableDiscoveriesAfterTerminalBatch]);

  useEffect(() => {
    if (batchIngestionPollTargets === null || batchIngestionPollTargets.length === 0) {
      setIsPollingBatchIngestion(false);
      return;
    }

    let isMounted = true;
    const startedAt = Date.now();
    const targets = batchIngestionPollTargets;
    const pollSourceIds = targets.map((target) => target.sourceId);
    const maxDurationMs = computeBatchIngestionPollMaxDurationMs(targets.length);

    const stopPolling = (options?: { timedOut?: boolean }) => {
      if (!isMounted) {
        return;
      }

      setBatchIngestionPollTargets(null);
      setIsPollingBatchIngestion(false);
      if (options?.timedOut) {
        setBatchIngestionPollTimedOut(true);
      }
    };

    const poll = async () => {
      if (!isMounted) {
        return;
      }

      if (Date.now() - startedAt >= maxDurationMs) {
        stopPolling({ timedOut: true });
        return;
      }

      if (batchIngestionPollInFlightRef.current) {
        return;
      }

      batchIngestionPollInFlightRef.current = true;
      setIsPollingBatchIngestion(true);

      try {
        const response = await fetchIngestionSources();
        if (!isMounted) {
          return;
        }

        setBatchIngestionSources((current) =>
          mergePolledIngestionSources(current, response.sources, pollSourceIds),
        );

        const sourcesById = new Map(response.sources.map((source) => [source.id, source]));
        if (areAllBatchIngestionPollTargetsComplete(targets, sourcesById)) {
          stopPolling();
        }
      } catch {
        // Keep polling on transient fetch errors until timeout.
      } finally {
        batchIngestionPollInFlightRef.current = false;
      }
    };

    void poll();

    const intervalId = window.setInterval(() => {
      void poll();
    }, BATCH_INGESTION_POLL_INTERVAL_MS);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
      setIsPollingBatchIngestion(false);
    };
  }, [batchIngestionPollTargets]);

  const selectedSource =
    sources.find((source) => source.id === selectedSourceId) ?? null;

  const selectedCompany =
    companies.find((company) => company.id === selectedCompanyId) ?? null;

  const eligibleBatchDiscoveryCompanyCount = companies.filter(
    (company) => company.careersUrl !== null && company.careersUrl.trim().length > 0,
  ).length;

  const filteredBatchIngestionSources = useMemo(
    () => filterBatchIngestionSourcesByHealth(batchIngestionSources, batchIngestionHealthFilter),
    [batchIngestionSources, batchIngestionHealthFilter],
  );

  const batchIngestionHealthFilterOptions = useMemo(
    () => buildBatchIngestionHealthFilterOptions(batchIngestionSources),
    [batchIngestionSources],
  );

  const selectedBatchIngestionSourceCount = selectedBatchIngestionSourceIds.length;

  const activeBatchDiscoveryRun =
    batchDiscoveryRun !== null && isActiveSourceDiscoveryBatchRunStatus(batchDiscoveryRun.status)
      ? batchDiscoveryRun
      : null;

  const latestCompletedBatchDiscoveryRun = resolveLatestCompletedBatchDiscoveryRun(
    batchDiscoveryRun,
    dismissedBatchRunId,
  );

  const clearCompanyScopedMessages = () => {
    setUpdateErrorMessage(null);
    setEnqueueMessage(null);
    setEnqueueErrorMessage(null);
    setRegisterErrorMessage(null);
    setRegisterSuccessMessage(null);
    setUpdateCompanyErrorMessage(null);
    setUpdateCompanySuccessMessage(null);
    setRunDiscoveryMessage(null);
    setRunDiscoveryErrorMessage(null);
    setDiscoveryActionErrorMessage(null);
    setConvertDiscoverySuccessMessage(null);
  };

  const handleCompanySelect = (companyId: string) => {
    setSelectedCompanyId(companyId.length > 0 ? companyId : null);
    clearCompanyScopedMessages();
  };

  const handleCreateCompany = async (values: CompanyCreateFormValues) => {
    setIsCreatingCompany(true);
    setCreateCompanyErrorMessage(null);
    setCreateCompanySuccessMessage(null);

    try {
      const result = await createCompany(values);
      setCreateCompanySuccessMessage(`Company created (${result.company.name}).`);
      setCompanyFormResetKey((current) => current + 1);

      await loadCompanies();
      setSelectedCompanyId(result.company.id);
      clearCompanyScopedMessages();
    } catch (error) {
      if (error instanceof CompaniesRequestError) {
        setCreateCompanyErrorMessage(error.message);
      } else {
        setCreateCompanyErrorMessage("Something went wrong while creating the company.");
      }
    } finally {
      setIsCreatingCompany(false);
    }
  };

  const handleUpdateCompany = async (values: CompanyEditFormValues) => {
    if (selectedCompanyId === null) {
      return;
    }

    setIsUpdatingCompany(true);
    setUpdateCompanyErrorMessage(null);
    setUpdateCompanySuccessMessage(null);

    try {
      const result = await updateCompany(selectedCompanyId, {
        name: values.name,
        websiteUrl: values.websiteUrl,
        careersUrl: values.careersUrl,
      });
      setUpdateCompanySuccessMessage(`Company updated (${result.company.name}).`);
      await loadCompanies();
    } catch (error) {
      if (error instanceof CompaniesRequestError) {
        setUpdateCompanyErrorMessage(error.message);
      } else {
        setUpdateCompanyErrorMessage("Something went wrong while updating the company.");
      }
    } finally {
      setIsUpdatingCompany(false);
    }
  };

  const handleBulkImport = async (rows: BulkImportCompanyRow[]) => {
    setIsBulkImporting(true);
    setBulkImportRequestErrorMessage(null);
    setBulkImportResult(null);

    try {
      const result = await bulkImportCompanies({ rows });
      setBulkImportResult(result);

      if (result.summary.created + result.summary.reused > 0) {
        await loadCompanies();
      }
    } catch (error) {
      if (error instanceof CompaniesRequestError) {
        setBulkImportRequestErrorMessage(error.message);
      } else {
        setBulkImportRequestErrorMessage("Something went wrong while bulk importing companies.");
      }
    } finally {
      setIsBulkImporting(false);
    }
  };

  const handleDismissBulkImportResult = () => {
    setBulkImportResult(null);
  };

  const handleSourceSelect = (sourceId: string) => {
    setSelectedSourceId(sourceId);
    setUpdateErrorMessage(null);
    setEnqueueMessage(null);
    setEnqueueErrorMessage(null);
  };

  const handleInvestigateSource = (companyId: string, sourceId: string) => {
    setSelectedCompanyId(companyId);
    clearCompanyScopedMessages();
    void (async () => {
      await loadSources(companyId, { clearSelection: false });
      setSelectedSourceId(sourceId);
      document.getElementById(ADMIN_COMPANY_WORKFLOW_ID)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    })();
  };

  const handleRefreshSourceHealthOverview = () => {
    void loadSourceHealthOverview({ refreshing: true });
  };

  const handleRegisterSource = async (
    input: string,
    provider: "greenhouse" | "lever" | "ashby",
  ) => {
    if (selectedCompanyId === null) {
      return;
    }

    setIsRegistering(true);
    setRegisterErrorMessage(null);
    setRegisterSuccessMessage(null);

    try {
      const result = await registerCompanySource(selectedCompanyId, { input, provider });
      setRegisterSuccessMessage(formatRegisterSuccessMessage(result));
      setRegistrationInputResetKey((current) => current + 1);

      await loadSources(selectedCompanyId, { clearSelection: false });
      setSelectedSourceId(result.id);
    } catch (error) {
      if (error instanceof CompanySourcesRequestError) {
        setRegisterErrorMessage(error.message);
      } else {
        setRegisterErrorMessage("Something went wrong while registering the source.");
      }
    } finally {
      setIsRegistering(false);
    }
  };

  const applySourceUpdate = async (body: { enabled?: boolean; displayName?: string | null }) => {
    if (selectedCompanyId === null || selectedSourceId === null) {
      return;
    }

    setIsUpdatingSource(true);
    setUpdateErrorMessage(null);
    setEnqueueMessage(null);
    setEnqueueErrorMessage(null);

    try {
      const updated = await updateCompanySource(selectedCompanyId, selectedSourceId, body);
      setSources((current) =>
        current.map((source) => (source.id === updated.id ? updated : source)),
      );
    } catch (error) {
      if (error instanceof CompanySourcesRequestError) {
        setUpdateErrorMessage(error.message);
      } else {
        setUpdateErrorMessage("Something went wrong while updating the source.");
      }
    } finally {
      setIsUpdatingSource(false);
    }
  };

  const handleToggleEnabled = (enabled: boolean) => {
    void applySourceUpdate({ enabled });
  };

  const handleSaveDisplayName = (displayName: string) => {
    void applySourceUpdate({ displayName });
  };

  const handleClearDisplayName = () => {
    void applySourceUpdate({ displayName: null });
  };

  const handleEnqueue = async () => {
    if (selectedSourceId === null) {
      return;
    }

    setIsEnqueueing(true);
    setEnqueueMessage(null);
    setEnqueueErrorMessage(null);

    const baselineTopRunId = runs[0]?.id ?? null;

    try {
      const result = await enqueueIngestion(selectedSourceId);
      setEnqueueMessage(`Ingestion queued (job ${result.jobId}).`);
      await loadRuns(selectedSourceId, { refreshing: true });
      setRunsPollingTarget({ sourceId: selectedSourceId, baselineTopRunId });
    } catch (error) {
      if (error instanceof IngestionRequestError) {
        setEnqueueErrorMessage(error.message);
      } else {
        setEnqueueErrorMessage("Something went wrong while enqueueing ingestion.");
      }
    } finally {
      setIsEnqueueing(false);
    }
  };

  const handleRefreshRuns = () => {
    if (selectedSourceId === null) {
      return;
    }

    void loadRuns(selectedSourceId, { refreshing: true });
  };

  const handleViewRunDetails = (runId: string) => {
    setSelectedRunId(runId);
  };

  const handleCloseRunDetails = () => {
    setSelectedRunId(null);
  };

  const handleStartBatchDiscovery = async () => {
    setIsStartingBatchDiscovery(true);
    setBatchDiscoveryErrorMessage(null);
    setDismissedBatchRunId(null);
    clearBulkConvertFeedback();
    actionableDiscoveriesBeforeBatchRef.current = actionableDiscoveries;
    setActionableDiscoveriesRefreshTimedOut(false);
    setNewlySurfacedDiscoveryIds([]);

    try {
      const response =
        batchDiscoveryRunMode === "selected"
          ? await createSourceDiscoveryBatchRun({
              scope: "selected_companies",
              companyIds: batchSelectedCompanyIds,
            })
          : await createSourceDiscoveryBatchRun();
      setBatchDiscoveryRun(response.run);
    } catch (error) {
      if (error instanceof SourceDiscoveryBatchRequestError) {
        setBatchDiscoveryErrorMessage(error.message);
        if (error.activeRun !== null) {
          setBatchDiscoveryRun(error.activeRun);
        }
      } else {
        setBatchDiscoveryErrorMessage("Something went wrong while starting batch discovery.");
      }
    } finally {
      setIsStartingBatchDiscovery(false);
    }
  };

  const handleBatchDiscoveryRunModeChange = (mode: SourceDiscoveryBatchRunMode) => {
    clearTransientBatchDiscoveryCompletion();
    setBatchDiscoveryRunMode(mode);
    setBatchDiscoveryErrorMessage(null);
  };

  const handleBatchDiscoveryToggleCompany = (companyId: string) => {
    clearTransientBatchDiscoveryCompletion();
    setBatchSelectedCompanyIds((current) =>
      current.includes(companyId)
        ? current.filter((id) => id !== companyId)
        : [...current, companyId],
    );
    setBatchDiscoveryErrorMessage(null);
  };

  const handleBatchDiscoverySelectAllEligible = () => {
    clearTransientBatchDiscoveryCompletion();
    setBatchSelectedCompanyIds(
      companies
        .filter(
          (company) => company.careersUrl !== null && company.careersUrl.trim().length > 0,
        )
        .map((company) => company.id),
    );
    setBatchDiscoveryErrorMessage(null);
  };

  const handleBatchDiscoveryClearSelection = () => {
    clearTransientBatchDiscoveryCompletion();
    setBatchSelectedCompanyIds([]);
    setBatchDiscoveryErrorMessage(null);
  };

  const handleDismissBatchDiscovery = () => {
    if (batchDiscoveryRun !== null) {
      setDismissedBatchRunId(batchDiscoveryRun.id);
    }
    setBatchDiscoveryRun(null);
  };

  const handleRunDiscovery = async () => {
    if (selectedCompanyId === null) {
      return;
    }

    const careersUrl = selectedCompany?.careersUrl;
    if (careersUrl === null || careersUrl === undefined || careersUrl.trim().length === 0) {
      return;
    }

    setIsRunningDiscovery(true);
    setRunDiscoveryMessage(null);
    setRunDiscoveryErrorMessage(null);
    setDiscoveryActionErrorMessage(null);
    setConvertDiscoverySuccessMessage(null);

    try {
      const result = await runSourceDiscovery(selectedCompanyId);
      setRunDiscoveryMessage(formatRunDiscoverySuccessMessage(result));
      await loadDiscoveries(selectedCompanyId, { refreshing: true });
    } catch (error) {
      if (error instanceof SourceDiscoveriesRequestError) {
        setRunDiscoveryErrorMessage(error.message);
      } else {
        setRunDiscoveryErrorMessage("Something went wrong while running source discovery.");
      }
    } finally {
      setIsRunningDiscovery(false);
    }
  };

  const handleRefreshDiscoveries = () => {
    if (selectedCompanyId === null) {
      return;
    }

    void loadDiscoveries(selectedCompanyId, { refreshing: true });
  };

  const handleRejectDiscovery = async (discoveryId: string) => {
    if (selectedCompanyId === null) {
      return;
    }

    setActingDiscoveryId(discoveryId);
    setDiscoveryActionErrorMessage(null);
    setConvertDiscoverySuccessMessage(null);

    try {
      await rejectSourceDiscovery(selectedCompanyId, discoveryId);
      await loadDiscoveries(selectedCompanyId, { refreshing: true });
      void loadActionableDiscoveries({ refreshing: true });
    } catch (error) {
      if (error instanceof SourceDiscoveriesRequestError) {
        setDiscoveryActionErrorMessage(error.message);
      } else {
        setDiscoveryActionErrorMessage("Something went wrong while rejecting the discovery.");
      }
      await loadDiscoveries(selectedCompanyId, { refreshing: true });
    } finally {
      setActingDiscoveryId(null);
    }
  };

  const handleConvertDiscovery = async (discoveryId: string) => {
    if (selectedCompanyId === null) {
      return;
    }

    setActingDiscoveryId(discoveryId);
    setDiscoveryActionErrorMessage(null);
    setConvertDiscoverySuccessMessage(null);

    try {
      const result = await convertSourceDiscovery(selectedCompanyId, discoveryId);
      setConvertDiscoverySuccessMessage(formatRegisterSuccessMessage(result.companySource));
      await loadDiscoveries(selectedCompanyId, { refreshing: true });
      await loadSources(selectedCompanyId, { clearSelection: false });
      setSelectedSourceId(result.companySource.id);
      void loadActionableDiscoveries({ refreshing: true });
    } catch (error) {
      if (error instanceof SourceDiscoveriesRequestError) {
        setDiscoveryActionErrorMessage(error.message);
      } else {
        setDiscoveryActionErrorMessage("Something went wrong while converting the discovery.");
      }
      await loadDiscoveries(selectedCompanyId, { refreshing: true });
      void loadActionableDiscoveries({ refreshing: true });
    } finally {
      setActingDiscoveryId(null);
    }
  };

  const handleRefreshActionableDiscoveries = () => {
    clearBulkConvertFeedback();
    setNewlySurfacedDiscoveryIds([]);
    setActionableDiscoveriesRefreshTimedOut(false);
    void loadActionableDiscoveries({ refreshing: true });
  };

  const handleToggleBulkDiscovery = (discoveryId: string) => {
    setSelectedBulkDiscoveryIds((current) =>
      current.includes(discoveryId)
        ? current.filter((id) => id !== discoveryId)
        : [...current, discoveryId],
    );
    setBulkConvertRequestErrorMessage(null);
  };

  const handleSelectAllActionableDiscoveries = () => {
    setSelectedBulkDiscoveryIds(actionableDiscoveries.map((discovery) => discovery.id));
    setBulkConvertRequestErrorMessage(null);
  };

  const handleClearBulkDiscoverySelection = () => {
    setSelectedBulkDiscoveryIds([]);
    setBulkConvertRequestErrorMessage(null);
  };

  const handleBulkConvertDiscoveries = async () => {
    if (selectedBulkDiscoveryIds.length === 0) {
      return;
    }

    setIsBulkConverting(true);
    setBulkConvertRequestErrorMessage(null);
    setBulkConvertSummary(null);
    setBulkConvertRowResults({});
    setRecentlyConvertedSourceIds([]);
    setNewlySurfacedDiscoveryIds([]);

    try {
      const result = await bulkConvertSourceDiscoveries(selectedBulkDiscoveryIds);
      const nextRowResults: Record<string, BulkConvertDiscoveryRowResult> = {};
      const affectedCompanyIds = new Set<string>();

      for (const rowResult of result.results) {
        nextRowResults[rowResult.discoveryId] = rowResult;
        if (rowResult.status === "succeeded") {
          affectedCompanyIds.add(rowResult.companySource.companyId);
        } else if (rowResult.discovery?.companyId !== null && rowResult.discovery?.companyId !== undefined) {
          affectedCompanyIds.add(rowResult.discovery.companyId);
        }
      }

      setBulkConvertRowResults(nextRowResults);
      setBulkConvertSummary(result.summary);
      setRecentBulkConvertFeedback(buildRecentBulkConvertFeedback(result.results));
      setRecentlyConvertedSourceIds(extractRecentlyConvertedSourceIds(result.results));
      setSelectedBulkDiscoveryIds((current) =>
        current.filter((id) => {
          const rowResult = nextRowResults[id];
          return rowResult?.status !== "succeeded";
        }),
      );

      await loadActionableDiscoveries({ refreshing: true });
      await loadBatchIngestionSources({ refreshing: true });

      if (
        selectedCompanyId !== null &&
        affectedCompanyIds.has(selectedCompanyId)
      ) {
        await loadDiscoveries(selectedCompanyId, { refreshing: true });
        await loadSources(selectedCompanyId, { clearSelection: false });
      }
    } catch (error) {
      if (error instanceof SourceDiscoveriesRequestError) {
        setBulkConvertRequestErrorMessage(error.message);
      } else {
        setBulkConvertRequestErrorMessage(
          "Something went wrong while bulk converting discoveries.",
        );
      }
    } finally {
      setIsBulkConverting(false);
    }
  };

  const handleRefreshBatchIngestionSources = () => {
    clearBatchIngestionFeedback();
    setRecentlyConvertedSourceIds([]);
    setBatchIngestionPollTargets(null);
    setBatchIngestionPollTimedOut(false);
    void loadBatchIngestionSources({ refreshing: true });
  };

  const handleToggleBatchIngestionSource = (companySourceId: string) => {
    setSelectedBatchIngestionSourceIds((current) =>
      current.includes(companySourceId)
        ? current.filter((id) => id !== companySourceId)
        : [...current, companySourceId],
    );
    setBatchIngestionRequestErrorMessage(null);
  };

  const handleBatchIngestionHealthFilterChange = (healthFilter: BatchIngestionHealthFilter) => {
    setBatchIngestionHealthFilter(healthFilter);
    const nextVisibleSources = filterBatchIngestionSourcesByHealth(
      batchIngestionSources,
      healthFilter,
    );
    setSelectedBatchIngestionSourceIds((currentSelected) =>
      reconcileBatchIngestionSelection(currentSelected, nextVisibleSources),
    );
    setBatchIngestionRequestErrorMessage(null);
  };

  const handleSelectAllEnabledBatchIngestionSources = () => {
    setSelectedBatchIngestionSourceIds(
      listSelectableEnabledBatchIngestionSourceIds(filteredBatchIngestionSources),
    );
    setBatchIngestionRequestErrorMessage(null);
  };

  const handleClearBatchIngestionSelection = () => {
    setSelectedBatchIngestionSourceIds([]);
    setBatchIngestionRequestErrorMessage(null);
  };

  const handleBatchEnqueueIngestion = async () => {
    if (selectedBatchIngestionSourceIds.length === 0) {
      return;
    }

    setIsBatchEnqueueing(true);
    setBatchIngestionRequestErrorMessage(null);
    setBatchIngestionSummary(null);
    setBatchIngestionRowResults({});
    setBatchIngestionPollTimedOut(false);

    const preEnqueueSources = batchIngestionSources;
    const baselineTopRunId = runs[0]?.id ?? null;
    const selectedSourceWasIncluded =
      selectedSourceId !== null && selectedBatchIngestionSourceIds.includes(selectedSourceId);

    try {
      const result = await batchEnqueueIngestion(selectedBatchIngestionSourceIds);
      const nextRowResults: Record<string, BatchIngestionRowResult> = {};
      const affectedCompanyIds = new Set<string>();

      for (const rowResult of result.results) {
        nextRowResults[rowResult.companySourceId] = rowResult;
        if (rowResult.status === "queued") {
          affectedCompanyIds.add(rowResult.companyId);
        } else if (rowResult.companyId !== undefined) {
          affectedCompanyIds.add(rowResult.companyId);
        }
      }

      setBatchIngestionRowResults(nextRowResults);
      setBatchIngestionSummary(result.summary);
      setRecentBatchIngestionFeedback(buildRecentBatchIngestionFeedback(result.results));
      setSelectedBatchIngestionSourceIds((current) =>
        current.filter((id) => {
          const rowResult = nextRowResults[id];
          return rowResult?.status !== "queued";
        }),
      );

      const queuedSourceIds = result.results
        .filter((rowResult) => rowResult.status === "queued")
        .map((rowResult) => rowResult.companySourceId);

      if (queuedSourceIds.length > 0) {
        setBatchIngestionPollTargets(
          buildBatchIngestionPollTargets(preEnqueueSources, queuedSourceIds),
        );
        setIsRefreshingBatchIngestionSources(true);
        try {
          const refreshedSources = await fetchIngestionSources();
          setBatchIngestionSources((current) =>
            mergePolledIngestionSources(current, refreshedSources.sources, queuedSourceIds),
          );
        } catch (error) {
          if (error instanceof IngestionRequestError) {
            setBatchIngestionSourcesErrorMessage(error.message);
          } else {
            setBatchIngestionSourcesErrorMessage(
              "Something went wrong while refreshing queued sources.",
            );
          }
        } finally {
          setIsRefreshingBatchIngestionSources(false);
        }
      } else {
        setBatchIngestionPollTargets(null);
        await loadBatchIngestionSources({ refreshing: true });
      }

      if (selectedCompanyId !== null && affectedCompanyIds.has(selectedCompanyId)) {
        await loadSources(selectedCompanyId, { clearSelection: false });
      }

      if (selectedSourceWasIncluded && selectedSourceId !== null) {
        await loadRuns(selectedSourceId, { refreshing: true });
        setRunsPollingTarget({ sourceId: selectedSourceId, baselineTopRunId });
      }
    } catch (error) {
      if (error instanceof IngestionRequestError) {
        setBatchIngestionRequestErrorMessage(error.message);
      } else {
        setBatchIngestionRequestErrorMessage(
          "Something went wrong while batch enqueueing ingestion.",
        );
      }
    } finally {
      setIsBatchEnqueueing(false);
    }
  };

  return (
    <main className="app app--admin">
      <header className="app__header">
        <h1>Ingestion admin</h1>
        <p className="app__subtitle">
          Inspect registered ATS sources and recent ingestion runs for target companies.
        </p>
      </header>

      <SourceHealthOverviewPanel
        overview={sourceHealthOverview}
        filters={sourceHealthOverviewFilters}
        isLoading={isLoadingSourceHealthOverview}
        isRefreshing={isRefreshingSourceHealthOverview}
        errorMessage={sourceHealthOverviewErrorMessage}
        onRefresh={handleRefreshSourceHealthOverview}
        onFiltersChange={setSourceHealthOverviewFilters}
        onInvestigateSource={handleInvestigateSource}
      />

      <div className="admin-layout" id={ADMIN_COMPANY_WORKFLOW_ID}>
        <div className="admin-layout__stack">
          <CompanyCreateForm
            isCreating={isCreatingCompany}
            errorMessage={createCompanyErrorMessage}
            successMessage={createCompanySuccessMessage}
            formResetKey={companyFormResetKey}
            onCreate={(values) => void handleCreateCompany(values)}
          />

          <CompanyBulkImportPanel
            isImporting={isBulkImporting}
            requestErrorMessage={bulkImportRequestErrorMessage}
            result={bulkImportResult}
            onImport={(rows) => void handleBulkImport(rows)}
            onDismissResult={handleDismissBulkImportResult}
          />

          <CompanyPicker
            companies={companies}
            selectedCompanyId={selectedCompanyId}
            selectedCareersUrl={selectedCompany?.careersUrl ?? null}
            isLoading={isLoadingCompanies}
            errorMessage={companiesErrorMessage}
            onSelect={handleCompanySelect}
          />

          <CompanyEditPanel
            company={selectedCompany}
            isUpdating={isUpdatingCompany}
            errorMessage={updateCompanyErrorMessage}
            successMessage={updateCompanySuccessMessage}
            onSave={(values) => void handleUpdateCompany(values)}
          />
        </div>

        <div className="admin-layout__stack">
          <CompanySourceRegisterForm
            selectedCompanyId={selectedCompanyId}
            isLoadingSources={isLoadingSources}
            isRegistering={isRegistering}
            errorMessage={registerErrorMessage}
            successMessage={registerSuccessMessage}
            inputResetKey={registrationInputResetKey}
            onRegister={(input, provider) => void handleRegisterSource(input, provider)}
          />

          <CompanySourceList
            sources={sources}
            selectedSourceId={selectedSourceId}
            selectedCompanyId={selectedCompanyId}
            isLoading={isLoadingSources}
            errorMessage={sourcesErrorMessage}
            onSelect={handleSourceSelect}
          />
        </div>

        <CompanySourcePanel
          source={selectedSource}
          selectedCompanyId={selectedCompanyId}
          isUpdating={isUpdatingSource}
          updateErrorMessage={updateErrorMessage}
          isEnqueueing={isEnqueueing}
          enqueueMessage={enqueueMessage}
          enqueueErrorMessage={enqueueErrorMessage}
          onToggleEnabled={handleToggleEnabled}
          onSaveDisplayName={handleSaveDisplayName}
          onClearDisplayName={handleClearDisplayName}
          onEnqueue={() => void handleEnqueue()}
        />
      </div>

      <SourceDiscoveryBatchPanel
        companies={companies}
        eligibleCompanyCount={eligibleBatchDiscoveryCompanyCount}
        runMode={batchDiscoveryRunMode}
        selectedCompanyIds={batchSelectedCompanyIds}
        isStarting={isStartingBatchDiscovery}
        isPolling={isPollingBatchDiscovery}
        requestErrorMessage={batchDiscoveryErrorMessage}
        activeRun={activeBatchDiscoveryRun}
        latestCompletedRun={latestCompletedBatchDiscoveryRun}
        onRunModeChange={handleBatchDiscoveryRunModeChange}
        onToggleCompany={handleBatchDiscoveryToggleCompany}
        onSelectAllEligible={handleBatchDiscoverySelectAllEligible}
        onClearSelection={handleBatchDiscoveryClearSelection}
        onStart={() => void handleStartBatchDiscovery()}
        onDismissLatest={handleDismissBatchDiscovery}
      />

      <SourceDiscoveryBulkConvertPanel
        discoveries={actionableDiscoveries}
        selectedDiscoveryIds={selectedBulkDiscoveryIds}
        rowResults={bulkConvertRowResults}
        convertSummary={bulkConvertSummary}
        recentBulkConvertFeedback={recentBulkConvertFeedback}
        newlySurfacedDiscoveryIds={newlySurfacedDiscoveryIds}
        isLoading={isLoadingActionableDiscoveries}
        isRefreshing={isRefreshingActionableDiscoveries}
        refreshTimedOut={actionableDiscoveriesRefreshTimedOut}
        isConverting={isBulkConverting}
        errorMessage={actionableDiscoveriesErrorMessage}
        convertRequestErrorMessage={bulkConvertRequestErrorMessage}
        onRefresh={handleRefreshActionableDiscoveries}
        onToggleDiscovery={handleToggleBulkDiscovery}
        onSelectAll={handleSelectAllActionableDiscoveries}
        onClearSelection={handleClearBulkDiscoverySelection}
        onConvertSelected={() => void handleBulkConvertDiscoveries()}
      />

      <SourceIngestionBatchPanel
        sources={filteredBatchIngestionSources}
        totalSourceCount={batchIngestionSources.length}
        healthFilter={batchIngestionHealthFilter}
        healthFilterOptions={batchIngestionHealthFilterOptions}
        selectedSourceIds={selectedBatchIngestionSourceIds}
        selectedSourceCount={selectedBatchIngestionSourceCount}
        rowResults={batchIngestionRowResults}
        batchSummary={batchIngestionSummary}
        recentBatchIngestionFeedback={recentBatchIngestionFeedback}
        recentlyConvertedSourceIds={recentlyConvertedSourceIds}
        isLoading={isLoadingBatchIngestionSources}
        isRefreshing={isRefreshingBatchIngestionSources}
        isEnqueueing={isBatchEnqueueing}
        isPollingQueuedSources={isPollingBatchIngestion}
        pollingQueuedSourceCount={batchIngestionPollTargets?.length ?? 0}
        pollTimedOut={batchIngestionPollTimedOut}
        errorMessage={batchIngestionSourcesErrorMessage}
        enqueueRequestErrorMessage={batchIngestionRequestErrorMessage}
        onRefresh={handleRefreshBatchIngestionSources}
        onHealthFilterChange={handleBatchIngestionHealthFilterChange}
        onToggleSource={handleToggleBatchIngestionSource}
        onSelectAllEnabled={handleSelectAllEnabledBatchIngestionSources}
        onClearSelection={handleClearBatchIngestionSelection}
        onEnqueueSelected={() => void handleBatchEnqueueIngestion()}
      />

      <SourceDiscoveryReviewPanel
        selectedCompanyId={selectedCompanyId}
        selectedCompanyName={selectedCompany?.name ?? null}
        careersUrl={selectedCompany?.careersUrl ?? null}
        discoveries={discoveries}
        isLoading={isLoadingDiscoveries}
        isRefreshing={isRefreshingDiscoveries}
        errorMessage={discoveriesErrorMessage}
        isRunning={isRunningDiscovery}
        runMessage={runDiscoveryMessage}
        runErrorMessage={runDiscoveryErrorMessage}
        actingDiscoveryId={actingDiscoveryId}
        actionErrorMessage={discoveryActionErrorMessage}
        convertSuccessMessage={convertDiscoverySuccessMessage}
        onRun={() => void handleRunDiscovery()}
        onRefresh={handleRefreshDiscoveries}
        onReject={(discoveryId) => void handleRejectDiscovery(discoveryId)}
        onConvert={(discoveryId) => void handleConvertDiscovery(discoveryId)}
      />

      <IngestionRunsTable
        runs={runs}
        selectedSourceId={selectedSourceId}
        isLoading={isLoadingRuns}
        isRefreshing={isRefreshingRuns}
        errorMessage={runsErrorMessage}
        onRefresh={handleRefreshRuns}
        onViewDetails={handleViewRunDetails}
      />

      <IngestionRunDetailDrawer runId={selectedRunId} onClose={handleCloseRunDetails} />
    </main>
  );
}
