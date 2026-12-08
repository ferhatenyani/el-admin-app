import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getOverview } from '../services/newsletterApi';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/common/Toast';
import SubscribersOverview from '../components/subscribers/SubscribersOverview';
import ExportsPanel from '../components/subscribers/ExportsPanel';
import ContactsList from '../components/subscribers/ContactsList';

/**
 * Abonnés: customers who agreed to receive new releases (WhatsApp, e-mail), with the proof of
 * each agreement, and the files to load into Brevo or Klaviyo.
 */
const Subscribers = () => {
  const { toasts, showToast, removeToast } = useToast();
  const [filters, setFilters] = useState({ channel: null, status: null, search: '', phoneEdited: null });

  const overview = useQuery({
    queryKey: ['newsletter', 'overview'],
    queryFn: ({ signal }) => getOverview(signal),
  });

  const showPendingNumbers = () => {
    setFilters({ channel: 'WHATSAPP', status: 'PENDING', search: '', phoneEdited: null });
    document.getElementById('contacts-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="p-2 sm:p-4 md:p-6 space-y-4 sm:space-y-6">
      <ToastContainer toasts={toasts} onClose={removeToast} />

      <header>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Abonnés</h1>
        <p className="mt-1 text-sm text-gray-600 max-w-3xl">
          Les clients qui ont accepté de recevoir vos nouveautés à prix réduit, sur WhatsApp ou par e-mail. Chaque accord est
          prouvé : date, page, texte affiché et commande.
        </p>
      </header>

      {overview.isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          Les chiffres n’ont pas pu être chargés.{' '}
          <button type="button" onClick={() => overview.refetch()} className="font-semibold underline">
            Réessayer
          </button>
        </div>
      ) : (
        <SubscribersOverview overview={overview.data} loading={overview.isLoading} onShowPendingNumbers={showPendingNumbers} />
      )}

      <ContactsList key={JSON.stringify([filters.channel, filters.status, filters.phoneEdited])} showToast={showToast} filters={filters} onFiltersChange={setFilters} />

      <ExportsPanel showToast={showToast} onImported={() => overview.refetch()} />
    </div>
  );
};

export default Subscribers;
