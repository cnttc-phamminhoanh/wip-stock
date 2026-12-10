import type {
  UpdateRemarkResponse,
  WipLotsResponse,
  WipStyleDetail,
  WipSummary,
} from '@/types/api';

import { http } from './http';

export async function fetchWipSummary(audit: boolean): Promise<WipSummary> {
  const { data } = await http.get<WipSummary>('/wip/summary', {
    params: { audit: audit ? 'true' : 'false' },
  });
  return data;
}

export async function fetchWipLots(params: {
  level?: number;
  q?: string;
  audit?: boolean;
}): Promise<WipLotsResponse> {
  const query: Record<string, string> = {};
  if (params.level !== undefined) query.level = String(params.level);
  if (params.q) query.q = params.q;
  if (params.audit) query.audit = 'true';

  const { data } = await http.get<WipLotsResponse>('/wip/lots', { params: query });
  return data;
}

export async function fetchStyleDetail(
  style: string,
  wo?: string,
): Promise<WipStyleDetail> {
  const { data } = await http.get<WipStyleDetail>(
    `/wip/styles/${encodeURIComponent(style)}`,
    { params: { wo } }
  );
  return data;
}

export async function saveRemark(
  wo: string,
  process: string,
  remark: string,
  user: string,
): Promise<UpdateRemarkResponse> {
  const { data } = await http.patch<UpdateRemarkResponse>(
    '/wip/remark',
    { wo, process, remark, user }
  );
  return data;
}
