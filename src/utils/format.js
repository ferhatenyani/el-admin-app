export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'DZA',
  }).format(amount);
};

export const formatDate = (date) => {
  return new Intl.DateTimeFormat('fr-FR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(date));
};

export const formatDateTime = (date) => {
  return new Intl.DateTimeFormat('fr-FR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
};

/**
 * Algerian phone number as it is dialled, in groups that are easy to read: +213781515630 → 0781 51 56 30.
 * Any other number is returned as it was entered.
 */
export const formatPhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  const local = digits.replace(/^(?:00)?213/, '').replace(/^0/, '');
  if (!/^\d{8,9}$/.test(local)) return phone || '';
  // Mobile: 0 + 9 digits. Landline: 0 + 8 digits, with a 3-digit area code (048 12 34 56)
  const head = local.length === 9 ? 3 : 2;
  return `0${local.slice(0, head)} ${local.slice(head).match(/\d{2}/g).join(' ')}`;
};
