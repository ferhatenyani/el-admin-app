import { CheckCircle2, PackageX, PenLine, BookPlus } from 'lucide-react';
import { formatNumber, plural } from './searchUi';

const Counter = ({ icon: Icon, count, label, tone, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-blue-500 ${tone}`}
  >
    <Icon className="w-5 h-5 shrink-0" />
    <span>
      <span className="block text-xl font-bold tabular-nums text-gray-900">{formatNumber(count)}</span>
      <span className="block text-xs text-gray-600">{label}</span>
    </span>
  </button>
);

/** One sentence that says what happened and the button that fixes it. */
const ActionRow = ({ item, actions, onOpenTerm }) => {
  const term = (
    <button
      type="button"
      onClick={() => onOpenTerm(item.term)}
      className="font-semibold text-gray-900 hover:text-blue-700 hover:underline underline-offset-2"
    >
      « {item.term} »
    </button>
  );
  const times = plural(item.count, 'fois', 'fois');

  if (item.diagnosis === 'TYPO' && item.suggestion) {
    return (
      <li className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3">
        <p className="text-sm text-gray-700">
          {term} cherché {times} sans résultat. Le client voulait sans doute{' '}
          <span className="font-semibold text-gray-900">« {item.suggestion.label} »</span>
          {item.suggestion.bookCount > 0 && <span className="text-gray-500"> ({plural(item.suggestion.bookCount, 'livre', 'livres')})</span>}.
        </p>
        <button
          type="button"
          disabled={actions.isBusy}
          onClick={() => actions.addSynonym(item.term, item.suggestion.label)}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-amber-600"
        >
          <PenLine className="w-4 h-4" />
          Ajouter le synonyme
        </button>
      </li>
    );
  }

  return (
    <li className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3">
      <p className="text-sm text-gray-700">
        {term} : {times} sans résultat, par {plural(item.distinctSearchers, 'personne', 'personnes')} au total. Introuvable dans le catalogue.
      </p>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => actions.createBook(item.term)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          <BookPlus className="w-4 h-4" />
          Créer le livre
        </button>
        <button
          type="button"
          disabled={actions.isBusy}
          onClick={() => actions.setStatus(item.term, 'TO_ORDER', { previous: item.status })}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-blue-500"
        >
          À commander
        </button>
      </div>
    </li>
  );
};

/** The first thing on the page: what to fix today, ready to act on. */
const TodayActions = ({ overview, loading, actions, onOpenTab, onOpenTerm }) => {
  const todo = overview?.todo;
  const top = overview?.topActions ?? [];
  const nothing = !loading && todo && todo.typos + todo.missing + todo.outOfStock === 0;

  return (
    <section aria-labelledby="today-title" className="bg-white rounded-xl sm:rounded-2xl border-2 border-blue-100 shadow-sm p-4 sm:p-6">
      <h2 id="today-title" className="text-lg sm:text-xl font-bold text-gray-900">
        À faire aujourd’hui
      </h2>

      {loading ? (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-gray-100" />
          ))}
        </div>
      ) : nothing ? (
        <div className="mt-3 flex items-start gap-3 text-sm text-gray-600">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
          <p>Rien à traiter : les recherches récentes trouvent des livres disponibles. Revenez demain, ou parcourez les tendances.</p>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Counter
              icon={PenLine}
              count={todo?.typos}
              label="fautes de frappe à corriger"
              tone="border-amber-200 text-amber-600"
              onClick={() => onOpenTab('inbox')}
            />
            <Counter
              icon={BookPlus}
              count={todo?.missing}
              label="livres demandés absents du catalogue"
              tone="border-rose-200 text-rose-600"
              onClick={() => onOpenTab('inbox')}
            />
            <Counter
              icon={PackageX}
              count={todo?.outOfStock}
              label="livres demandés en rupture ou masqués"
              tone="border-violet-200 text-violet-600"
              onClick={() => onOpenTab('stock')}
            />
          </div>
          {top.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-medium text-gray-500">Les plus demandées</h3>
              <ul className="divide-y divide-gray-100">
                {top.map((item) => (
                  <ActionRow key={item.term} item={item} actions={actions} onOpenTerm={onOpenTerm} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
};

export default TodayActions;
