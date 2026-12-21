import { useState, useEffect, useMemo } from 'react';
import { Minus, Plus, Search, Trash2 } from 'lucide-react';
import { getBooks } from '../../services/booksApi';
import { getPacks } from '../../services/packsApi';
import { ORDER_ITEM_TYPE } from '../../services/ordersApi';
import { formatCurrency } from '../../utils/format';
import { stripMarkdown } from '../../utils/markdownUtils';
import { choiceCount, currentPicks, newItem } from './orderItems';

const MAX_RESULTS = 8;

const searchable = (text) =>
  (text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').toLowerCase();

const TypeBadge = ({ type }) => (
  <span className={`px-2 py-0.5 text-xs font-medium rounded-full flex-shrink-0 ${
    type === ORDER_ITEM_TYPE.BOOK ? 'text-blue-700 bg-blue-100' : 'text-purple-700 bg-purple-100'
  }`}>
    {type === ORDER_ITEM_TYPE.BOOK ? 'Livre' : 'Pack'}
  </span>
);

/** Articles of an order being edited: quantity, unit price, books picked in a pack "au choix", remove, add. */
const OrderItemsEditor = ({ items, onChange }) => {
  const [books, setBooks] = useState([]);
  const [packs, setPacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([getBooks({ page: 0, size: 1000 }), getPacks({ page: 0, size: 1000 })])
      .then(([b, p]) => {
        if (!active) return;
        setBooks(b.content || b);
        setPacks(p.content || p);
      })
      .catch((err) => {
        console.error('Error fetching books and packs:', err);
        if (active) setLoadError(true);
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const catalog = useMemo(() => [
    ...packs.map((p) => ({ itemType: ORDER_ITEM_TYPE.PACK, id: p.id, title: stripMarkdown(p.name), price: p.price })),
    ...books.map((b) => ({
      itemType: ORDER_ITEM_TYPE.BOOK,
      id: b.id,
      title: stripMarkdown(b.title),
      // The price the customer sees on the site
      price: (b.onSale && b.salePrice) || b.price,
    })),
  ].map((entry) => ({ ...entry, search: searchable(entry.title) })), [books, packs]);

  const words = searchable(query).split(/\s+/).filter(Boolean);
  const found = words.length ? catalog.filter((entry) => words.every((w) => entry.search.includes(w))) : [];

  const change = (key, patch) => onChange(items.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const add = (entry) => {
    const same = items.find((i) => i.itemType === entry.itemType && !choiceCount(i.title)
      && (entry.itemType === ORDER_ITEM_TYPE.BOOK ? i.bookId : i.bookPackId) === entry.id);
    if (same) change(same.key, { quantity: (Number(same.quantity) || 0) + 1 });
    else onChange([...items, newItem(entry)]);
    setQuery('');
  };

  const togglePick = (item, picks, bookId, max) => {
    if (picks.includes(bookId)) change(item.key, { picks: picks.filter((id) => id !== bookId) });
    else if (picks.length < max) change(item.key, { picks: [...picks, bookId] });
  };

  return (
    <div className="border-2 border-blue-200 rounded-xl bg-white">
      <ul className="divide-y divide-gray-100">
        {items.map((item) => {
          const count = choiceCount(item.title);
          const packBooks = count ? packs.find((p) => p.id === item.bookPackId)?.books || [] : [];
          const picks = currentPicks(item, packBooks);
          const quantity = Number(item.quantity) || 0;
          return (
            <li key={item.key} className="p-4 lg:px-5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <div className="flex items-center gap-2 w-full md:w-auto md:flex-1 min-w-0">
                  <span className="text-sm font-semibold text-gray-900 break-words min-w-0">{item.title}</span>
                  <TypeBadge type={item.itemType} />
                </div>
                <div className="flex items-center" role="group" aria-label={`Quantité de ${item.title}`}>
                  <button
                    type="button"
                    onClick={() => change(item.key, { quantity: Math.max(1, quantity - 1) })}
                    disabled={quantity <= 1}
                    className="h-10 w-10 flex items-center justify-center border-2 border-r-0 border-gray-200 rounded-l-lg text-gray-700 hover:bg-gray-50 disabled:text-gray-300 disabled:hover:bg-white"
                    aria-label="Un de moins"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={item.quantity}
                    onChange={(e) => change(item.key, { quantity: e.target.value.replace(/\D/g, '') })}
                    className="h-10 w-12 text-center text-base font-bold text-gray-900 border-2 border-gray-200 focus:outline-none focus:border-blue-500"
                    aria-label="Quantité"
                  />
                  <button
                    type="button"
                    onClick={() => change(item.key, { quantity: quantity + 1 })}
                    className="h-10 w-10 flex items-center justify-center border-2 border-l-0 border-gray-200 rounded-r-lg text-gray-700 hover:bg-gray-50"
                    aria-label="Un de plus"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-500">
                  <span className="sr-only">Prix unitaire</span>
                  <input
                    type="number"
                    min="0"
                    value={item.unitPrice}
                    onChange={(e) => change(item.key, { unitPrice: e.target.value })}
                    className="h-10 w-24 px-2 text-right text-sm font-semibold text-gray-900 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                  DA
                </label>
                <span className="text-sm font-bold text-gray-900 text-right ml-auto md:ml-0 md:w-28">
                  {formatCurrency((Number(item.unitPrice) || 0) * quantity)}
                </span>
                <button
                  type="button"
                  onClick={() => onChange(items.filter((i) => i.key !== item.key))}
                  className="h-10 w-10 flex items-center justify-center text-red-600 rounded-lg hover:bg-red-50"
                  aria-label={`Retirer ${item.title}`}
                  title="Retirer l'article"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {packBooks.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-purple-800 mb-2">Livres choisis ({picks.length}/{count})</p>
                  <div className="flex flex-wrap gap-2">
                    {packBooks.map((b) => {
                      const on = picks.includes(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => togglePick(item, picks, b.id, count)}
                          aria-pressed={on}
                          disabled={!on && picks.length >= count}
                          className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
                            on
                              ? 'bg-purple-600 border-purple-600 text-white'
                              : 'bg-white border-gray-300 text-gray-700 hover:border-purple-400 disabled:text-gray-300 disabled:border-gray-200'
                          }`}
                        >
                          {stripMarkdown(b.title)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Add an article */}
      <div className="p-4 lg:px-5 border-t border-gray-200 bg-blue-50/40 rounded-b-xl">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={loading || loadError}
            placeholder={loading ? 'Chargement des livres et des packs...' : 'Ajouter un livre ou un pack : tapez son titre'}
            aria-label="Ajouter un livre ou un pack"
            className="w-full pl-9 pr-3 py-2.5 text-sm border-2 border-gray-200 rounded-lg bg-white focus:outline-none focus:border-blue-500 placeholder:text-gray-500"
          />
        </div>
        {loadError && (
          <p className="text-xs text-red-600 mt-2">La liste des livres n'a pas pu être chargée. Fermez la fenêtre puis réessayez.</p>
        )}
        {words.length > 0 && (
          <ul className="mt-2 bg-white border border-gray-200 rounded-lg divide-y divide-gray-100 overflow-hidden">
            {found.slice(0, MAX_RESULTS).map((entry) => (
              <li key={`${entry.itemType}-${entry.id}`}>
                <button
                  type="button"
                  onClick={() => add(entry)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-blue-50"
                >
                  <Plus className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  <span className="flex-1 min-w-0 font-medium text-gray-900 break-words">{entry.title}</span>
                  <TypeBadge type={entry.itemType} />
                  <span className="text-gray-600 whitespace-nowrap">{formatCurrency(entry.price)}</span>
                </button>
              </li>
            ))}
            {found.length === 0 && <li className="px-3 py-4 text-sm text-gray-500 text-center">Aucun livre ni pack à ce nom</li>}
            {found.length > MAX_RESULTS && (
              <li className="px-3 py-2 text-xs text-gray-500">{found.length - MAX_RESULTS} autres résultats : précisez le titre</li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
};

export default OrderItemsEditor;
