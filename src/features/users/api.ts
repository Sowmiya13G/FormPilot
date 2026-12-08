import { apiRequest } from '@/lib/api/client';
import { IUser } from '@/types';

export async function fetchUsers(): Promise<IUser[]> {
  const data = await apiRequest<{ success: boolean; data: IUser[] }>('/api/users');
  if (!data.success || !Array.isArray(data.data)) {
    throw new Error('Failed to fetch users');
  }
  return data.data;
}

export async function setUserActive(id: string, active: boolean): Promise<void> {
  await apiRequest(`/api/users/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ active }),
  });
}

export async function deleteUser(id: string): Promise<void> {
  await apiRequest(`/api/users/${id}`, { method: 'DELETE' });
}
