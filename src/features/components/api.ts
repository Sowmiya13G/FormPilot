import { apiRequest } from '@/lib/api/client';
import { IComponent } from '@/types';

export async function fetchComponents(): Promise<IComponent[]> {
  const data = await apiRequest<{ success: boolean; data: IComponent[] }>('/api/components');
  if (!data.success || !Array.isArray(data.data)) {
    throw new Error('Failed to fetch components');
  }
  return data.data;
}

export async function setComponentActive(id: string, active: boolean): Promise<void> {
  await apiRequest(`/api/components/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ active }),
  });
}

export async function duplicateComponent(component: IComponent): Promise<string> {
  const key = `${component.key}_copy_${Date.now().toString(36).slice(-4)}`;
  const label = `${component.label} (Copy)`;

  await apiRequest('/api/components', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...component,
      _id: undefined,
      key,
      label,
    }),
  });

  return label;
}
