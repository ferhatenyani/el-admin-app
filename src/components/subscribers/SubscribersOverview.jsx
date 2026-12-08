import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import HelpTip from '../search/HelpTip';
import { formatNumber } from './subscribersUi';

const Card = ({ title, value, sentence, help, loading, onClick, actionLabel }) => (
  <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-5 flex flex-col gap-2">
    <div className="flex items-center gap-1.5">
      <h3 className="text-sm font-medium text-gray-600">{title}</h3>
      {help && <HelpTip>{help}</HelpTip>}
    </div>
    {loading ? (
      <div className="h-8 w-20 rounded bg-gray-100 animate-pulse" />
    ) : (
      <p className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">{formatNumber(value)}</p>
    )}
    <p className="text-xs text-gray-500 leading-relaxed">{sentence}</p>
    {onClick && !loading && value > 0 && (
      <button type="button" onClick={onClick} className="self-start text-xs font-semibold text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-blue-500">
        {actionLabel}
      </button>
    )}
  </div>
);

const weekLabel = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

/** The figures that matter for the newsletter, and the new subscriptions per week. */
const SubscribersOverview = ({ overview, loading, onShowPendingNumbers }) => {
  const email = overview?.email;
  const whatsapp = overview?.whatsapp;
  const weeks = (overview?.weeks ?? []).map((w) => ({ ...w, label: weekLabel(w.weekStart) }));
  const hasSignups = weeks.some((w) => w.email + w.whatsapp > 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <Card
          title="Abonnés WhatsApp"
          loading={loading}
          value={whatsapp?.subscribed}
          sentence="Clients qui ont cliqué « Oui » sur la page merci. Ce sont eux qui reçoivent vos nouveautés sur WhatsApp."
        />
        <Card
          title="Abonnés e-mail confirmés"
          loading={loading}
          value={email?.subscribed}
          sentence={`${formatNumber(email?.pending ?? 0)} attendent encore de cliquer le lien de confirmation reçu par e-mail.`}
          help="Une adresse ne compte qu’après le clic dans l’e-mail de confirmation : c’est la preuve qu’elle appartient bien au client."
        />
        <Card
          title="Numéros à confirmer"
          loading={loading}
          value={whatsapp?.pending}
          sentence="Le client a donné un autre numéro que celui de sa commande. Confirmez-le pendant l’appel de confirmation."
          onClick={onShowPendingNumbers}
          actionLabel="Voir les numéros"
        />
        <Card
          title="Anciens clients à solliciter"
          loading={loading}
          value={overview?.pastCustomersToAsk}
          sentence="E-mails de clients qui n’ont jamais répondu. Un seul e-mail leur demande s’ils veulent les nouveautés."
          help="Ce sont les e-mails des commandes et des comptes qui ne sont pas encore dans la liste, quel que soit leur statut. Un client désabonné n’y est jamais."
        />
      </div>

      <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-5">
        <h3 className="text-sm font-medium text-gray-600">Nouvelles inscriptions par semaine</h3>
        {loading ? (
          <div className="mt-4 h-48 rounded bg-gray-100 animate-pulse" />
        ) : hasSignups ? (
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeks} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f3" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6b7280' }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6b7280' }} tickLine={false} axisLine={false} />
                <Tooltip labelFormatter={(l) => `Semaine du ${l}`} formatter={(v, n) => [formatNumber(v), n]} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="whatsapp" name="WhatsApp" stackId="a" fill="#1f4d3a" radius={[0, 0, 0, 0]} />
                <Bar dataKey="email" name="E-mail" stackId="a" fill="#b58929" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mt-3 text-sm text-gray-500">
            Aucune inscription pour l’instant. Elles apparaîtront ici dès que des clients diront « Oui » sur la page merci.
          </p>
        )}
      </div>
    </div>
  );
};

export default SubscribersOverview;
