import { useEffect, useState } from 'react';
import { useQuery, useQueryClient, useMutation, keepPreviousData } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { changeContactStatus, getContactEvents, getContacts } from '../../services/newsletterApi';
import { getApiErrorMessage } from '../../utils/apiErrors';
import useDebounce from '../../hooks/useDebounce';
import { CHANNEL_LABEL, EVENT_LABEL, SOURCE_LABEL, STATUS_CLASS, STATUS_LABEL, formatDateTime, formatNumber, formatPhone } from './subscribersUi';

const PAGE_SIZE = 20;

const Journal = ({ contactId }) => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['newsletter', 'events', contactId],
    queryFn: ({ signal }) => getContactEvents(contactId, signal),
  });
  if (isLoading) return <div className="h-12 rounded bg-gray-100 animate-pulse" />;
  if (isError) return <p className="text-xs text-rose-700">Le journal n’a pas pu être chargé.</p>;
  return (
    <ol className="space-y-1.5 text-xs text-gray-600">
      {data.map((e, i) => (
        <li key={i} className="flex flex-wrap gap-x-3">
          <span className="font-semibold text-gray-800">{EVENT_LABEL[e.event] ?? e.event}</span>
          <span>{formatDateTime(e.createdAt)}</span>
          {e.source && <span>{SOURCE_LABEL[e.source] ?? e.source}</span>}
          {e.consentTextVersion && <span>texte {e.consentTextVersion}</span>}
          {e.detail && <span>{e.detail}</span>}
          {e.createdBy && <span>par {e.createdBy}</span>}
          {e.ip && <span className="text-gray-400">IP {e.ip}</span>}
        </li>
      ))}
    </ol>
  );
};

