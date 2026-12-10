import { useQuery } from '@tanstack/react-query';

import { fetchStyleDetail } from '@/api/wip';

export const useStyleDetail = (
  style: string | undefined,
  wo: string | undefined,
) =>
  useQuery({
    queryKey: ['wip-style', style, wo],
    queryFn: () => fetchStyleDetail(style as string, wo),
    enabled: Boolean(style && wo),
    retry: 1,
  });