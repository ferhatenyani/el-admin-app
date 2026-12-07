import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import * as searchAnalyticsApi from '../../services/searchAnalyticsApi';
import HeatmapCard from './HeatmapCard';
import { formatDayLabel, formatNumber, previousPhrase } from './searchUi';

const ChartTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-gray-900">{p.label} : {formatNumber(p.current)} recherches</p>
      <p className="text-gray-500">{p.previousLabel} : {formatNumber(p.previous)}</p>
    </div>
  );
};

const TermList = ({ title, hint, items, onOpenTerm, render }) => (
  <section className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-5">
    <h3 className="text-base font-semibold text-gray-900">{title}</h3>
    <p className="mt-0.5 text-xs text-gray-500">{hint}</p>
    {items.length === 0 ? (
      <p className="mt-4 text-sm text-gray-400">Rien à signaler sur cette période.</p>
    ) : (
      <ul className="mt-3 space-y-1">
        {items.map((t) => (
          <li key={t.term} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-gray-50">
            <button
              type="button"
              onClick={() => onOpenTerm(t.term)}
              className="min-w-0 truncate text-left text-sm font-medium text-gray-800 hover:text-blue-700"
              title={t.term}
            >
              {t.term}
            </button>
            <span className="shrink-0 text-xs tabular-nums">{render(t)}</span>
          </li>
        ))}
      </ul>
    )}
  </section>
);

const deltaText = (t) => (t.deltaPct == null ? '' : `${t.deltaPct > 0 ? '+' : ''}${Math.round(t.deltaPct)} %`);

/** How demand evolves: volume vs the previous period, rising / falling / new terms, peak hours. */
const TrendsTab = ({ days, onOpenTerm }) => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['search-logs', 'trends', days],
    queryFn: ({ signal }) => searchAnalyticsApi.getTrends(days, signal),
  });
  const { data: heat = [], isLoading: heatLoading } = useQuery({
    queryKey: ['search-logs', 'heatmap', days],
    queryFn: ({ signal }) => searchAnalyticsApi.getHeatmap(days, signal),
  });

  const chart = useMemo(
    () =>
      (data?.current ?? []).map((c, i) => ({
        label: formatDayLabel(c.date),
        current: c.count,
        previous: data.previous?.[i]?.count ?? 0,
        previousLabel: data.previous?.[i] ? formatDayLabel(data.previous[i].date) : '',
      })),
    [data]
  );

  if (isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        Impossible de charger les tendances.{' '}
        <button type="button" onClick={() => refetch()} className="font-semibold underline">Réessayer</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-6">
        <h3 className="text-base font-semibold text-gray-900">Recherches par jour</h3>
        <p className="mt-0.5 text-sm text-gray-500">En bleu la période choisie, en gris {previousPhrase(days)} pour comparer.</p>
        <div className="mt-4 h-64">
          {isLoading ? (
            <div className="h-full rounded-lg bg-gray-100 animate-pulse" />
          ) : chart.length < 2 ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-400">
              Choisissez 7 jours ou plus pour voir l’évolution jour par jour.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ top: 5, right: 8, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="trendCurrentFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6b7280' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
                <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#bfdbfe' }} />
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={28}
                  iconType="plainline"
                  formatter={(v) => <span className="text-xs text-gray-600">{v === 'current' ? 'Période choisie' : 'Période précédente'}</span>}
                />
                <Line type="monotone" dataKey="previous" stroke="#9ca3af" strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={false} />
                <Area type="monotone" dataKey="current" stroke="#2563eb" strokeWidth={2} fill="url(#trendCurrentFill)" activeDot={{ r: 4, fill: '#2563eb', stroke: '#fff', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <TermList
          title="En hausse"
          hint="Les termes qui gagnent le plus de recherches. À mettre en avant ou en publicité."
          items={data?.rising ?? []}
          onOpenTerm={onOpenTerm}
          render={(t) => (
            <span className="text-emerald-600 font-medium">
              {formatNumber(t.current)} <span className="text-gray-400 font-normal">({deltaText(t)})</span>
            </span>
          )}
        />
        <TermList
          title="En baisse"
          hint="Les termes qui perdent le plus de recherches."
          items={data?.falling ?? []}
          onOpenTerm={onOpenTerm}
          render={(t) => (
            <span className="text-rose-600 font-medium">
              {formatNumber(t.current)} <span className="text-gray-400 font-normal">({deltaText(t)})</span>
            </span>
          )}
        />
        <TermList
          title="Nouveaux"
          hint={`Cherchés maintenant, mais pas ${previousPhrase(days)}.`}
          items={data?.newTerms ?? []}
          onOpenTerm={onOpenTerm}
          render={(t) => <span className="text-blue-600 font-medium">{formatNumber(t.current)}</span>}
        />
      </div>

      <HeatmapCard cells={heat} loading={heatLoading} />
    </div>
  );
};

export default TrendsTab;
