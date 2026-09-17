import { useEffect, useState } from 'react';
import { fetchTable } from '../api/adminData';
import DataTable from './DataTable';
import BulkUpload from './BulkUpload';

export default function DataManager({ table }: { table: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const data = await fetchTable(table);
      setRows(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load data');
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      await load();
    };
    fetchData();
  }, [table]);

  if (error) {
    return <div className="text-red-500 text-sm">{error}</div>;
  }

  return (
    <div className="space-y-4">
      <BulkUpload table={table} refresh={load} />
      {table === 'properties' && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <strong>{rows.filter(row => row.is_hidden === true).length}</strong> hidden listing{rows.filter(row => row.is_hidden === true).length === 1 ? '' : 's'}.
          Hidden listings are excluded from the frontend, totals, and public APIs.
        </div>
      )}
      {rows.length > 0 ? (
        <DataTable table={table} rows={rows} refresh={load} />
      ) : (
        <div className="text-sm text-slate-500">No data found.</div>
      )}
    </div>
  );
}
