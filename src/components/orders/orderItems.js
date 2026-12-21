import { ORDER_ITEM_TYPE } from '../../services/ordersApi';
import { stripMarkdown } from '../../utils/markdownUtils';

/** Lines of an order while they are being edited. A line with an id already exists; one without is being added. */
export const toEditableItems = (orderItems) =>
  (orderItems || []).map((item) => ({
    key: `item-${item.id}`,
    id: item.id,
    itemType: item.itemType,
    bookId: item.itemType === ORDER_ITEM_TYPE.BOOK ? item.bookId : null,
    bookPackId: item.bookPackId || null,
    title: stripMarkdown(item.title || item.bookTitle || item.bookPackTitle || 'N/A'),
    quantity: item.quantity,
    unitPrice: item.unitPrice ?? item.price ?? 0,
    chosenBooks: item.chosenBooks || '',
    picks: null, // ids of the books picked; null: left as they are
  }));

let addedCount = 0;

export const newItem = ({ itemType, id, title, price }) => ({
  key: `new-${++addedCount}`,
  id: null,
  itemType,
  bookId: itemType === ORDER_ITEM_TYPE.BOOK ? id : null,
  bookPackId: itemType === ORDER_ITEM_TYPE.PACK ? id : null,
  title,
  quantity: 1,
  unitPrice: price,
  chosenBooks: '',
  picks: choiceCount(title) ? [] : null,
});

/** Number of books to pick in a pack sold as "… 3 livres au choix", 0 for any other article. */
export const choiceCount = (title) => Number(/(\d+)\s+livres?\s+au\s+choix/i.exec(title || '')?.[1] || 0);

/** Ids of the books picked in a pack: the new pick, or the one saved with the order (kept as titles). */
export const currentPicks = (item, packBooks) =>
  item.picks ?? packBooks.filter((b) => item.chosenBooks.includes(stripMarkdown(b.title).trim())).map((b) => b.id);

export const itemsSubtotal = (items) =>
  items.reduce((sum, item) => sum + (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0), 0);

/** What prevents the lines from being saved, or '' when they are fine. */
export const itemsError = (items) => {
  if (items.length === 0) return 'Il faut au moins un article dans la commande.';
  if (items.some((i) => !Number.isInteger(Number(i.quantity)) || Number(i.quantity) < 1)) return 'La quantité doit être de 1 ou plus.';
  if (items.some((i) => i.unitPrice === '' || !(Number(i.unitPrice) >= 0))) return 'Indiquez un prix pour chaque article.';
  const unfinished = items.find((i) => i.picks && i.picks.length !== choiceCount(i.title));
  if (unfinished) return `Choisissez ${choiceCount(unfinished.title)} livres dans « ${unfinished.title} ».`;
  return '';
};

/** The lines as the API expects them (PUT /api/orders/:id/items). */
export const toItemsPayload = (items) =>
  items.map((item) => ({
    ...(item.id && { id: item.id }),
    itemType: item.itemType,
    ...(item.itemType === ORDER_ITEM_TYPE.BOOK ? { bookId: item.bookId } : { bookPackId: item.bookPackId }),
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice),
    ...(item.picks && { chosenBookIds: item.picks }),
  }));

/** The ordered items on one line, to paste into the carrier's form: « 2 × Titre + Pack … (livres choisis) ». */
export const itemsForCopy = (orderItems) =>
  (orderItems || [])
    .map((item) => {
      const title = stripMarkdown(item.title || item.bookTitle || item.bookPackTitle || '').trim();
      if (!title) return '';
      const quantity = Number(item.quantity) || 1;
      const picks = item.chosenBooks ? ` (${item.chosenBooks})` : '';
      return `${quantity > 1 ? `${quantity} × ` : ''}${title}${picks}`;
    })
    .filter(Boolean)
    .join(' + ');
