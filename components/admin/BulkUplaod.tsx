import { bulkUpload } from '../api/adminData';

export default function BulkUpload({ table, refresh }: any) {
  return (
    <input
      type="file"
      accept=".csv"
      onChange={e => {
        if (e.target.files?.[0]) {
          bulkUpload(table, e.target.files[0]).then(refresh);
        }
      }}
    />
  );
}
