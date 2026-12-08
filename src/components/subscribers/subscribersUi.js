export const CHANNEL_LABEL = { EMAIL: 'E-mail', WHATSAPP: 'WhatsApp' };

export const STATUS_LABEL = {
  SUBSCRIBED: 'Abonné',
  PENDING: 'En attente',
  UNSUBSCRIBED: 'Désabonné',
};

export const STATUS_CLASS = {
  SUBSCRIBED: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-200',
  UNSUBSCRIBED: 'bg-gray-100 text-gray-600 ring-gray-200',
};

export const SOURCE_LABEL = {
  THANK_YOU: 'Page merci',
  REPERMISSION: 'E-mail aux anciens clients',
  TOOL_IMPORT: 'Import outil d’envoi',
  EMAIL_LINK: 'Lien d’un e-mail',
  ADMIN: 'Admin',
};

export const EVENT_LABEL = {
  REQUESTED: 'Demande',
  CONFIRMED: 'Confirmation',
  SUBSCRIBED: 'Inscription',
  UNSUBSCRIBED: 'Désinscription',
  ADMIN_CHANGE: 'Changement admin',
};

export const formatNumber = (n) => (n == null ? '–' : Number(n).toLocaleString('fr-FR'));

/** "+213550123456" → "0550 12 34 56" */
export const formatPhone = (address) => {
  const digits = String(address || '').replace(/\D/g, '');
  if (digits.length < 9) return address;
  const local = `0${digits.slice(-9)}`;
  return `${local.slice(0, 4)} ${local.slice(4, 6)} ${local.slice(6, 8)} ${local.slice(8)}`;
};

export const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '–';
