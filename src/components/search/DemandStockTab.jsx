import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import * as searchAnalyticsApi from '../../services/searchAnalyticsApi';
import { getBookCoverUrl } from '../../services/booksApi';
import { plural } from './searchUi';

const BookChip = ({ book, hidden }) => (
  <Link
    to={`/admin/books?search=${encodeURIComponent(book.title)}`}
    className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white p-1.5 pr-3 hover:border-blue-300 hover:bg-blue-50/40 focus-visible:outline-2 focus-visible:outline-blue-500"
    title="Voir le livre dans l’admin"
  >
    <img
      src={getBookCoverUrl(book.id)}
      alt=""
      loading="lazy"
      className="h-10 w-7 rounded object-cover bg-gray-100"
      onError={(e) => {
        e.currentTarget.style.visibility = 'hidden';
      }}
    />
    <span className="min-w-0">
      <span className="block max-w-[14rem] truncate text-sm font-medium text-gray-800">{book.title}</span>
      <span className={`block text-xs ${hidden ? 'text-violet-600' : 'text-rose-600'}`}>
        {hidden ? 'Masqué sur le site' : `Stock : ${book.stock ?? 0}`}
      </span>
    </span>
  </Link>
);

const Section = ({ title, hint, items, hidden, onOpenTerm }) => (
  <section className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-6">
    <h3 className="text-base font-semibold text-gray-900">
      {title} <span className="text-sm font-normal text-gray-400">{items.length}</span>
    </h3>
    <p className="mt-0.5 text-sm text-gray-500">{hint}</p>
    {items.length === 0 ? (
      <p className="mt-4 flex items-center gap-2 text-sm text-gray-500">
        <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Rien à signaler.
      </p>
    ) : (
      <ul className="mt-3 divide-y divide-gray-100">
        {items.map((item) => (
          <li key={item.term} className="py-3">
            <p className="text-sm text-gray-700">
              <button type="button" onClick={() => onOpenTerm(item.term)} className="font-semibold text-gray-900 hover:text-blue-700 hover:underline underline-offset-2">
                « {item.term} »
              </button>{' '}
              cherché {plural(item.count, 'fois', 'fois')}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {item.books.map((b) => (
                <BookChip key={b.id} book={b} hidden={hidden} />
              ))}
            </div>
          </li>
        ))}
      </ul>
    )}
  </section>
);

/** Demand the catalogue has but cannot serve: books out of stock, or hidden from the site. */
const DemandStockTab = ({ days, onOpenTerm }) => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['search-logs', 'demand-stock', days],
    queryFn: ({ signal }) => searchAnalyticsApi.getDemandStock(days, signal),
  });

  if (isLoading) {
    return (
      <div className="space-y-3 animate-pulse">
        <div className="h-40 rounded-2xl bg-gray-100" />
        <div className="h-40 rounded-2xl bg-gray-100" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        Impossible de comparer la demande au stock.{' '}
        <button type="button" onClick={() => refetch()} className="font-semibold underline">Réessayer</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">Analyse des 50 termes les plus cherchés sur la période, comparés au catalogue actuel.</p>
      <Section
        title="Demandés, mais en rupture"
        hint="Les clients trouvent le livre, mais ne peuvent pas le commander. À réapprovisionner en priorité, ou à passer en précommande."
        items={data?.outOfStock ?? []}
        onOpenTerm={onOpenTerm}
      />
      <Section
        title="Demandés, mais masqués sur le site"
        hint="Le livre existe dans l’admin, mais il est désactivé ou masqué du catalogue : les clients ne le voient pas."
        items={data?.invisible ?? []}
        hidden
        onOpenTerm={onOpenTerm}
      />
    </div>
  );
};

export default DemandStockTab;
