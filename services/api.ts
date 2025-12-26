import { Community, InventoryItem, SalesItem, User } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

const request = async <T>(path: string, options?: RequestInit): Promise<T> => {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Request failed');
  }
  return response.json() as Promise<T>;
};

export const fetchCommunities = () => request<Community[]>('/api/communities');

export const fetchInventory = () => request<InventoryItem[]>('/api/inventory');

export const fetchSales = () => request<SalesItem[]>('/api/sales');

export const fetchUsers = () => request<User[]>('/api/users');

export const loginUser = (email: string, password: string) =>
  request<User>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

export const createUser = (user: User) =>
  request<User>('/api/users', {
    method: 'POST',
    body: JSON.stringify(user),
  });

export const updateUser = (user: User) =>
  request<User>(`/api/users/${user.id}`, {
    method: 'PUT',
    body: JSON.stringify(user),
  });