/** Every contact of the register, with its proof, filters and the two manual actions. */
const ContactsList = ({ showToast, filters, onFiltersChange }) => {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState(filters.search ?? '');
  const search = useDebounce(searchInput, 350);
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    if ((filters.search ?? '') !== search) onFiltersChange({ ...filters, search });
    // only the debounced text drives the filter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => setPage(0), [filters.channel, filters.status, filters.search, filters.phoneEdited]);

  const query = useQuery({
    queryKey: ['newsletter', 'contacts', filters, page],
    queryFn: ({ signal }) => getContacts({ ...filters, page, size: PAGE_SIZE }, signal),
    placeholderData: keepPreviousData,
  });

  const mutation = useMutation({
    mutationFn: ({ id, action }) => changeContactStatus(id, action),
    onSuccess: (_, { action }) => {
      queryClient.invalidateQueries({ queryKey: ['newsletter'] });
      showToast({
        type: 'success',
        title: action === 'UNSUBSCRIBE' ? 'Contact désabonné' : 'Numéro confirmé',
        message: action === 'UNSUBSCRIBE' ? 'Il ne figurera plus dans vos exports.' : 'Il figure maintenant dans l’export WhatsApp.',
      });
    },
    onError: (err) => showToast({ type: 'error', title: 'Action impossible', message: getApiErrorMessage(err, 'Réessayez.') }),
  });

  const unsubscribe = (c) => {
    const who = c.channel === 'WHATSAPP' ? formatPhone(c.address) : c.address;
    if (window.confirm(`Désabonner ${who} ? Il ne recevra plus rien. Pour un e-mail, seul un nouvel accord du client pourra le réabonner.`)) {
      mutation.mutate({ id: c.id, action: 'UNSUBSCRIBE' });
    }
  };

  const rows = query.data?.content ?? [];
  const total = query.data?.page?.totalElements ?? 0;
  const totalPages = query.data?.page?.totalPages ?? 0;

  const select = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus-visible:outline-2 focus-visible:outline-blue-500';

  return (
    <section aria-labelledby="contacts-title" className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm">
      <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <h2 id="contacts-title" className="text-base font-bold text-gray-900">
          Liste des contacts <span className="font-normal text-gray-500">({formatNumber(total)})</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          <label className="relative">
            <span className="sr-only">Rechercher</span>
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Nom, e-mail, numéro, commande"
              className="w-64 rounded-lg border border-gray-300 py-2 pl-8 pr-3 text-sm focus-visible:outline-2 focus-visible:outline-blue-500"
            />
          </label>
          <select aria-label="Canal" value={filters.channel ?? ''} onChange={(e) => onFiltersChange({ ...filters, channel: e.target.value || null })} className={select}>
            <option value="">Tous les canaux</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="EMAIL">E-mail</option>
          </select>
          <select aria-label="Statut" value={filters.status ?? ''} onChange={(e) => onFiltersChange({ ...filters, status: e.target.value || null })} className={select}>
            <option value="">Tous les statuts</option>
            <option value="SUBSCRIBED">Abonnés</option>
            <option value="PENDING">En attente</option>
            <option value="UNSUBSCRIBED">Désabonnés</option>
          </select>
          <label className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800">
            <input
              type="checkbox"
              checked={Boolean(filters.phoneEdited)}
              onChange={(e) => onFiltersChange({ ...filters, phoneEdited: e.target.checked || null })}
            />
            Numéros modifiés
          </label>
        </div>
      </div>

      {query.isError ? (
        <p className="p-5 text-sm text-rose-800">
          La liste n’a pas pu être chargée.{' '}
          <button type="button" onClick={() => query.refetch()} className="font-semibold underline">
            Réessayer
          </button>
        </p>
      ) : query.isLoading ? (
        <div className="space-y-2 p-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 rounded bg-gray-100 animate-pulse" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="p-6 text-center text-sm text-gray-500">
          Aucun contact avec ces filtres. Les inscriptions arrivent depuis la page merci après chaque commande.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600">
              <tr>
                <th scope="col" className="w-8 px-3 py-2"><span className="sr-only">Détail</span></th>
                <th scope="col" className="px-3 py-2">Contact</th>
                <th scope="col" className="px-3 py-2">Statut</th>
                <th scope="col" className="px-3 py-2">Accord</th>
                <th scope="col" className="px-3 py-2">Commande</th>
                <th scope="col" className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((c) => {
                const open = openId === c.id;
                const name = [c.firstName, c.lastName].filter(Boolean).join(' ');
                return (
                  <FragmentRow key={c.id}>
                    <tr className="align-top">
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => setOpenId(open ? null : c.id)}
                          aria-expanded={open}
                          aria-label={open ? 'Masquer le journal' : 'Voir le journal de l’accord'}
                          className="rounded p-1 text-gray-400 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-blue-500"
                        >
                          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-gray-900">{c.channel === 'WHATSAPP' ? formatPhone(c.address) : c.address}</p>
                        <p className="text-xs text-gray-500">
                          {CHANNEL_LABEL[c.channel]}
                          {name ? `, ${name}` : ''}
                          {c.phoneEdited ? ', numéro modifié par le client' : ''}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${STATUS_CLASS[c.status]}`}>{STATUS_LABEL[c.status]}</span>
                      </td>
                      <td className="px-3 py-3 text-xs text-gray-600">
                        <p>{formatDateTime(c.consentedAt)}</p>
                        <p className="text-gray-400">
                          {SOURCE_LABEL[c.source] ?? c.source}, texte {c.consentTextVersion}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-xs text-gray-700">{c.orderUniqueId ?? '–'}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {c.channel === 'WHATSAPP' && c.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => mutation.mutate({ id: c.id, action: 'CONFIRM_WHATSAPP' })}
                            disabled={mutation.isPending}
                            className="mr-2 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                          >
                            Confirmer le numéro
                          </button>
                        )}
                        {c.status !== 'UNSUBSCRIBED' && (
                          <button
                            type="button"
                            onClick={() => unsubscribe(c)}
                            disabled={mutation.isPending}
                            className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                          >
                            Désabonner
                          </button>
                        )}
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-gray-50/60">
                        <td />
                        <td colSpan={5} className="px-3 pb-4 pt-1">
                          <Journal contactId={c.id} />
                        </td>
                      </tr>
                    )}
                  </FragmentRow>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-sm">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-gray-300 px-3 py-1.5 disabled:opacity-40">
            Précédent
          </button>
          <span className="text-gray-600">
            Page {page + 1} sur {totalPages}
          </span>
          <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-gray-300 px-3 py-1.5 disabled:opacity-40">
            Suivant
          </button>
        </div>
      )}
    </section>
  );
};

const FragmentRow = ({ children }) => <>{children}</>;

export default ContactsList;
