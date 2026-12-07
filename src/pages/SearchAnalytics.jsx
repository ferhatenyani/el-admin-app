import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import * as searchAnalyticsApi from '../services/searchAnalyticsApi';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/common/Toast';
import SearchHeader from '../components/search/SearchHeader';
import TodayActions from '../components/search/TodayActions';
import KpiCards from '../components/search/KpiCards';
import InboxTab from '../components/search/InboxTab';
import TrendsTab from '../components/search/TrendsTab';
import DemandStockTab from '../components/search/DemandStockTab';
import ExplorerTab from '../components/search/ExplorerTab';
import TermDrawer from '../components/search/TermDrawer';
import { useTermActions } from '../components/search/useTermActions';
import { PERIOD_OPTIONS } from '../components/search/searchUi';

const TABS = [
  { key: 'inbox', label: 'À traiter' },
  { key: 'trends', label: 'Tendances' },
  { key: 'stock', label: 'Demande vs stock' },
  { key: 'all', label: 'Toutes les recherches' },
];

const VALID_DAYS = PERIOD_OPTIONS.map((p) => p.days);

/**
 * Recherches: what customers search for, and what to do so they find it.
 * Period, tab and the open term live in the URL (?days=&tab=&term=) so a view can be reloaded or shared.
 */
const SearchAnalytics = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const daysParam = Number(searchParams.get('days'));
  const days = VALID_DAYS.includes(daysParam) && searchParams.get('days') !== null ? daysParam : 30;
  const tab = TABS.some((t) => t.key === searchParams.get('tab')) ? searchParams.get('tab') : 'inbox';
  const openTerm = searchParams.get('term');

  const { toasts, showToast, removeToast } = useToast();
  const actions = useTermActions(showToast);

  const updateParams = useCallback(
    (changes) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(changes).forEach(([k, v]) => (v === null || v === undefined ? next.delete(k) : next.set(k, String(v))));
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const setTab = useCallback((key) => updateParams({ tab: key }), [updateParams]);
  const setTerm = useCallback((term) => updateParams({ term }), [updateParams]);
  const closeTerm = useCallback(() => updateParams({ term: null }), [updateParams]);

  const { data: overview, isLoading, isError, refetch } = useQuery({
    queryKey: ['search-logs', 'overview', days],
    queryFn: ({ signal }) => searchAnalyticsApi.getOverview(days, signal),
  });

  const counts = {
    inbox: overview ? overview.todo.typos + overview.todo.missing : null,
    stock: overview ? overview.todo.outOfStock : null,
  };

  const exportAll = async () => {
    try {
      await searchAnalyticsApi.downloadCsv({ days });
    } catch {
      showToast({ type: 'error', title: 'Export impossible', message: 'Le fichier CSV n’a pas pu être généré. Réessayez.' });
    }
  };

  return (
    <div className="p-2 sm:p-4 md:p-6 space-y-4 sm:space-y-6">
      <ToastContainer toasts={toasts} onClose={removeToast} />

      <SearchHeader days={days} onDaysChange={(d) => updateParams({ days: d })} onExport={exportAll} />

      {isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          Les chiffres de recherche n’ont pas pu être chargés. Vérifiez votre connexion, puis{' '}
          <button type="button" onClick={() => refetch()} className="font-semibold underline">
            réessayez
          </button>
          .
        </div>
      ) : (
        <>
          <TodayActions overview={overview} loading={isLoading} actions={actions} onOpenTab={setTab} onOpenTerm={setTerm} />
          <KpiCards overview={overview} days={days} loading={isLoading} />
        </>
      )}

      <div>
        <div role="tablist" aria-label="Analyse des recherches" className="flex gap-1 overflow-x-auto border-b border-gray-200">
          {TABS.map((t) => {
            const count = counts[t.key];
            const selected = tab === t.key;
            return (
              <button
                key={t.key}
                id={`search-tab-${t.key}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`search-panel-${t.key}`}
                onClick={() => setTab(t.key)}
                className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 ${
                  selected ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {t.label}
                {count > 0 && (
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${selected ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>{count}</span>
                )}
              </button>
            );
          })}
        </div>

        <div id={`search-panel-${tab}`} role="tabpanel" aria-labelledby={`search-tab-${tab}`} className="pt-4">
          {tab === 'inbox' && <InboxTab days={days} actions={actions} onOpenTerm={setTerm} />}
          {tab === 'trends' && <TrendsTab days={days} onOpenTerm={setTerm} />}
          {tab === 'stock' && <DemandStockTab days={days} onOpenTerm={setTerm} />}
          {tab === 'all' && <ExplorerTab days={days} onOpenTerm={setTerm} showToast={showToast} />}
        </div>
      </div>

      <TermDrawer term={openTerm} days={days} actions={actions} onClose={closeTerm} />
    </div>
  );
};

export default SearchAnalytics;
