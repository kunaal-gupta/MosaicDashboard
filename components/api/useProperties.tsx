import { useEffect, useState } from 'react';

export type PropertyPayload = {
  propertyId?: string;
  community: string;
  address: string;
  propertyBuilder?: string;
  yearBuilt?: number | null;
  propertyClass?: string;
  buildingType?: string;
  propertyStyle?: string;
  model?: string;
  blockLot?: string;
  legalPlan?: string;
  occupancy?: string;
  condoFees?: number | null;
  cDom?: number | null;
  dom?: number | null;
  flooring?: string;
  interiors?: string;
  appliancesIncluded?: boolean | null;
  jrHighSchool?: string;
  srHighSchool?: string;
  garageType?: string;
  beds?: number | null;
  baths?: number | null;
  size?: number | null;
  floors?: number | null;
  basement?: string;
  basementDevelopment?: string;
  separateEntrance?: boolean | null;
  possession?: string;
  possessionBuildbase?: string | null;
  landscaped?: string;
  denLevel?: string;
  zeroLotLine?: boolean | null;
  floorPlanUrl?: string;
  addedDate?: string | null;
  isOurInventory?: boolean | null;
};

export type PropertyRecord = PropertyPayload & {
  id: string;
  isHidden?: boolean;
  lastTransactionId?: string | null;
  lastTransactionStatus?: string | null;
  lastTransactionUpdate?: string | null;
};

const BASE_URL = '/api/properties';
const authHeaders = (): Record<string, string> => {
  const token = localStorage.getItem('mozaic_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const useProperties = (includeHiddenForAdmin = false, enabled = true) => {
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProperties = async () => {
    if (!enabled) { setProperties([]); setError(null); setLoading(false); return; }
    try {
      setLoading(true);
      const res = await fetch(includeHiddenForAdmin ? '/api/admin-data/properties' : BASE_URL, { headers: authHeaders() });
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
  }, [includeHiddenForAdmin, enabled]);

  const createProperty = async (payload: PropertyPayload) => {
    const res = await fetch(BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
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
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw data;
    setProperties(prev => prev.map(item => (item.id === data.id ? data : item)));
    return data as PropertyRecord;
  };

  const deleteProperty = async (id: string) => {
    const res = await fetch(`${BASE_URL}/${id}`, { method: 'DELETE', headers: authHeaders() });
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
