export type InquiryEmailSettings = {
  to: string[];
  cc: string[];
  bcc: string[];
  updatedAt?: string;
};

const authHeaders = () => {
  const token = localStorage.getItem('mozaic_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const parseResponse = async (response: Response) => {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'Unable to save inquiry email settings.');
  return payload;
};

export const fetchInquiryEmailSettings = (): Promise<InquiryEmailSettings> =>
  fetch('/api/inquiries/settings', { headers: authHeaders() }).then(parseResponse);

export const updateInquiryEmailSettings = (settings: InquiryEmailSettings): Promise<InquiryEmailSettings> =>
  fetch('/api/inquiries/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(settings),
  }).then(parseResponse);
