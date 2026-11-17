import { Announcement } from '../../types';
import type { BuildbaseAnnouncementTemplate } from '../../backend/shared/buildbaseAnnouncementTemplate';

const headers = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('mozaic_token') || ''}`,
});

const readResponse = async (response: Response) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Unable to complete the announcement request.');
  return data;
};

export const fetchAnnouncements = async (admin = false): Promise<Announcement[]> => {
  const response = await fetch(`/api/announcements${admin ? '/admin' : ''}`, admin ? { headers: headers() } : undefined);
  return readResponse(response);
};

export const saveAnnouncement = async (announcement: Partial<Announcement>) => {
  const response = await fetch(`/api/announcements${announcement.id ? `/${announcement.id}` : ''}`, {
    method: announcement.id ? 'PUT' : 'POST', headers: headers(), body: JSON.stringify(announcement),
  });
  return readResponse(response) as Promise<Announcement>;
};

export const deleteAnnouncement = async (id: string) => {
  const response = await fetch(`/api/announcements/${id}`, { method: 'DELETE', headers: headers() });
  await readResponse(response);
};

const buildbaseTemplatePath = '/api/announcements/buildbase-template';

export const fetchBuildbaseAnnouncementTemplate = async (): Promise<BuildbaseAnnouncementTemplate> =>
  readResponse(await fetch(buildbaseTemplatePath, { headers: headers(), cache: 'no-store' }));

export const saveBuildbaseAnnouncementTemplate = async (template: BuildbaseAnnouncementTemplate): Promise<BuildbaseAnnouncementTemplate> =>
  readResponse(await fetch(buildbaseTemplatePath, {
    method: 'PUT', headers: headers(), body: JSON.stringify(template),
  }));

export const fetchPublishedAnnouncements = async (path: string, signedIn: boolean, signal: AbortSignal): Promise<Announcement[]> => {
  const token = signedIn ? localStorage.getItem('mozaic_token') : null;
  const query = new URLSearchParams({ path });
  if (token) {
    const response = await fetch(`/api/announcements/viewer?${query}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal,
    });
    if (response.status !== 401) return readResponse(response);
  }
  return readResponse(await fetch(`/api/announcements?${query}`, { cache: 'no-store', signal }));
};
