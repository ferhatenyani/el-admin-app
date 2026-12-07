import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookPlus, CheckCircle2, ChevronDown, PenLine, RotateCcw } from 'lucide-react';
import * as searchAnalyticsApi from '../../services/searchAnalyticsApi';
import Sparkline from './Sparkline';
import { DIAGNOSIS, STATUS, formatRelative, plural } from './searchUi';

const STATUS_FILTERS = ['NEW', 'TO_ORDER', 'HANDLED', 'IGNORED'];

const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-blue-500';
const btnGhost = `${btn} border border-gray-200 text-gray-700 hover:bg-gray-50`;

/** Synonym editor of a TYPO row: one click for the suggestion, or type another target. */
const SynonymActions = ({ item, actions }) => {
  const [editing, setEditing] = useState(false);
  const [target, setTarget] = useState(item.suggestion?.label ?? '');

  if (editing) {
    return (
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!target.trim()) return;
          const created = await actions.addSynonym(item.term, target.trim());
          if (created) setEditing(false);
        }}
      >
        <label className="sr-only" htmlFor={`syn-${item.term}`}>Ce que « {item.term} » doit trouver</label>
        <input
          id={`syn-${item.term}`}
          autoFocus
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="Titre ou auteur à trouver"
          className="w-56 rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
        />
        <button type="submit" disabled={actions.isBusy} className={`${btn} bg-amber-500 text-white hover:bg-amber-600`}>
          Enregistrer
        </button>
        <button type="button" onClick={() => setEditing(false)} className={btnGhost}>
          Annuler
        </button>
      </form>
    );
  }

  return (
    <>
      {item.suggestion && (
        <button
          type="button"
          disabled={actions.isBusy}
          onClick={() => actions.addSynonym(item.term, item.suggestion.label)}
          className={`${btn} bg-amber-500 text-white hover:bg-amber-600`}
        >
          <PenLine className="w-4 h-4" />
          Ajouter le synonyme
        </button>
      )}
      <button type="button" onClick={() => setEditing(true)} className={btnGhost}>
        Autre cible…
      </button>
    </>
  );
};

