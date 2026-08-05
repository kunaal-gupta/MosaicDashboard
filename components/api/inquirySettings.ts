export type InquiryEmailSettings = {
  to: string[];
  cc: string[];
  bcc: string[];
  updatedAt?: string;
};

export type InventoryInquiry = {
  inquiryId: string;
  fullName: string;
  email: string;
  phone: string;
  preferredContact: string;
  timeline: string;
  homeType: string;
  message: string;
  propertyId?: string | null;
  propertyAddress: string;
  propertyCommunity?: string | null;
  propertyModel?: string | null;
  propertyListPrice?: string | number | null;
  propertyBuildingType?: string | null;
  propertyStyle?: string | null;
  propertyBeds?: string | null;
  propertyBaths?: string | null;
  propertySize?: string | null;
  propertyPossession?: string | null;
  emailDeliveryStatus: 'Pending' | 'Sent' | 'Failed';
  emailDeliveryError?: string | null;
  submittedAt: string;
  emailSentAt?: string | null;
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

export const fetchInventoryInquiries = (filters?: { search?: string; deliveryStatus?: string }): Promise<{ inquiries: InventoryInquiry[]; total: number }> => {
  const query = new URLSearchParams();
  if (filters?.search) query.set('search', filters.search);
  if (filters?.deliveryStatus) query.set('deliveryStatus', filters.deliveryStatus);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return fetch(`/api/inquiries/admin${suffix}`, { headers: authHeaders() }).then(parseResponse);
};

export const deleteInventoryInquiry = (inquiryId: string): Promise<{ message: string }> =>
  fetch(`/api/inquiries/admin/${encodeURIComponent(inquiryId)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  }).then(parseResponse);
