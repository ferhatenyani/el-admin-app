import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, User } from 'lucide-react';
import * as searchAnalyticsApi from '../../services/searchAnalyticsApi';
import { formatDateTime, formatNumber } from './searchUi';

// 'anonymousUser' is Spring Security's anonymous principal, not a real login
const realLogin = (log) => (log.userLogin && log.userLogin !== 'anonymousUser' ? log.userLogin : null);

/** Raw log: every search as it was typed, newest first. */
const RecentSearchesTable = ({ onOpenTerm }) => {
  const [page, setPage] = useState(0);
  const { data, isLoading } = useQuery({
    queryKey: ['search-logs', 'recent', page],
    queryFn: ({ signal }) => searchAnalyticsApi.getRecentSearches(page, 20, signal),
    placeholderData: keepPreviousData,
  });

  // The API serializes pages as { content, page: { number, size, totalElements, totalPages } } (VIA_DTO)
  const pageInfo = data?.page ?? { number: 0, totalPages: 0, totalElements: 0 };

  if (isLoading) return <div className="h-64 rounded-lg bg-gray-100 animate-pulse" />;
  if (!data || data.content?.length === 0) {
    return <p className="py-10 text-center text-sm text-gray-400">Aucune recherche enregistrée pour le moment.</p>;
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
              <th scope="col" className="pb-3 font-medium">Tapé par le client</th>
              <th scope="col" className="pb-3 font-medium">Résultats</th>
              <th scope="col" className="pb-3 font-medium hidden md:table-cell">Client</th>
              <th scope="col" className="pb-3 font-medium text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {data.content.map((log) => {
              const login = realLogin(log);
              return (
                <tr key={log.id} className="hover:bg-gray-50/60">
                  <td className="py-2.5 pr-4 max-w-[220px] sm:max-w-xs">
                    <button type="button" onClick={() => onOpenTerm(log.searchTerm)} className="truncate max-w-full text-left font-medium text-gray-800 hover:text-blue-700" title={log.searchTerm}>
                      {log.searchTerm}
                    </button>
                  </td>
                  <td className="py-2.5 pr-4">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${log.resultsCount === 0 ? 'bg-rose-50 text-rose-600' : 'bg-gray-100 text-gray-600'}`}>
                      {formatNumber(log.resultsCount)}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 hidden md:table-cell">
                    {login ? (
                      <Link to={`/admin/users?login=${encodeURIComponent(login)}`} className="inline-flex items-center gap-1.5 text-blue-600 hover:underline">
                        <User className="h-3.5 w-3.5 text-blue-300" />
                        {login}
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-gray-500">
                        <User className="h-3.5 w-3.5 text-gray-300" />
                        {log.visitorId ? `Visiteur ${log.visitorId.slice(0, 8)}` : 'Anonyme'}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-right text-gray-500 whitespace-nowrap">{formatDateTime(log.searchedAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pageInfo.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
          <p className="text-xs text-gray-500">
            Page {pageInfo.number + 1} sur {pageInfo.totalPages}, {formatNumber(pageInfo.totalElements)} recherches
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
  );
};

export default RecentSearchesTable;
