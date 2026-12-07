import { useEffect, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import * as searchAnalyticsApi from '../../services/searchAnalyticsApi';
import { useDebounce } from '../../hooks/useDebounce';
import RecentSearchesTable from './RecentSearchesTable';
import { STATUS, formatNumber, formatRelative } from './searchUi';

const PAGE_SIZE = 20;
const selectClass = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100';

/** Every term of the period, filterable and exportable; or the raw log of searches. */
const ExplorerTab = ({ days, onOpenTerm, showToast }) => {
  const [view, setView] = useState('terms');
  const [q, setQ] = useState('');
  const [results, setResults] = useState('all');
  const [status, setStatus] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [page, setPage] = useState(0);
  const debouncedQ = useDebounce(q, 300);
  const filters = { days, q: debouncedQ, results, status, loggedIn };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['search-logs', 'terms', filters, page],
    queryFn: ({ signal }) => searchAnalyticsApi.getTerms({ ...filters, page, size: PAGE_SIZE }, signal),
    placeholderData: keepPreviousData,
    enabled: view === 'terms',
  });

  // The API serializes pages as { content, page: { number, size, totalElements, totalPages } } (VIA_DTO)
  const pageInfo = data?.page ?? { number: 0, totalPages: 0, totalElements: 0 };

  // A new period can have fewer pages: start again from the first one
  useEffect(() => {
    setPage(0);
  }, [days]);

  const resetPage = (setter) => (value) => {
    setter(value);
    setPage(0);
  };

  const handleExport = async () => {
    try {
      await searchAnalyticsApi.downloadCsv(filters);
    } catch {
      showToast({ type: 'error', title: 'Export impossible', message: 'Le fichier CSV n’a pas pu être généré. Réessayez.' });
    }
  };

  return (
    <section className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-6">
      <div role="tablist" aria-label="Vue" className="inline-flex rounded-lg bg-gray-100 p-1">
        {[
          ['terms', 'Par terme'],
          ['log', 'Journal brut'],
        ].map(([key, label]) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${view === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {view === 'log' ? (
        <div className="mt-4">
          <RecentSearchesTable onOpenTerm={onOpenTerm} />
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="relative flex-1 min-w-[12rem]">
              <span className="sr-only">Chercher un terme</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={q}
                onChange={(e) => resetPage(setQ)(e.target.value)}
                placeholder="Chercher un terme…"
                className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </label>
            <label className="text-sm">
              <span className="sr-only">Résultats</span>
              <select value={results} onChange={(e) => resetPage(setResults)(e.target.value)} className={selectClass}>
                <option value="all">Tous les résultats</option>
                <option value="zero">Sans résultat</option>
                <option value="some">Avec résultats</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="sr-only">Statut</span>
              <select value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} className={selectClass}>
                <option value="">Tous les statuts</option>
                {Object.entries(STATUS).map(([key, s]) => (
                  <option key={key} value={key}>{s.label}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700 py-2">
              <input type="checkbox" checked={loggedIn} onChange={(e) => resetPage(setLoggedIn)(e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-blue-600" />
              Clients connectés seulement
            </label>
            <button type="button" onClick={handleExport} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-blue-500">
              <Download className="h-4 w-4" />
              Exporter cette vue
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            {isLoading ? (
              <div className="h-64 rounded-lg bg-gray-100 animate-pulse" />
            ) : isError ? (
              <p className="py-10 text-center text-sm text-rose-700">
                Impossible de charger les termes.{' '}
                <button type="button" onClick={() => refetch()} className="font-semibold underline">Réessayer</button>
              </p>
            ) : !data || data.content.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-400">Aucun terme ne correspond à ces filtres.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                    <th scope="col" className="pb-3 font-medium">Terme</th>
                    <th scope="col" className="pb-3 font-medium text-right">Recherches</th>
                    <th scope="col" className="pb-3 font-medium text-right hidden sm:table-cell">Personnes</th>
                    <th scope="col" className="pb-3 font-medium text-right hidden md:table-cell">Résultats moyens</th>
                    <th scope="col" className="pb-3 font-medium pl-4">Statut</th>
                    <th scope="col" className="pb-3 font-medium text-right hidden lg:table-cell">Dernière recherche</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {data.content.map((row) => (
                    <tr key={row.term} className="hover:bg-gray-50/60">
                      <td className="py-2.5 pr-4 max-w-[240px]">
                        <button type="button" onClick={() => onOpenTerm(row.term)} className="truncate max-w-full text-left font-medium text-gray-800 hover:text-blue-700" title={row.term}>
                          {row.term}
                        </button>
                      </td>
                      <td className="py-2.5 text-right tabular-nums">{formatNumber(row.count)}</td>
                      <td className="py-2.5 text-right tabular-nums hidden sm:table-cell">{formatNumber(row.distinctSearchers)}</td>
                      <td className={`py-2.5 text-right tabular-nums hidden md:table-cell ${row.avgResults === 0 ? 'text-rose-600 font-medium' : ''}`}>
                        {row.avgResults.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}
                      </td>
                      <td className="py-2.5 pl-4">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS[row.status].className}`}>{STATUS[row.status].label}</span>
                      </td>
                      <td className="py-2.5 text-right text-gray-500 whitespace-nowrap hidden lg:table-cell">{formatRelative(row.lastSearchedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {pageInfo.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
              <p className="text-xs text-gray-500">
                Page {pageInfo.number + 1} sur {pageInfo.totalPages}, {formatNumber(pageInfo.totalElements)} termes
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={pageInfo.number === 0} aria-label="Page précédente" className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:bg-gray-50 disabled:opacity-40">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setPage((p) => p + 1)} disabled={pageInfo.number + 1 >= pageInfo.totalPages} aria-label="Page suivante" className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:bg-gray-50 disabled:opacity-40">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default ExplorerTab;
