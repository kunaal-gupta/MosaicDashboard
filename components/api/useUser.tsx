import { useEffect, useState } from 'react';
import { User } from '../../types.ts';

const BASE_URL = 'http://localhost:3001/api/users';
const buildFormData = (payload: any) => {
  const fd = new FormData();

  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      fd.append(key, value as any);
    }
  });

  return fd;
};

export const useUsers = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await fetch(BASE_URL);
      if (!res.ok) throw new Error('Failed to fetch users');
      const data = await res.json();
      setUsers(data);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const createUser = async (payload: User & { password: string }) => {
    const res = await fetch(BASE_URL, {
      method: 'POST',
      body: buildFormData(payload),
    });

    const data = await res.json();
    if (!res.ok) throw data;

    setUsers(prev => [data, ...prev]);
    return data;
  };

  const updateUser = async (payload: User) => {
    const res = await fetch(`${BASE_URL}/${payload.id}`, {
      method: 'PUT',
      body: buildFormData(payload),
    });

    const data = await res.json();
    if (!res.ok) throw data;

    setUsers(prev => prev.map(u => (u.id === data.id ? data : u)));
    return data;
  };

  return { users, loading, error, refetch: fetchUsers, createUser, updateUser };
};
