import { useCallback, useEffect, useState } from "react";

import {
  CompanySourcesRequestError,
  fetchCompanySources,
  updateCompanySource,
} from "../api/company-sources.js";
import { CompaniesRequestError, fetchCompanies } from "../api/companies.js";
import {
  enqueueIngestion,
  fetchIngestionRuns,
  IngestionRequestError,
} from "../api/ingestion.js";
import { CompanyPicker } from "../components/admin/CompanyPicker.js";
import { CompanySourceList } from "../components/admin/CompanySourceList.js";
import { CompanySourcePanel } from "../components/admin/CompanySourcePanel.js";
import { IngestionRunsTable } from "../components/admin/IngestionRunsTable.js";
import type { CompanySourceResponse } from "../types/company-source.js";
import type { IngestionRunListItem } from "../types/ingestion.js";
import type { CompanyResponse } from "../types/search.js";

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

  useEffect(() => {
    let isMounted = true;

    async function loadCompanies() {
      setIsLoadingCompanies(true);
      setCompaniesErrorMessage(null);

      try {
        const response = await fetchCompanies();
        if (isMounted) {
          setCompanies(response.companies);
        }
      } catch (error) {
        if (isMounted) {
          if (error instanceof CompaniesRequestError) {
            setCompaniesErrorMessage(error.message);
          } else {
            setCompaniesErrorMessage("Something went wrong while loading companies.");
          }
        }
      } finally {
        if (isMounted) {
          setIsLoadingCompanies(false);
        }
      }
    }

    void loadCompanies();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (selectedCompanyId === null) {
      setSources([]);
      setSourcesErrorMessage(null);
      setIsLoadingSources(false);
      return;
    }

    let isMounted = true;

    async function loadSources() {
      setIsLoadingSources(true);
      setSourcesErrorMessage(null);
      setSelectedSourceId(null);

      try {
        const response = await fetchCompanySources(selectedCompanyId!);
        if (isMounted) {
          setSources(response.sources);
        }
      } catch (error) {
        if (isMounted) {
          setSources([]);
          if (error instanceof CompanySourcesRequestError) {
            setSourcesErrorMessage(error.message);
          } else {
            setSourcesErrorMessage("Something went wrong while loading sources.");
          }
        }
      } finally {
        if (isMounted) {
          setIsLoadingSources(false);
        }
      }
    }

    void loadSources();

    return () => {
      isMounted = false;
    };
  }, [selectedCompanyId]);

  const loadRuns = useCallback(
    async (sourceId: string, options?: { refreshing?: boolean }) => {
      const refreshing = options?.refreshing ?? false;

      if (refreshing) {
        setIsRefreshingRuns(true);
      } else {
        setIsLoadingRuns(true);
      }

      setRunsErrorMessage(null);

      try {
        const response = await fetchIngestionRuns(sourceId);
        setRuns(response.runs);
      } catch (error) {
        setRuns([]);
        if (error instanceof IngestionRequestError) {
          setRunsErrorMessage(error.message);
        } else {
          setRunsErrorMessage("Something went wrong while loading ingestion runs.");
        }
      } finally {
        if (refreshing) {
          setIsRefreshingRuns(false);
        } else {
          setIsLoadingRuns(false);
        }
      }
    },
    [],
  );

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

  const selectedSource =
    sources.find((source) => source.id === selectedSourceId) ?? null;

  const handleCompanySelect = (companyId: string) => {
    setSelectedCompanyId(companyId.length > 0 ? companyId : null);
    setUpdateErrorMessage(null);
    setEnqueueMessage(null);
    setEnqueueErrorMessage(null);
  };

  const handleSourceSelect = (sourceId: string) => {
    setSelectedSourceId(sourceId);
    setUpdateErrorMessage(null);
    setEnqueueMessage(null);
    setEnqueueErrorMessage(null);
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

    try {
      const result = await enqueueIngestion(selectedSourceId);
      setEnqueueMessage(`Ingestion queued (job ${result.jobId}).`);
      await loadRuns(selectedSourceId, { refreshing: true });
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

  return (
    <main className="app app--admin">
      <header className="app__header">
        <h1>Ingestion admin</h1>
        <p className="app__subtitle">
          Inspect registered ATS sources and recent ingestion runs for target companies.
        </p>
      </header>

      <div className="admin-layout">
        <CompanyPicker
          companies={companies}
          selectedCompanyId={selectedCompanyId}
          isLoading={isLoadingCompanies}
          errorMessage={companiesErrorMessage}
          onSelect={handleCompanySelect}
        />

        <CompanySourceList
          sources={sources}
          selectedSourceId={selectedSourceId}
          selectedCompanyId={selectedCompanyId}
          isLoading={isLoadingSources}
          errorMessage={sourcesErrorMessage}
          onSelect={handleSourceSelect}
        />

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

      <IngestionRunsTable
        runs={runs}
        selectedSourceId={selectedSourceId}
        isLoading={isLoadingRuns}
        isRefreshing={isRefreshingRuns}
        errorMessage={runsErrorMessage}
        onRefresh={handleRefreshRuns}
      />
    </main>
  );
}
