const BASE_URL = '/api/report-downloads';

const getAuthHeaders = () => {
  const token = localStorage.getItem('mozaic_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export type ReportDownloadPayload = {
  reportType: 'inventory' | 'sales';
  fileName: string;
  community?: string;
  propertyCount: number;
  propertyIds: string[];
  filters?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
};

export const trackReportDownload = async (payload: ReportDownloadPayload) => {
  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders()
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error || 'Failed to track report download');
  }

  return response.json();
};


export type ShareReportPdfPayload = {
  to: string;
  fileName: string;
  pdfBase64: string;
  subject?: string;
  message?: string;
};

export const shareReportPdf = async (payload: ShareReportPdfPayload) => {
  const response = await fetch(`${BASE_URL}/share`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders()
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || 'Failed to email report PDF');
  }

  return data;
};

export const fetchReportDownloads = async () => {
  const response = await fetch(BASE_URL, {
    headers: {
      ...getAuthHeaders()
    }
  });

  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error(data?.error || 'Failed to fetch report download logs');
  }

  return data;
};
