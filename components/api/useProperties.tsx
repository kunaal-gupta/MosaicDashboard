import { useEffect, useState } from 'react';

export type PropertyPayload = {
  community: string;
  address: string;
  propertyBuilder?: string;
  buildingType?: string;
  propertyStyle?: string;
  beds?: number | null;
  baths?: number | null;
  size?: number | null;
  status?: string;
  listPrice?: number | null;
  soldPrice?: number | null;
  soldDate?: string | null;
  dom?: number | null;
  mlsNumber?: string;
  mlsSource?: string;
};

export type PropertyRecord = PropertyPayload & {
  id: string;
  lastTransactionId?: string | null;
  lastTransactionStatus?: string | null;
  lastTransactionUpdate?: string | null;
};

const BASE_URL = 'api/properties';

export const useProperties = () => {
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProperties = async () => {
    try {
      setLoading(true);
      const res = await fetch(BASE_URL);
      if (!res.ok) throw new Error('Failed to fetch properties');
      const data = await res.json();
      setProperties(data);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties();
  }, []);

  const createProperty = async (payload: PropertyPayload) => {
    const res = await fetch(BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw data;
    setProperties(prev => [data, ...prev]);
    return data as PropertyRecord;
  };

  const updateProperty = async (id: string, payload: PropertyPayload) => {
    const res = await fetch(`${BASE_URL}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw data;
    setProperties(prev => prev.map(item => (item.id === data.id ? data : item)));
    return data as PropertyRecord;
  };

  const deleteProperty = async (id: string) => {
    const res = await fetch(`${BASE_URL}/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json();
      throw data;
    }
    setProperties(prev => prev.filter(item => item.id !== id));
  };

  return {
    properties,
    loading,
    error,
    refetch: fetchProperties,
    createProperty,
    updateProperty,
    deleteProperty
  };
};
