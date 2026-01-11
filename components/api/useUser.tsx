import { useEffect, useState } from 'react';
import { User } from '../../types.ts';

const BASE_URL = 'http://localhost:3001/api/users';

export const useUsers = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // FETCH USERS
  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await fetch(BASE_URL);

      if (!res.ok) {
        throw new Error('Failed to fetch users');
      }

      const data = await res.json();
      setUsers(data);
    } catch (err: any) {
      setError(err.message ?? 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  // CREATE USER
  const createUser = async (payload: User & { password: string }) => {
    const res = await fetch(BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error('Failed to create user');
    }

    const newUser = await res.json();
    setUsers(prev => [newUser, ...prev]);
    return newUser;
  };

  // UPDATE USER
  const updateUser = async (payload: User) => {
    const res = await fetch(`${BASE_URL}/${payload.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error('Failed to update user');
    }

    const updated = await res.json();
    setUsers(prev =>
      prev.map(u => (u.id === updated.id ? updated : u))
    );
    return updated;
  };

  // INITIAL LOAD
  useEffect(() => {
    fetchUsers();
  }, []);

  return {
    users, loading, error, refetch: fetchUsers, createUser, updateUser,
  };
};
