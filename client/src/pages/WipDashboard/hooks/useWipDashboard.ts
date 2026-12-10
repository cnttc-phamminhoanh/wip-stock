import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchWipLots, fetchWipSummary, saveRemark } from '@/api/wip';
import type { WipLotsResponse } from '@/types/api';

export const useWipSummary = (audit: boolean) =>
  useQuery({
    queryKey: ['wip-summary', audit],
    queryFn: () => fetchWipSummary(audit),
    retry: 1,
  });

export const useWipLots = (params: { level?: number; q?: string; audit: boolean }) =>
  useQuery({
    queryKey: ['wip-lots', params.level ?? 'all', params.q ?? '', params.audit],
    queryFn: () => fetchWipLots(params),
    retry: 1,
    placeholderData: keepPreviousData,
  });

export const useSaveRemark = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      stockId: number | null;
      wo: string;
      process: string;
      remark: string;
      user: string;
    }) => saveRemark(input.wo, input.process, input.remark, input.user),

    retry: false,

    onSuccess: (saved) => {
      queryClient.setQueriesData<WipLotsResponse>({ queryKey: ['wip-lots'] }, old => old ? {
        ...old,
        rows: old.rows.map(row => row.wo === saved.wo && row.deptName === saved.process
          ? { ...row, remark: saved.remark, remarkBy: saved.remarkBy, remarkDate: saved.remarkDate }
          : row),
      } : old);
      // Detail refreshes in the background; it must not delay save confirmation.
      void queryClient.invalidateQueries({ queryKey: ['wip-style'] });
    },
  });
};
