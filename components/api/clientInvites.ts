export type InvitePermissions = {
  inventoryAccess: boolean;
  analyticsAccess: boolean;
  inventoryCommunities: string[];
  analyticsCommunities: string[];
};

export type ClientInvite = {
  inviteId: string;
  email: string;
  clientName: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  permissions: InvitePermissions;
  expiresAt: string;
  acceptedAt?: string | null;
  createdAt: string;
  acceptedClientId?: string | null;
  acceptedClientName?: string | null;
};

export const fetchClientInvites = async (agentId: string): Promise<ClientInvite[]> => {
  const response = await fetch(`api/client-invites?agentId=${encodeURIComponent(agentId)}`);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.message || 'Failed to fetch invites');
  }
  return response.json();
};

export const createClientInvite = async (payload: {
  agentId: string;
  email: string;
  clientName?: string;
  expiresInDays?: number;
  permissions: InvitePermissions;
}): Promise<{ invite: ClientInvite; inviteLink: string }> => {
  const response = await fetch('api/client-invites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to create invite');
  }

  return data;
};

export const validateInvite = async (token: string) => {
  const response = await fetch(`api/client-invites/validate/${encodeURIComponent(token)}`);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Invite is invalid');
  }
  return data;
};

export const acceptInvite = async (token: string, payload: { fullName: string; phone?: string; company?: string; }) => {
  const response = await fetch(`api/client-invites/accept/${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to accept invite');
  }
  return data;
};
