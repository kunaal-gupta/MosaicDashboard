export function trackClientView(event: { kind: string; label?: string; community?: string; propertyId?: string; dashboardType?: string }) {
  const token = localStorage.getItem('mozaic_token');
  if (!token) return;
  void fetch('/api/agent-clients/activity', { method:'POST', headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(event),keepalive:true }).catch(() => undefined);
}
