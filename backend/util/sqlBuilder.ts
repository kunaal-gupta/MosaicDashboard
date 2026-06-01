// backend/utils/sqlBuilder.ts

const pkMap: Record<string, string> = {
  users: 'userid',
  agencies: 'agency_id',
  properties: 'property_id',
  transactions: 'transaction_id',
  community_schools: 'school_id',
  model_defaults: 'model_default_id',
};

export const buildInsertQuery = (table: string, data: Record<string, any>) => {
  const keys = Object.keys(data);
  const values = Object.values(data);

  return {
    query: `
      INSERT INTO public.${table} (${keys.join(',')})
      VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')})
      RETURNING *
    `,
    values,
  };
};

export const buildUpdateQuery = (
  table: string,
  id: string,
  data: Record<string, any>
) => {
  const pk = pkMap[table];
  const keys = Object.keys(data);

  return {
    query: `
      UPDATE public.${table}
      SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(',')},
          updated_at = now()
      WHERE ${pk} = $${keys.length + 1}
      RETURNING *
    `,
    values: [...Object.values(data), id],
  };
};
