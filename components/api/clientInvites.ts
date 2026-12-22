const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('mozaic_token') || ''}` });
export type InvitePermissions = {
  inventoryAccess: boolean;
  analyticsAccess: boolean;
  quickPossessionAccess?: boolean;
  promotionalsAccess?: boolean;
  modelsAccess?: boolean;
  inventoryCommunities: string[];
  analyticsCommunities: string[];
};

export type ClientInvite = {
  inviteId: string;
  email: string;
  clientName: string | null;
  inviteAccessRole: 'Agent' | 'Builder/Client';
  inviterFullName?: string | null;
  inviterEmail?: string | null;
  company?: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED';
  permissions: InvitePermissions;
  acceptedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  acceptedClientId?: string | null;
  acceptedClientName?: string | null;
  acceptedClientCompany?: string | null;
};

export const fetchClientInvites = async (agentId: string): Promise<ClientInvite[]> => {
  const response = await fetch(`/api/client-invites?agentId=${encodeURIComponent(agentId)}`, {headers:authHeaders()});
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
  inviteAccessRole: 'Agent' | 'Builder/Client';
  inviterFullName?: string;
  inviterEmail?: string;
  company?: string;
  permissions: InvitePermissions;
}): Promise<{ invite: ClientInvite; inviteLink: string }> => {
  const response = await fetch('/api/client-invites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to create invite');
  }

  return data;
};

export const validateInvite = async (token: string) => {
  const response = await fetch(`/api/client-invites/validate/${encodeURIComponent(token)}`);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Invite is invalid');
  }
  return data;
};

export const resendInvite = async (inviteId: string, agentId: string) => {
  const response = await fetch(`/api/client-invites/${encodeURIComponent(inviteId)}/resend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ agentId }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to resend invite');
  }
  return data;
};

export const revokeInvite = async (inviteId: string, agentId: string) => {
  const response = await fetch(`/api/client-invites/${encodeURIComponent(inviteId)}/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ agentId }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to revoke invite');
  }
  return data;
};

export const acceptInvite = async (
  token: string,
  payload: {
    fullName: string;
    phone: string;
    location: string;
    professionalRole?: 'Agent' | 'Buyer Client' | 'Property Builder';
    company?: string;
    profilePhoto?: File | null;
  }
) => {
  const formData = new FormData();
  formData.append('fullName', payload.fullName);
  formData.append('phone', payload.phone);
  formData.append('location', payload.location);
  if (payload.professionalRole) formData.append('professionalRole', payload.professionalRole);
  if (payload.company) formData.append('company', payload.company);
  if (payload.profilePhoto) formData.append('profilePhoto', payload.profilePhoto);

  const response = await fetch(`/api/client-invites/accept/${encodeURIComponent(token)}`, {
    method: 'POST',
    body: formData,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to accept invite');
  }
  return data;
};
