import { SectionAccessSettings } from '../../types';

const authHeaders = (): Record<string, string> => {
  const token = localStorage.getItem('mozaic_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const updateSectionAccess = async (sectionAccess: SectionAccessSettings): Promise<SectionAccessSettings> => {
  const response = await fetch('/api/site-settings/access', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(sectionAccess),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'Unable to update section access.');
  return payload;
};
