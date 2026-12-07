import { createApiClient } from './apiClient';

const api = createApiClient();

/**
 * Get aggregate search statistics
 * Backend endpoint: GET /api/admin/search-logs/stats?days={days}
 * @returns {Promise<Object>} { totalSearches, uniqueTerms, zeroResultSearches, zeroResultRate }
 */
export const getSearchStats = async (days = 30, signal) => {
  const response = await api.get('/api/admin/search-logs/stats', { params: { days }, signal });
  return response.data;
};

/**
 * Get most searched terms
 * Backend endpoint: GET /api/admin/search-logs/top-terms?days={days}&limit={limit}
 * @returns {Promise<Array>} [{ term, count, avgResults, lastSearchedAt }]
 */
export const getTopTerms = async (days = 30, limit = 10, signal) => {
  const response = await api.get('/api/admin/search-logs/top-terms', { params: { days, limit }, signal });
  return response.data;
};

/**
 * Get most searched terms that returned no results (stocking opportunities)
 * Backend endpoint: GET /api/admin/search-logs/zero-results?days={days}&limit={limit}
 * @returns {Promise<Array>} [{ term, count, avgResults, lastSearchedAt }]
 */
export const getZeroResultTerms = async (days = 30, limit = 10, signal) => {
  const response = await api.get('/api/admin/search-logs/zero-results', { params: { days, limit }, signal });
  return response.data;
};

/**
 * Get daily search counts for trend chart
 * Backend endpoint: GET /api/admin/search-logs/trend?days={days}
 * @returns {Promise<Array>} [{ date: 'YYYY-MM-DD', count }]
 */
export const getSearchTrend = async (days = 30, signal) => {
  const response = await api.get('/api/admin/search-logs/trend', { params: { days }, signal });
  return response.data;
};

/**
 * Get recent individual searches (paginated)
 * Backend endpoint: GET /api/admin/search-logs?page={page}&size={size}
 * @returns {Promise<Object>} Spring Page of { id, searchTerm, resultsCount, userLogin, visitorId, searchedAt }
 */
export const getRecentSearches = async (page = 0, size = 10, signal) => {
  const response = await api.get('/api/admin/search-logs', { params: { page, size }, signal });
  return response.data;
};

// ---------------------------------------------------------------------------
// Recherches page (lot 1). `days = 0` means "Aujourd'hui" (Africa/Algiers).
// Statuses: NEW | TO_ORDER | HANDLED | IGNORED. Diagnoses: TYPO | MISSING | NOISE.
// A term always travels as a query param or in the body (it may contain '/').
// ---------------------------------------------------------------------------

/** GET /overview → { searches, successRatePct, unmet, newTerms: Kpi, todo: { typos, missing, outOfStock }, topActions: InboxItem[] } */
export const getOverview = async (days, signal) =>
  (await api.get('/api/admin/search-logs/overview', { params: { days }, signal })).data;

/** GET /inbox → InboxItem[] { term, diagnosis, status, count, distinctSearchers, lastSearchedAt, isNew, isReturning, suggestion, daily } */
export const getInbox = async (days, status, signal) =>
  (await api.get('/api/admin/search-logs/inbox', { params: { days, status }, signal })).data;

/** PUT /terms/status { term, status, note } */
export const updateTermStatus = async ({ term, status, note }) =>
  api.put('/api/admin/search-logs/terms/status', { term, status, note: note ?? null });

export const getSynonyms = async (signal) => (await api.get('/api/admin/search-logs/synonyms', { signal })).data;

/** POST /synonyms { term, target } → { id, term, target, createdAt } */
export const createSynonym = async ({ term, target }) =>
  (await api.post('/api/admin/search-logs/synonyms', { term, target })).data;

export const deleteSynonym = async (id) => api.delete(`/api/admin/search-logs/synonyms/${id}`);

/** GET /trends → { current, previous: [{date, count}], rising, falling, newTerms: [{term, current, previous, deltaPct}] } */
export const getTrends = async (days, signal) =>
  (await api.get('/api/admin/search-logs/trends', { params: { days }, signal })).data;

/** GET /heatmap → [{ dayOfWeek (1=lundi), hour, count }] */
export const getHeatmap = async (days, signal) =>
  (await api.get('/api/admin/search-logs/heatmap', { params: { days }, signal })).data;

/** GET /demand-stock → { outOfStock, invisible: [{ term, count, books: [{id, title, stock, coverUrl}] }] } */
export const getDemandStock = async (days, signal) =>
  (await api.get('/api/admin/search-logs/demand-stock', { params: { days }, signal })).data;

const explorerParams = ({ days, q, results, status, loggedIn }) => ({
  days,
  q: q || undefined,
  results: results && results !== 'all' ? results : undefined,
  status: status || undefined,
  loggedIn: loggedIn || undefined,
});

/** GET /terms → Spring Page of { term, count, distinctSearchers, avgResults, zeroCount, status, lastSearchedAt } */
export const getTerms = async ({ page = 0, size = 20, ...filters }, signal) =>
  (await api.get('/api/admin/search-logs/terms', { params: { ...explorerParams(filters), page, size }, signal })).data;

/** GET /term → { term, daily, variants, userLogins, anonymousVisitors, status, note, synonym, diagnosis, count, zeroCount } */
export const getTermDetail = async (term, days, signal) =>
  (await api.get('/api/admin/search-logs/term', { params: { term, days }, signal })).data;

/** Download the filtered explorer view as CSV (UTF-8 BOM, ';'), named recherches-YYYY-MM-DD.csv */
export const downloadCsv = async (filters) => {
  const response = await api.get('/api/admin/search-logs/export.csv', {
    params: explorerParams(filters),
    responseType: 'blob',
  });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `recherches-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** GET /badge → { count } : terms waiting in the inbox (menu pastille) */
export const getBadge = async (signal) => (await api.get('/api/admin/search-logs/badge', { signal })).data;
