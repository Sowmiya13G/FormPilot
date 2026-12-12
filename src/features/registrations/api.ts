import { apiRequest } from '@/lib/api/client';
import { IRegistration } from '@/types';

export interface RegistrationQuery {
  page: number;
  limit: number;
  search?: string;
  templateId?: string;
  eventName?: string;
  status?: string;
  sheetsSyncStatus?: string;
}

export interface RegistrationListResult {
  registrations: IRegistration[];
  total: number;
}

export async function fetchRegistrations(
  query: RegistrationQuery
): Promise<RegistrationListResult> {
  const params = new URLSearchParams();
  params.set('page', String(query.page));
  params.set('limit', String(query.limit));
  if (query.search) params.set('search', query.search);
  if (query.templateId) params.set('templateId', query.templateId);
  if (query.eventName) params.set('eventName', query.eventName);
  if (query.status) params.set('status', query.status);
  if (query.sheetsSyncStatus) params.set('sheetsSyncStatus', query.sheetsSyncStatus);

  const data = await apiRequest<{
    registrations?: IRegistration[];
    pagination?: { total?: number };
  }>(`/api/registrations?${params.toString()}`);

  return {
    registrations: data.registrations || [],
    total: data.pagination?.total || 0,
  };
}
