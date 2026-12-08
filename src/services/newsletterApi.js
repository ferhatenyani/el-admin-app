import { createApiClient } from './apiClient';

const api = createApiClient();

/** GET /overview → { email: {subscribed,pending,unsubscribed}, whatsapp: {…}, pastCustomersToAsk, weeks: [{weekStart,email,whatsapp}] } */
export const getOverview = async (signal) => (await api.get('/api/admin/newsletter/overview', { signal })).data;

/** GET /contacts → Spring page { content, page: { totalElements, totalPages, number, size } } */
export const getContacts = async ({ channel, status, search, phoneEdited, page = 0, size = 20 }, signal) =>
  (
    await api.get('/api/admin/newsletter/contacts', {
      params: {
        channel: channel || undefined,
        status: status || undefined,
        search: search || undefined,
        phoneEdited: phoneEdited || undefined,
        page,
        size,
        sort: 'consentedAt,desc',
      },
      signal,
    })
  ).data;

/** GET /contacts/{id}/events → the consent journal of one contact (proof) */
export const getContactEvents = async (id, signal) => (await api.get(`/api/admin/newsletter/contacts/${id}/events`, { signal })).data;

/** action: 'UNSUBSCRIBE' | 'CONFIRM_WHATSAPP' */
export const changeContactStatus = async (id, action) => (await api.put(`/api/admin/newsletter/contacts/${id}/status`, { action })).data;

const EXPORTS = {
  email: { path: 'email.csv', name: 'abonnes-email' },
  whatsapp: { path: 'whatsapp.csv', name: 'abonnes-whatsapp' },
  unsubscribed: { path: 'unsubscribed.csv', name: 'desabonnes' },
  repermission: { path: 'repermission.csv', name: 'anciens-clients-a-solliciter' },
};

/** Downloads one export: 'email' | 'whatsapp' | 'unsubscribed' | 'repermission'. */
export const downloadExport = async (kind) => {
  const { path, name } = EXPORTS[kind];
  const response = await api.get(`/api/admin/newsletter/export/${path}`, { responseType: 'blob' });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Uploads the unsubscribed export of Brevo/Klaviyo → { read, unsubscribed, alreadyUnsubscribed, unknown } */
export const importUnsubscribed = async (file) => {
  const form = new FormData();
  form.append('file', file);
  return (await api.post('/api/admin/newsletter/import/unsubscribed', form)).data;
};
