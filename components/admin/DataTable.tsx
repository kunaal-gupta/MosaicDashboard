import { deleteRow, updateRow } from '../api/adminData';

export default function DataTable({ table, rows, refresh }: any) {
  return (
    <table className="w-full border">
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
              <td key={k}>
                <input
                  defaultValue={v ?? ''}
                  onBlur={e =>
                    updateRow(table, r[Object.keys(r)[0]], { [k]: e.target.value })
                      .then(refresh)
                  }
                />
              </td>
            ))}
            <td>
              <button onClick={() => deleteRow(table, r[Object.keys(r)[0]]).then(refresh)}>
                ❌
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
