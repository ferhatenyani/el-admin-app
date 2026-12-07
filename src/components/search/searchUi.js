// Shared wording, colours and formatters of the Recherches page.

export const PERIOD_OPTIONS = [
  { days: 0, label: "Aujourd'hui" },
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
  { days: 90, label: '90 jours' },
];

export const periodPhrase = (days) =>
  days === 0 ? "aujourd'hui" : `sur les ${days} derniers jours`;

export const previousPhrase = (days) => (days === 0 ? 'hier' : `les ${days} jours précédents`);

export const STATUS = {
  NEW: { label: 'À traiter', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  TO_ORDER: { label: 'À commander', className: 'bg-violet-50 text-violet-700 border-violet-200' },
  HANDLED: { label: 'Traité', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  IGNORED: { label: 'Ignoré', className: 'bg-gray-100 text-gray-600 border-gray-200' },
};

export const DIAGNOSIS = {
  TYPO: {
    title: 'Fautes de frappe',
    hint: 'Le livre existe, mais le client l’a mal écrit. Un synonyme suffit pour qu’il le trouve.',
    dot: 'bg-amber-500',
    tone: 'amber',
  },
  MISSING: {
    title: 'Livres absents du catalogue',
    hint: 'Rien d’approchant dans le catalogue. À ajouter si la demande vous paraît sérieuse.',
    dot: 'bg-rose-500',
    tone: 'rose',
  },
  NOISE: {
    title: 'Recherches isolées ou illisibles',
    hint: 'Trop courtes, sans lettres, ou tapées une seule fois. Rarement utiles.',
    dot: 'bg-gray-400',
    tone: 'gray',
  },
};

export const formatNumber = (n) => Number(n || 0).toLocaleString('fr-FR');

export const formatPercent = (n, digits = 0) =>
  `${Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: digits })} %`;

/** "il y a 5 min", "il y a 3 h", "hier", "il y a 4 j", then a date */
export const formatRelative = (iso) => {
  if (!iso) return '—';
  const diffMin = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return "à l'instant";
  if (diffMin < 60) return `il y a ${diffMin} min`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `il y a ${diffH} h`;
  const diffD = Math.round(diffH / 24);
  if (diffD === 1) return 'hier';
  if (diffD < 30) return `il y a ${diffD} j`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDayLabel = (isoDate) =>
  new Date(`${isoDate}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

export const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';

export const plural = (n, one, many) => `${formatNumber(n)} ${n > 1 ? many : one}`;

/**
 * Delta badge content. `kind`: 'pct' (relative change) or 'pts' (difference in points).
 * `goodWhenUp` decides the colour: a rise is green for searches, red for unmet demand.
 */
export const describeDelta = (delta, { kind = 'pct', goodWhenUp = true } = {}) => {
  if (delta === null || delta === undefined) return null;
  const rounded = Math.round(delta * 10) / 10;
  if (rounded === 0) return { text: 'stable', className: 'text-gray-500', arrow: '' };
  const up = rounded > 0;
  const good = up === goodWhenUp;
  const value = Math.abs(rounded).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return {
    arrow: up ? '▲' : '▼',
    text: kind === 'pts' ? `${value} pt${Math.abs(rounded) >= 2 ? 's' : ''}` : `${value} %`,
    className: good ? 'text-emerald-600' : 'text-rose-600',
  };
};
