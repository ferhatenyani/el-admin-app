import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { downloadExport, importUnsubscribed } from '../../services/newsletterApi';
import { getApiErrorMessage } from '../../utils/apiErrors';

const EXPORTS = [
  {
    kind: 'email',
    title: 'Abonnés e-mail, pour Brevo ou Klaviyo',
    text: 'Adresses confirmées, avec prénom, nom, date et source de l’accord. Importez ce fichier comme liste de contacts.',
  },
  {
    kind: 'whatsapp',
    title: 'Abonnés WhatsApp',
    text: 'Numéros qui ont dit oui, avec prénom et commande. Les numéros à confirmer n’y sont pas.',
  },
  {
    kind: 'unsubscribed',
    title: 'Désabonnés (liste de suppression)',
    text: 'À importer dans l’outil d’envoi comme liste de suppression, pour ne jamais réécrire à ces personnes.',
  },
  {
    kind: 'repermission',
    title: 'Anciens clients à solliciter',
    text: 'Chaque ligne a un lien personnel « Je m’abonne », valable 60 jours. Envoyez-leur un seul e-mail depuis Brevo ou Klaviyo avec ce lien : seuls ceux qui cliquent deviennent abonnés.',
  },
];

/** Files for the sending tools, and the import that keeps unsubscriptions in sync. */
const ExportsPanel = ({ showToast, onImported }) => {
  const [busy, setBusy] = useState(null);
  const fileRef = useRef(null);

  const download = async (kind) => {
    setBusy(kind);
    try {
      await downloadExport(kind);
    } catch {
      showToast({ type: 'error', title: 'Export impossible', message: 'Le fichier n’a pas pu être généré. Réessayez.' });
    } finally {
      setBusy(null);
    }
  };

  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy('import');
    try {
      const r = await importUnsubscribed(file);
      showToast({
        type: 'success',
        title: 'Désinscriptions importées',
        message: `${r.read} adresses lues : ${r.unsubscribed} désabonnées maintenant, ${r.alreadyUnsubscribed} déjà désabonnées, ${r.unknown} inconnues de la liste.`,
      });
      onImported?.();
    } catch (err) {
      showToast({ type: 'error', title: 'Import impossible', message: getApiErrorMessage(err, 'Le fichier n’a pas pu être lu. Vérifiez qu’il contient une colonne « email ».') });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="exports-title" className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-5">
      <h2 id="exports-title" className="text-base font-bold text-gray-900">
        Fichiers pour vos envois
      </h2>
      <ul className="mt-3 divide-y divide-gray-100">
        {EXPORTS.map(({ kind, title, text }) => (
          <li key={kind} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900">{title}</p>
              <p className="text-xs text-gray-500 leading-relaxed">{text}</p>
            </div>
            <button
              type="button"
              onClick={() => download(kind)}
              disabled={busy !== null}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              <Download className="w-4 h-4" />
              {busy === kind ? 'Préparation…' : 'Télécharger'}
            </button>
          </li>
        ))}
        <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900">Importer les désabonnés de Brevo ou Klaviyo</p>
            <p className="text-xs text-gray-500 leading-relaxed">
              Les clients se désabonnent avec le lien de l’outil d’envoi. Importez ici son export des désabonnés (CSV) chaque semaine : ils sortent de vos listes.
            </p>
          </div>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={upload} aria-label="Fichier CSV des désabonnés" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy !== null}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-blue-500"
          >
            <Upload className="w-4 h-4" />
            {busy === 'import' ? 'Import…' : 'Importer un CSV'}
          </button>
        </li>
      </ul>
      <details className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600 leading-relaxed">
        <summary className="cursor-pointer font-semibold text-gray-700">Comment ça marche</summary>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>Brevo : Contacts → Importer des contacts → fichier CSV, séparateur « ; ». Klaviyo : Audience → Lists → Upload contacts.</li>
          <li>Un client qui répond STOP sur WhatsApp : retrouvez son numéro ci-dessous et cliquez « Désabonner ».</li>
          <li>Anciens clients : un seul e-mail, jamais de relance. Ceux qui ne cliquent pas ne recevront rien.</li>
          <li>On ne peut pas abonner un e-mail à la main : il faut toujours le clic du client.</li>
        </ul>
      </details>
    </section>
  );
};

export default ExportsPanel;
