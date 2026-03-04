const BASE = '/api/admin-data';

const getAuthHeaders = () => {
  const token = localStorage.getItem('mozaic_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const fetchTable = (table: string) =>
  fetch(`${BASE}/${table}`, {
    headers: {
      ...getAuthHeaders()
    }
  }).then(r => r.json());

export const insertRow = (table: string, data: any) =>
  fetch(`${BASE}/${table}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(data)
  }).then(r => r.json());

export const updateRow = (table: string, id: string, data: any) =>
  fetch(`${BASE}/${table}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(data)
  }).then(r => r.json());

export const deleteRow = (table: string, id: string) =>
  fetch(`${BASE}/${table}/${id}`, {
    method: 'DELETE',
    headers: { ...getAuthHeaders() }
  });


export const bulkUploadPropertyTransactions = (rows: Record<string, any>[]) => {
  return fetch(`${BASE}/property-transactions/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ rows })
  }).then(async r => {
    const payload = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(payload?.error || 'Bulk upload failed');
    }
    return payload;
  });
};


export const triggerBuildbaseInventorySync = () => {
  return fetch(`${BASE}/inventory-sync/buildbase`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  }).then(async r => {
    const payload = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(payload?.error || 'BuildBase sync failed');
    }
    return payload;
  });
};

export const previewBuildbaseInventorySync = () => {
  return fetch(`${BASE}/inventory-sync/buildbase/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  }).then(async r => {
    const payload = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(payload?.error || 'BuildBase preview failed');
    }
    return payload;
  });
};

export const applyBuildbaseInventorySync = (rows: Record<string, any>[]) => {
  return fetch(`${BASE}/inventory-sync/buildbase/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ rows })
  }).then(async r => {
    const payload = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(payload?.error || 'BuildBase apply failed');
    }
    return payload;
  });
};

export const fetchBuildbaseSyncActivity = () => {
  return fetch(`${BASE}/inventory-sync/buildbase/activity`, {
    headers: { ...getAuthHeaders() }
  }).then(async r => {
    const payload = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(payload?.error || 'Failed to fetch BuildBase activity');
    }
    return payload;
  });
};

export const rollbackLatestBuildbaseSync = () => {
  return fetch(`${BASE}/inventory-sync/buildbase/rollback-last`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  }).then(async r => {
    const payload = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(payload?.error || 'Failed to rollback latest BuildBase sync');
    }
    return payload;
  });
};
