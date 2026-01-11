import { useEffect, useState } from 'react';
import { User } from '../../types.ts';

const BASE_URL = 'http://localhost:3001/api/users';

export const useUsers = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
  fetchUsers();
}, []);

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
    setError(null); // ✅ clear previous error on success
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

  const data = await res.json();

  if (!res.ok) {
    // 🔑 THROW FULL ERROR OBJECT
    throw {
      status: res.status,
      code: data.code,
      message: data.message || 'Failed to create user',
    };
  }

  setUsers(prev => [data, ...prev]);
  return data;
};


  // UPDATE USER
    const updateUser = async (payload: User) => {
      const res = await fetch(`${BASE_URL}/${payload.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Failed to update user');
      }

      setUsers(prev =>
        prev.map(u => (u.id === data.id ? data : u))
      );

      return data;
    };

    return {
  users,
  loading,
  error,
  refetch: fetchUsers,
  createUser,
  updateUser,
};
};