const InboxRow = ({ item, actions, onOpenTerm }) => {
  const isOpenView = item.status === 'NEW';
  return (
    <li className="py-3 flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenTerm(item.term)}
            className="text-sm font-semibold text-gray-900 hover:text-blue-700 hover:underline underline-offset-2 text-left break-words"
          >
            {item.term}
          </button>
          {item.isNew && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">nouveau</span>}
          {item.isReturning && (
            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700" title="Marqué traité, mais de nouveau cherché sans résultat depuis">
              revient
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-gray-500">
          {plural(item.count, 'recherche', 'recherches')} sans résultat. {plural(item.distinctSearchers, 'personne a', 'personnes ont')} cherché ce terme, la dernière fois {formatRelative(item.lastSearchedAt)}.
        </p>
        {item.diagnosis === 'TYPO' && item.suggestion && (
          <p className="mt-1 text-sm text-gray-700">
            Vouliez-vous dire <span className="font-semibold">« {item.suggestion.label} »</span>
            {item.suggestion.bookCount > 0 && <span className="text-gray-500"> ({plural(item.suggestion.bookCount, 'livre', 'livres')})</span>} ?
          </p>
        )}
      </div>
      <Sparkline values={item.daily} width={80} height={24} className="text-gray-400 hidden md:block" label={`Recherches par jour pour ${item.term}`} />
      <div className="flex flex-wrap gap-2 lg:justify-end">
        {isOpenView ? (
          <>
            {item.diagnosis === 'TYPO' && <SynonymActions item={item} actions={actions} />}
            {item.diagnosis === 'MISSING' && (
              <>
                <button type="button" onClick={() => actions.createBook(item.term)} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}>
                  <BookPlus className="w-4 h-4" />
                  Créer le livre
                </button>
                <button type="button" disabled={actions.isBusy} onClick={() => actions.setStatus(item.term, 'TO_ORDER', { previous: item.status })} className={btnGhost}>
                  À commander
                </button>
              </>
            )}
            <button type="button" disabled={actions.isBusy} onClick={() => actions.setStatus(item.term, 'IGNORED', { previous: item.status })} className={btnGhost}>
              Ignorer
            </button>
          </>
        ) : (
          <>
            {item.status === 'TO_ORDER' && (
              <>
                <button type="button" onClick={() => actions.createBook(item.term)} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}>
                  <BookPlus className="w-4 h-4" />
                  Créer le livre
                </button>
                <button type="button" disabled={actions.isBusy} onClick={() => actions.setStatus(item.term, 'HANDLED', { previous: item.status })} className={btnGhost}>
                  Marquer traité
                </button>
              </>
            )}
            <button type="button" disabled={actions.isBusy} onClick={() => actions.setStatus(item.term, 'NEW', { previous: item.status })} className={btnGhost}>
              <RotateCcw className="w-4 h-4" />
              Remettre à traiter
            </button>
          </>
        )}
      </div>
    </li>
  );
};

const Group = ({ diagnosis, items, actions, onOpenTerm, collapsible }) => {
  const [open, setOpen] = useState(!collapsible);
  const meta = DIAGNOSIS[diagnosis];
  if (items.length === 0) return null;
  return (
    <section className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900">
            <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} aria-hidden />
            {meta.title}
            <span className="text-sm font-normal text-gray-400">{items.length}</span>
          </h3>
          <p className="mt-0.5 text-sm text-gray-500">{meta.hint}</p>
        </div>
        <div className="flex gap-2">
          {collapsible && items[0]?.status === 'NEW' && (
            <button
              type="button"
              disabled={actions.isBusy}
              onClick={() => actions.setManyStatus(items.map((i) => i.term), 'IGNORED')}
              className={btnGhost}
            >
              Tout ignorer
            </button>
          )}
          {collapsible && (
            <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={btnGhost}>
              {open ? 'Masquer' : 'Afficher'}
              <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
      </div>
      {open && (
        <ul className="mt-2 divide-y divide-gray-100">
          {items.map((item) => (
            <InboxRow key={item.term} item={item} actions={actions} onOpenTerm={onOpenTerm} />
          ))}
        </ul>
      )}
    </section>
  );
};

/** Zero-result searches grouped by what to do about them. */
const InboxTab = ({ days, actions, onOpenTerm }) => {
  const [status, setStatus] = useState('NEW');
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['search-logs', 'inbox', days, status],
    queryFn: ({ signal }) => searchAnalyticsApi.getInbox(days, status, signal),
  });

  const groups = useMemo(
    () => ({
      TYPO: data.filter((i) => i.diagnosis === 'TYPO'),
      MISSING: data.filter((i) => i.diagnosis === 'MISSING'),
      NOISE: data.filter((i) => i.diagnosis === 'NOISE'),
    }),
    [data]
  );

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Filtrer par statut" className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
            className={`rounded-full border px-3 py-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-blue-500 ${
              status === s ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            {STATUS[s].label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-gray-100" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          Impossible de charger les recherches à traiter.{' '}
          <button type="button" onClick={() => refetch()} className="font-semibold underline">
            Réessayer
          </button>
        </div>
      ) : data.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
          <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-400" />
          <p className="text-sm text-gray-600">
            {status === 'NEW'
              ? 'Aucune recherche sans résultat à traiter sur cette période.'
              : `Aucune recherche classée « ${STATUS[status].label} » sur cette période.`}
          </p>
        </div>
      ) : (
        <>
          <Group diagnosis="TYPO" items={groups.TYPO} actions={actions} onOpenTerm={onOpenTerm} />
          <Group diagnosis="MISSING" items={groups.MISSING} actions={actions} onOpenTerm={onOpenTerm} />
          <Group diagnosis="NOISE" items={groups.NOISE} actions={actions} onOpenTerm={onOpenTerm} collapsible />
        </>
      )}
    </div>
  );
};

export default InboxTab;
