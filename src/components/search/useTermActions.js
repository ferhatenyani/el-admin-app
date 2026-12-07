import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as searchAnalyticsApi from '../../services/searchAnalyticsApi';
import { getApiErrorMessage } from '../../utils/apiErrors';
import { STATUS } from './searchUi';

/**
 * Everything the admin can do to a search term, with a toast and an « Annuler » for each change.
 * @param showToast the page's useToast().showToast
 */
export const useTermActions = (showToast) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: ['search-logs'] }), [queryClient]);

  const fail = useCallback(
    (err, title) => showToast({ type: 'error', title, message: getApiErrorMessage(err, 'Une erreur est survenue') }),
    [showToast]
  );

  const statusMutation = useMutation({
    mutationFn: searchAnalyticsApi.updateTermStatus,
    onSettled: refresh,
  });

  const synonymMutation = useMutation({
    mutationFn: searchAnalyticsApi.createSynonym,
    onSettled: refresh,
  });

  /** previous: the status before this change, restored by « Annuler » */
  const setStatus = useCallback(
    async (term, status, { previous = 'NEW', note, silent = false } = {}) => {
      try {
        await statusMutation.mutateAsync({ term, status, note });
        if (silent) return;
        showToast({
          type: 'success',
          title: `Classé « ${STATUS[status].label} »`,
          message: `« ${term} »`,
          action: {
            label: 'Annuler',
            onClick: () =>
              statusMutation.mutate({ term, status: previous }, { onError: (err) => fail(err, "Impossible d'annuler") }),
          },
        });
      } catch (err) {
        fail(err, 'Impossible de changer le statut');
      }
    },
    [statusMutation, showToast, fail]
  );

  const setManyStatus = useCallback(
    async (terms, status) => {
      try {
        await Promise.all(terms.map((term) => searchAnalyticsApi.updateTermStatus({ term, status })));
        refresh();
        showToast({
          type: 'success',
          title: `${terms.length} recherches classées « ${STATUS[status].label} »`,
          message: '',
          action: {
            label: 'Annuler',
            onClick: async () => {
              try {
                await Promise.all(terms.map((term) => searchAnalyticsApi.updateTermStatus({ term, status: 'NEW' })));
              } catch (err) {
                fail(err, "Impossible d'annuler");
              }
              refresh();
            },
          },
        });
      } catch (err) {
        refresh();
        fail(err, 'Impossible de classer ces recherches');
      }
    },
    [refresh, showToast, fail]
  );

  const addSynonym = useCallback(
    async (term, target) => {
      try {
        const created = await synonymMutation.mutateAsync({ term, target });
        showToast({
          type: 'success',
          title: 'Synonyme ajouté',
          message: `Chercher « ${term} » trouvera désormais « ${created.target} ».`,
          action: {
            label: 'Annuler',
            onClick: async () => {
              try {
                await searchAnalyticsApi.deleteSynonym(created.id);
                await searchAnalyticsApi.updateTermStatus({ term, status: 'NEW' });
              } catch (err) {
                fail(err, "Impossible d'annuler");
              }
              refresh();
            },
          },
        });
        return created;
      } catch (err) {
        fail(err, "Impossible d'ajouter le synonyme");
        return null;
      }
    },
    [synonymMutation, showToast, fail, refresh]
  );

  const removeSynonym = useCallback(
    async (synonym) => {
      try {
        await searchAnalyticsApi.deleteSynonym(synonym.id);
        refresh();
        showToast({ type: 'success', title: 'Synonyme supprimé', message: `« ${synonym.term} » ne redirige plus.` });
      } catch (err) {
        fail(err, 'Impossible de supprimer le synonyme');
      }
    },
    [refresh, showToast, fail]
  );

  /** Opens the book form pre-filled with the searched title; nothing is created until the form is saved. */
  const createBook = useCallback(
    (term) => navigate(`/admin/books?create=1&title=${encodeURIComponent(term)}`),
    [navigate]
  );

  return { setStatus, setManyStatus, addSynonym, removeSynonym, createBook, isBusy: statusMutation.isPending || synonymMutation.isPending };
};
