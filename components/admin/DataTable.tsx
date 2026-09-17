import { deleteRow, setListingVisibility, updateRow } from '../api/adminData';

export default function DataTable({ table, rows, refresh }: any) {
  return (
    <div className="responsive-table-shell overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
    <table className="mobile-card-table min-w-full border-collapse">
      <thead>
        <tr>
          {Object.keys(rows[0] || {}).map(k => (
            <th key={k} className="p-2 text-xs">{k}</th>
          ))}
          <th />
        </tr>
      </thead>
      <tbody>
        {rows.map((r: any) => (
          <tr key={Object.values(r)[0]}>
            {Object.entries(r).map(([k, v]) => (
              <td key={k} data-label={k}>
                {table === 'properties' && k === 'is_hidden' ? (
                  <label className="inline-flex items-center gap-2 whitespace-nowrap text-sm">
                    <input
                      type="checkbox"
                      checked={v === true}
                      onChange={e => setListingVisibility(r.property_id, e.target.checked).then(refresh)}
                    />
                    {v === true ? 'Hidden' : 'Visible'}
                  </label>
                ) : (
                  <input
                  defaultValue={v ?? ''}
                  disabled={table === 'properties' && (k === 'latest_list_price' || k === 'visibility_override')}
                  onBlur={e =>
                    updateRow(table, r[Object.keys(r)[0]], { [k]: e.target.value })
                      .then(refresh)
                  }
                  />
                )}
              </td>
            ))}
            <td data-label="Actions">
              <button onClick={() => deleteRow(table, r[Object.keys(r)[0]]).then(refresh)}>
                ❌
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
