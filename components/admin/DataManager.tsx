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
      {rows.length > 0 ? (
        <DataTable table={table} rows={rows} refresh={load} />
      ) : (
        <div className="text-sm text-slate-500">No data found.</div>
      )}
    </div>
  );
}
