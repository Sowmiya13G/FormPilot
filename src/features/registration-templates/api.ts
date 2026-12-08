import { apiRequest } from '@/lib/api/client';
import { IRegistrationTemplate } from '@/types';

export async function fetchTemplates(): Promise<IRegistrationTemplate[]> {
  const data = await apiRequest<{ success: boolean; data: IRegistrationTemplate[] }>('/api/templates');
  if (!data.success || !Array.isArray(data.data)) {
    throw new Error('Failed to fetch templates');
  }
  return data.data;
}

export async function setTemplatePublished(id: string, action: 'publish' | 'unpublish'): Promise<void> {
  await apiRequest(`/api/templates/${id}/${action}`, { method: 'POST' });
}

export async function archiveTemplate(id: string): Promise<void> {
  await apiRequest(`/api/templates/${id}`, { method: 'DELETE' });
}
