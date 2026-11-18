const BASE = '/api/admin-data';

const getAuthHeaders = () => {
  const token = localStorage.getItem('mozaic_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const parseApiResponse = async (r: Response) => {
  const raw = await r.text();
  let payload: any = {};
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = { error: raw };
    }
  }
  if (!r.ok) {
    throw new Error(payload?.error || `Request failed (${r.status})`);
  }
  return payload;
};


export const fetchPropertyEditOptions = (signal: AbortSignal): Promise<Record<string, string[]>> =>
  fetch(`${BASE}/properties/edit-options`, {
    headers: getAuthHeaders(),
    cache: 'no-store',
    signal
  }).then(parseApiResponse);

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

export const uploadFloorPlanPhotos = async (photos: File[]): Promise<{ photos: string[] }> => {
  // Keep each request within the server's 20-file limit, including 50+ selections.
  const uploaded: string[] = [];
  for (let offset = 0; offset < photos.length; offset += 20) {
    const body = new FormData();
    photos.slice(offset, offset + 20).forEach(photo => body.append('photos', photo));
    const result = await fetch(`${BASE}/floor-plans/photos`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
      body
    }).then(parseApiResponse);
    uploaded.push(...result.photos);
  }
  return { photos: uploaded };
};

export const setListingVisibility = (id: string, hidden: boolean) =>
  fetch(`${BASE}/properties/${encodeURIComponent(id)}/visibility`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ hidden })
  }).then(parseApiResponse);


export const bulkUploadPropertyTransactions = (
  rows: Record<string, any>[],
  uploadedAt?: string,
  isOurInventory?: boolean
) => {
  return fetch(`${BASE}/property-transactions/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ rows, uploadedAt, isOurInventory })
  }).then(parseApiResponse);
};


export const triggerBuildbaseInventorySync = () => {
  return fetch(`${BASE}/inventory-sync/buildbase`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  }).then(parseApiResponse);
};

export const previewBuildbaseInventorySync = () => {
  return fetch(`${BASE}/inventory-sync/buildbase/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  }).then(parseApiResponse);
};

export const applyBuildbaseInventorySync = (rows: Record<string, any>[]) => {
  return fetch(`${BASE}/inventory-sync/buildbase/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ rows })
  }).then(parseApiResponse);
};

export const fetchBuildbaseSyncActivity = () => {
  return fetch(`${BASE}/inventory-sync/buildbase/activity`, {
    headers: { ...getAuthHeaders() }
  }).then(parseApiResponse);
};

export const rollbackLatestBuildbaseSync = () => {
  return fetch(`${BASE}/inventory-sync/buildbase/rollback-last`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  }).then(parseApiResponse);
};

export const fetchBuildbaseSyncSchedule = () => {
  return fetch(`${BASE}/inventory-sync/buildbase/schedule`, {
    headers: { ...getAuthHeaders() }
  }).then(parseApiResponse);
};

export const updateBuildbaseSyncSchedule = (payload: {
  enabled?: boolean;
  runAtTime?: string;
  timezone?: string;
}) => {
  return fetch(`${BASE}/inventory-sync/buildbase/schedule`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(payload)
  }).then(parseApiResponse);
};

export type NheApiCallLog = {
  callId: string;
  requestedAt: string;
  statusCode: number;
  responseCount: number | null;
  durationMs: number;
  callerIp: string | null;
  userAgent: string | null;
  errorMessage: string | null;
};

export type NheApiActivity = {
  success: boolean;
  logs: NheApiCallLog[];
  lastResponse: {
    callId: string;
    requestedAt: string;
    responseCount: number;
    data: Record<string, any>[];
  } | null;
};

export const fetchNheApiActivity = (): Promise<NheApiActivity> =>
  fetch(`${BASE}/nhe-api/activity`, {
    headers: { ...getAuthHeaders() }
  }).then(parseApiResponse);

export const previewNheApiInventory = (): Promise<{
  success: boolean;
  generatedAt: string;
  count: number;
  data: Record<string, any>[];
}> => fetch(`${BASE}/nhe-api/preview`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
}).then(parseApiResponse);



export type ModelDefaultsSyncDifference = {
  field: string;
  propertyColumn: string;
  defaultColumn: string;
  currentValue: any;
  defaultValue: any;
};

export type ModelDefaultsSyncRow = {
  propertyId: string;
  address: string;
  community: string;
  model: string;
  isOurInventory: boolean | null;
  differences: ModelDefaultsSyncDifference[];
};

export const previewModelDefaultsSync = (): Promise<{ success: boolean; total: number; rows: ModelDefaultsSyncRow[] }> => {
  return fetch(`${BASE}/floor-plans/sync-preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  }).then(parseApiResponse);
};

export const applyModelDefaultsSync = (): Promise<{ success: boolean; updated: number; rows: ModelDefaultsSyncRow[] }> => {
  return fetch(`${BASE}/floor-plans/sync-apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  }).then(parseApiResponse);
};



export type AccessRequestRecord = {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  company: string;
  professionalRole: string;
  location?: string | null;
  profilePhoto?: string | null;
  accessRole: string;
  status: 'Pending' | 'Rejected';
  createdAt: string;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
};

export const fetchAccessRequests = (includeRejected = false): Promise<AccessRequestRecord[]> => {
  const query = includeRejected ? '?includeRejected=true' : '';
  return fetch(`${BASE}/access-requests${query}`, {
    headers: { ...getAuthHeaders() }
  }).then(parseApiResponse);
};

export const approveAccessRequest = (id: string): Promise<{ success: boolean; createdUserId: string }> =>
  fetch(`${BASE}/access-requests/${id}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
  }).then(parseApiResponse);

export const rejectAccessRequest = (id: string, reason?: string): Promise<AccessRequestRecord> =>
  fetch(`${BASE}/access-requests/${id}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ reason })
  }).then(parseApiResponse);

export const fetchCommunitySchools = () =>
  fetch(`${BASE}/community-schools`, {
    headers: { ...getAuthHeaders() }
  }).then(parseApiResponse);

export const updateCommunitySchools = (
  community: string,
  payload: { jrHighSchools: string[]; srHighSchools: string[] }
) =>
  fetch(`${BASE}/community-schools/${encodeURIComponent(community)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(payload)
  }).then(parseApiResponse);
