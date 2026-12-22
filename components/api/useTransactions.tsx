import { useEffect, useState } from 'react';

export type TransactionPayload = {
  transactionId?: string;
  propertyId: string;
  status?: string;
  dom?: number | null;
  constructionStage?: number | string | null;
  mlsNumber?: string;
  mlsSource?: string;
  listPrice?: number | null;
  soldPrice?: number | null;
  soldDate?: string | null;
};

export type TransactionRecord = TransactionPayload & {
  id: string;
  updatedOn?: string | null;
};

const BASE_URL = '/api/transactions';
const authHeaders = (): Record<string, string> => {
  const token = localStorage.getItem('mozaic_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const useTransactions = (enabled = true) => {
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTransactions = async () => {
    if (!enabled) { setTransactions([]); setError(null); setLoading(false); return; }
    try {
      setLoading(true);
      const res = await fetch(BASE_URL, { headers: authHeaders() });
      if (!res.ok) throw new Error('Failed to fetch transactions');
      const data = await res.json();
      setTransactions(data);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [enabled]);

  const createTransaction = async (payload: TransactionPayload) => {
    const res = await fetch(BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw data;
    setTransactions(prev => [data, ...prev]);
    return data as TransactionRecord;
  };

  const updateTransaction = async (id: string, payload: TransactionPayload) => {
    const res = await fetch(`${BASE_URL}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw data;
    setTransactions(prev => prev.map(item => item.id === id ? data : item));
    return data as TransactionRecord;
  };

  const deleteTransaction = async (id: string) => {
    const res = await fetch(`${BASE_URL}/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (!res.ok) {
      const data = await res.json();
      throw data;
    }
    setTransactions(prev => prev.filter(item => item.id !== id));
  };

  return {
    transactions,
    loading,
    error,
    refetch: fetchTransactions,
    createTransaction,
    updateTransaction,
    deleteTransaction
  };
};
