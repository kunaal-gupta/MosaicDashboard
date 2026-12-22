import { useEffect, useState } from 'react';
// @ts-ignore
import { User } from '../../types.ts';

const BASE_URL = '/api/users';
const authHeaders = () => {
  const token = localStorage.getItem('mozaic_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};
const buildFormData = (payload: any) => {
  const fd = new FormData();

  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null) return;

    // 🚫 never send these
    if (key === 'id' || key === 'imageUrl') return;

    // ✅ only append File for profilePhoto
    if (key === 'profilePhoto' || key === 'companyBanner') {
      if (value instanceof File) {
        fd.append(key, value);
      }
      return;
    }

    fd.append(key, String(value));
  });

  return fd;
};


export const useUsers = (enabled = true) => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const normalizeProfilePhoto = (photo?: string | null) => {
    if (!photo) return null;
    if (photo.startsWith('http://') || photo.startsWith('https://')) {
      return photo;
    }
    return `${window.location.origin}${photo}`;
  };

  const normalizeUser = (user: User) => ({
    ...user,
    profilePhoto: normalizeProfilePhoto(user.profilePhoto),
    companyBanner: normalizeProfilePhoto(user.companyBanner)
  });

  const fetchUsers = async () => {
    if (!enabled) { setUsers([]); setError(null); setLoading(false); return; }
    try {
      setLoading(true);
      const res = await fetch(BASE_URL, { headers: authHeaders() });
      if (!res.ok) throw new Error('Failed to fetch users');
      const data = await res.json();
      setUsers(data.map((user: User) => normalizeUser(user)));
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [enabled]);

const createUser = async (payload: User) => {
  const formData = new FormData();

  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      if (key === 'id') return;
      if (value instanceof File) {
        formData.append(key, value);
      } else if (key === 'profilePhoto' && value === '') {
        return;
      } else if (key === 'companyBanner' && value === '') {
        return;
      } else {
        formData.append(key, String(value));
      }
    }
  });

  const res = await fetch(BASE_URL, {
    method: 'POST',
    headers: authHeaders(),
    body: formData, // ❌ NO headers
  });

  const data = await res.json();
  if (!res.ok) throw data;

  const normalized = normalizeUser(data);
  setUsers(prev => [normalized, ...prev]);
  return normalized;
};


 const updateUser = async (payload: User) => {
  const formData = new FormData();

  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      if (key === 'id') return;
      if (value instanceof File) {
        formData.append(key, value);
      } else if (key === 'profilePhoto' && value === '') {
        return;
      } else if (key === 'companyBanner' && value === '') {
        return;
      } else {
        formData.append(key, String(value));
      }
    }
  });

  const res = await fetch(enabled ? `${BASE_URL}/${payload.id}` : `${BASE_URL}/self/profile`, {
    method: 'PUT',
    headers: authHeaders(),
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) throw data;

  setUsers(prev =>
    prev.map(u => (u.id === data.id ? normalizeUser(data) : u))
  );

  return normalizeUser(data);
};


const deleteUser = async (id: string) => {
  const res = await fetch(`${BASE_URL}/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });

  if (!res.ok) {
    const data = await res.json();
    throw data;
  }

  setUsers(prev => prev.filter(u => u.id !== id));
};

  return { users, loading, error, refetch: fetchUsers, createUser, updateUser, deleteUser };
};
