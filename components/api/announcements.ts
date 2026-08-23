import { Announcement } from '../../types';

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
