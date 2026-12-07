import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { BookPlus, PenLine, Trash2, User, X } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import * as searchAnalyticsApi from '../../services/searchAnalyticsApi';
import * as booksApi from '../../services/booksApi';
import useScrollLock from '../../hooks/useScrollLock';
import { DIAGNOSIS, STATUS, formatDayLabel, formatNumber, plural } from './searchUi';

const Block = ({ title, children }) => (
  <section className="border-t border-gray-100 pt-4">
    <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
    <div className="mt-2">{children}</div>
  </section>
);

const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-blue-500';

const DrawerBody = ({ term, days, actions }) => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['search-logs', 'term', term, days],
    queryFn: ({ signal }) => searchAnalyticsApi.getTermDetail(term, days, signal),
  });
  // What a customer sees today when typing this term (visible books only, synonyms applied)
  const { data: live } = useQuery({
    queryKey: ['search-logs', 'term-live', term],
    queryFn: ({ signal }) => booksApi.getBooks({ search: term, size: 6, visibleInCatalog: true }, signal),
  });
  const [note, setNote] = useState('');
  const [target, setTarget] = useState('');
  // Fill the fields once, when the term first loads: later refetches must not overwrite typing
  const filled = useRef(false);
  useEffect(() => {
    if (!data || filled.current) return;
    filled.current = true;
    setNote(data.note ?? '');
    setTarget(data.diagnosis?.suggestion?.label ?? '');
  }, [data]);

  if (isLoading) return <div className="space-y-3 animate-pulse">{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-lg bg-gray-100" />)}</div>;
  if (isError || !data) {
    return (
      <p className="text-sm text-rose-700">
        Impossible de charger ce terme.{' '}
        <button type="button" onClick={() => refetch()} className="font-semibold underline">Réessayer</button>
      </p>
    );
  }

  const chart = data.daily.map((d) => ({ label: formatDayLabel(d.date), count: d.count }));
  const diag = data.zeroCount > 0 ? DIAGNOSIS[data.diagnosis?.diagnosis] : null;
  const liveBooks = live?.content ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS[data.status].className}`}>{STATUS[data.status].label}</span>
        {diag && (
          <span className="inline-flex items-center gap-1.5 text-xs text-gray-600">
            <span className={`h-2 w-2 rounded-full ${diag.dot}`} aria-hidden /> {diag.title}
          </span>
        )}
      </div>
      <p className="text-sm text-gray-700">
        Cherché {plural(data.count, 'fois', 'fois')} sur la période, dont {plural(data.zeroCount, 'fois', 'fois')} sans résultat.
      </p>

      {chart.length > 1 && (
        <div className="h-28">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#6b7280' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
              <Tooltip cursor={{ fill: '#eff6ff' }} formatter={(v) => [`${v} recherche${v > 1 ? 's' : ''}`, '']} labelClassName="text-xs" />
              <Bar dataKey="count" fill="#2563eb" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <Block title="Ce qu’un client voit aujourd’hui">
        {liveBooks.length === 0 ? (
          <p className="text-sm text-rose-600">Aucun livre ne s’affiche pour cette recherche.</p>
        ) : (
          <ul className="space-y-1.5">
            {liveBooks.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2 text-sm">
                <Link to={`/admin/books?search=${encodeURIComponent(b.title)}`} className="truncate text-gray-800 hover:text-blue-700">{b.title}</Link>
                <span className={`shrink-0 text-xs ${b.stockQuantity > 0 ? 'text-gray-500' : 'text-rose-600'}`}>Stock : {b.stockQuantity ?? '—'}</span>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title="Synonyme">
        {data.synonym ? (
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="text-gray-700">
              Chercher « {data.term} » trouve aussi « <span className="font-semibold">{data.synonym.target}</span> ».
            </p>
            <button type="button" onClick={() => actions.removeSynonym(data.synonym)} className={`${btn} border border-gray-200 text-gray-700 hover:bg-gray-50`}>
              <Trash2 className="h-4 w-4" /> Supprimer
            </button>
          </div>
        ) : (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (target.trim()) actions.addSynonym(data.term, target.trim());
            }}
          >
            <label htmlFor="drawer-synonym" className="sr-only">Ce que ce terme doit aussi trouver</label>
            <input
              id="drawer-synonym"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="Titre ou auteur à trouver"
              className="flex-1 min-w-[10rem] rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
            <button type="submit" disabled={actions.isBusy || !target.trim()} className={`${btn} bg-amber-500 text-white hover:bg-amber-600`}>
              <PenLine className="h-4 w-4" /> Ajouter
            </button>
          </form>
        )}
      </Block>

      <Block title="Statut et note">
        <div className="flex flex-wrap gap-2">
          {Object.entries(STATUS).map(([key, s]) => (
            <button
              key={key}
              type="button"
              aria-pressed={data.status === key}
              disabled={actions.isBusy}
              onClick={() => actions.setStatus(data.term, key, { previous: data.status, note })}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${data.status === key ? s.className + ' ring-2 ring-offset-1 ring-blue-200' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <label htmlFor="drawer-note" className="mt-3 block text-xs text-gray-500">Note (visible seulement dans l’admin)</label>
        <textarea
          id="drawer-note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ex. : demandé au fournisseur le 7 déc."
          className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
        />
        <button
          type="button"
          disabled={actions.isBusy || note === (data.note ?? '')}
          onClick={() => actions.setStatus(data.term, data.status, { previous: data.status, note, silent: true })}
          className={`${btn} mt-2 border border-gray-200 text-gray-700 hover:bg-gray-50`}
        >
          Enregistrer la note
        </button>
        <button type="button" onClick={() => actions.createBook(data.term)} className={`${btn} mt-2 ml-2 bg-blue-600 text-white hover:bg-blue-700`}>
          <BookPlus className="h-4 w-4" /> Créer le livre
        </button>
      </Block>

      <Block title="Orthographes tapées">
        {data.variants.length === 0 ? (
          <p className="text-sm text-gray-400">Aucune sur la période.</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {data.variants.map((v) => (
              <li key={v.raw} className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-700">
                {v.raw} <span className="text-gray-400">×{formatNumber(v.count)}</span>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title="Qui a cherché">
        {data.userLogins.length > 0 && (
          <ul className="mb-2 space-y-1">
            {data.userLogins.map((login) => (
              <li key={login}>
                <Link to={`/admin/users?login=${encodeURIComponent(login)}`} className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline">
                  <User className="h-3.5 w-3.5 text-blue-300" /> {login}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-gray-600">
          {data.userLogins.length === 0 && 'Aucun client connecté. '}
          {plural(data.anonymousVisitors, 'visiteur anonyme', 'visiteurs anonymes')}.
        </p>
      </Block>
    </div>
  );
};

/** Side panel with everything about one term. Closes with Échap or the backdrop. */
const TermDrawer = ({ term, days, actions, onClose }) => {
  useScrollLock(Boolean(term));
  useEffect(() => {
    if (!term) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [term, onClose]);

  return (
    <AnimatePresence>
      {term && (
        <div className="fixed inset-0 z-40">
          <motion.div
            className="absolute inset-0 bg-gray-900/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="term-drawer-title"
            className="absolute right-0 top-0 h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.2 }}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-gray-100 bg-white px-5 py-4">
              <h2 id="term-drawer-title" className="text-lg font-bold text-gray-900 break-words">« {term} »</h2>
              <button type="button" onClick={onClose} aria-label="Fermer" autoFocus className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-blue-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-5 py-4">
              <DrawerBody key={term} term={term} days={days} actions={actions} />
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

export default TermDrawer;
