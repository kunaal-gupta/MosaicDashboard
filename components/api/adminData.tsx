const BASE = '/api/admin-data';

export const fetchTable = (table: string) =>
  fetch(`${BASE}/${table}`).then(r => r.json());

export const insertRow = (table: string, data: any) =>
  fetch(`${BASE}/${table}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(r => r.json());

export const updateRow = (table: string, id: string, data: any) =>
  fetch(`${BASE}/${table}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(r => r.json());

export const deleteRow = (table: string, id: string) =>
  fetch(`${BASE}/${table}/${id}`, { method: 'DELETE' });

export const bulkUpload = (table: string, file: File) => {
  const fd = new FormData();
  fd.append('file', file);
  return fetch(`${BASE}/${table}/bulk`, { method: 'POST', body: fd });
};
