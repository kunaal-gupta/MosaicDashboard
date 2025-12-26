import { Community, InventoryItem, SalesItem, User } from './types';

export interface DashboardData {
  communities: Community[];
  inventory: Record<string, InventoryItem[]>;
  sales: Record<string, SalesItem[]>;
  users: User[];
  config: {
    terms: string[];
  };
}

const request = async <T>(path: string, options?: RequestInit): Promise<T> => {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {})
    },
    ...options,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || 'Request failed');
  }

  return response.json() as Promise<T>;
};

export const fetchDashboardData = () => request<DashboardData>('/api/dashboard');

export const createUser = (payload: User) => request<User>('/api/users', {
  method: 'POST',
  body: JSON.stringify(payload)
});

export const updateUser = (payload: User) => request<User>(`/api/users/${payload.id}`, {
  method: 'PUT',
  body: JSON.stringify(payload)
});
