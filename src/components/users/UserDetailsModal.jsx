import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Phone, MapPin, Calendar, Package, BookOpen, AlertCircle, ExternalLink } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/format';
import { getUserOrders } from '../../services/usersApi';
import { getBookCoverUrl } from '../../services/booksApi';
import OrderStatusBadge from '../orders/OrderStatusBadge';
import useScrollLock from '../../hooks/useScrollLock';

// How an order was attributed to this account, shown under guest orders.
const MATCHED_BY = {
  PHONE: 'Commande passée sans compte, avec le même numéro de téléphone',
  EMAIL: 'Commande passée sans compte, avec la même adresse e-mail',
};

const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

/**
 * Customer sheet: who the customer is, what they ordered and what they bought.
 * Orders include guest orders placed with the account's phone or e-mail, so the history
 * shows purchases made before the account existed.
 */
const UserDetailsModal = ({ isOpen, onClose, user }) => {
  useScrollLock(isOpen);

  const ordersQuery = useQuery({
    queryKey: ['users', user?.id, 'orders'],
    queryFn: ({ signal }) => getUserOrders(user.id, signal),
    enabled: Boolean(isOpen && user?.id),
    staleTime: 60 * 1000,
  });

  if (!user) return null;

  const totalOrders = user.totalOrders ?? 0;
  const firstOrderAt = user.firstOrderAt ? new Date(user.firstOrderAt) : null;
  const joinedAt = user.joinedDate ? new Date(user.joinedDate) : null;
  const customerBeforeAccount = firstOrderAt && joinedAt && firstOrderAt < joinedAt;
  const location = [user.city, user.wilaya].filter(Boolean).join(', ');

  const breakdown = [
    user.deliveredOrders > 0 && plural(user.deliveredOrders, 'livrée', 'livrées'),
    user.inProgressOrders > 0 && `${user.inProgressOrders} en cours`,
    user.cancelledOrders > 0 && plural(user.cancelledOrders, 'annulée', 'annulées'),
  ].filter(Boolean);

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 z-50"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 pointer-events-none"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="user-details-title"
              className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden pointer-events-auto"
            >
              {/* Header */}
              <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-5 sm:px-6 py-5 text-white">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 id="user-details-title" className="text-xl sm:text-2xl font-bold truncate">
                      {user.name}
                    </h2>
                    <p className="text-blue-100 text-sm mt-0.5 truncate">{user.email}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium">
                        <span className={`w-2 h-2 rounded-full ${user.active ? 'bg-emerald-300' : 'bg-rose-300'}`} />
                        {user.active ? 'Compte actif' : 'Compte désactivé'}
                      </span>
                      {joinedAt && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium">
                          <Calendar className="w-3.5 h-3.5" />
                          Inscrit le {formatDate(joinedAt)}
                        </span>
                      )}
                      {customerBeforeAccount && (
                        <span className="inline-flex items-center rounded-full bg-amber-300 text-amber-950 px-2.5 py-1 text-xs font-semibold">
                          Client avant son compte
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fermer"
                    className="p-2 rounded-lg hover:bg-white/20 transition-colors flex-shrink-0 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto flex-1 px-5 sm:px-6 py-5 space-y-6">
                {/* Key figures */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                    <p className="text-sm font-medium text-blue-700">Commandes</p>
                    <p className="text-3xl font-extrabold text-blue-950 mt-1">{totalOrders}</p>
                    <p className="text-xs text-blue-700 mt-1">
                      {breakdown.length > 0 ? breakdown.join(', ') : 'Aucune commande pour l’instant'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                    <p className="text-sm font-medium text-emerald-700">Payé (commandes livrées)</p>
                    <p className="text-2xl font-extrabold text-emerald-950 mt-1.5">{formatCurrency(user.totalSpent ?? 0)}</p>
                    {Number(user.inProgressAmount) > 0 && (
                      <p className="text-xs text-emerald-700 mt-1">+ {formatCurrency(user.inProgressAmount)} en cours</p>
                    )}
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-sm font-medium text-gray-600">Dernière commande</p>
                    <p className="text-lg font-bold text-gray-900 mt-2">
                      {user.lastOrderAt ? formatDate(user.lastOrderAt) : 'Jamais'}
                    </p>
                    {firstOrderAt && (
                      <p className="text-xs text-gray-500 mt-1">Client depuis le {formatDate(firstOrderAt)}</p>
                    )}
                  </div>
                </div>

                {/* Contact */}
                {(user.phone || location) && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-700">
                    {user.phone && (
                      <a href={`tel:${user.phone}`} className="inline-flex items-center gap-2 hover:text-blue-700">
                        <Phone className="w-4 h-4 text-gray-400" />
                        {user.phone}
                      </a>
                    )}
                    {location && (
                      <span className="inline-flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-gray-400" />
                        {location}
                      </span>
                    )}
                  </div>
                )}

                {/* Order history */}
                <section aria-labelledby="user-orders-title">
                  <h3 id="user-orders-title" className="text-base font-bold text-gray-900 mb-3">
                    Ce qu’il a commandé
                  </h3>
                  <OrderHistory query={ordersQuery} joinedAt={joinedAt} onNavigate={onClose} />
                </section>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
};

const OrderHistory = ({ query, joinedAt, onNavigate }) => {
  if (query.isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        {[0, 1].map((i) => (
          <div key={i} className="h-28 rounded-xl bg-gray-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        <AlertCircle className="w-5 h-5 flex-shrink-0" />
        <p>
          Les commandes n’ont pas pu être chargées.{' '}
          <button type="button" onClick={() => query.refetch()} className="font-semibold underline">
            Réessayer
          </button>
        </p>
      </div>
    );
  }

  const orders = query.data ?? [];
  if (orders.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center">
        <Package className="w-8 h-8 text-gray-300 mx-auto" />
        <p className="text-sm font-medium text-gray-700 mt-2">Aucune commande</p>
        <p className="text-sm text-gray-500 mt-1">
          {joinedAt ? `Compte créé le ${formatDate(joinedAt)}, ` : ''}aucune commande avec ce compte, ce numéro de téléphone
          ou cette adresse e-mail.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {orders.map((order) => (
        <OrderCard key={order.id} order={order} onNavigate={onNavigate} />
      ))}
    </ul>
  );
};

const OrderCard = ({ order, onNavigate }) => {
  const cancelled = order.status === 'CANCELLED';
  const items = order.items ?? [];
  const bookCount = items.reduce((sum, item) => sum + (item.quantity ?? 1), 0);

  return (
    <li className={`rounded-xl border p-4 ${cancelled ? 'border-gray-200 bg-gray-50' : 'border-gray-200 bg-white'}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-3 min-w-0">
          <OrderStatusBadge status={order.status?.toLowerCase()} />
          <div className="min-w-0">
            <Link
              to={`/admin/orders?search=${encodeURIComponent(order.uniqueId ?? '')}`}
              onClick={onNavigate}
              className="inline-flex items-center gap-1 text-sm font-semibold text-gray-900 hover:text-blue-700"
            >
              {order.uniqueId}
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <p className="text-xs text-gray-500">
              {order.createdAt ? formatDate(order.createdAt) : 'Date inconnue'}
              {order.wilaya ? `, ${order.wilaya}` : ''}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className={`text-base font-bold ${cancelled ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
            {formatCurrency(order.totalAmount ?? 0)}
          </p>
          <p className="text-xs text-gray-500">{plural(bookCount, 'article', 'articles')}</p>
        </div>
      </div>

      {items.length > 0 && (
        <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {items.map((item, index) => (
            <li key={`${order.id}-${index}`} className="flex items-center gap-3 rounded-lg bg-gray-50 p-2">
              {item.bookId ? (
                <img
                  src={getBookCoverUrl(item.bookId, true)}
                  alt=""
                  loading="lazy"
                  className="w-9 h-12 rounded object-cover bg-gray-200 flex-shrink-0"
                />
              ) : (
                <div className="w-9 h-12 rounded bg-indigo-100 flex items-center justify-center flex-shrink-0">
                  <BookOpen className="w-4 h-4 text-indigo-500" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 line-clamp-2">{item.title || 'Article sans titre'}</p>
                <p className="text-xs text-gray-500">
                  {item.packId ? 'Pack, ' : ''}
                  {item.quantity ?? 1} × {formatCurrency(item.unitPrice ?? 0)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {MATCHED_BY[order.matchedBy] && <p className="mt-3 text-xs text-gray-500">{MATCHED_BY[order.matchedBy]}</p>}
    </li>
  );
};

export default UserDetailsModal;
