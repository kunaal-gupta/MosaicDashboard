export const CLIENT_ACTIVITY_SCHEMA = `
INSERT INTO public.agent_client_access(agent_id,client_id,permissions,source_invite_id,status,created_at,updated_at)
SELECT DISTINCT ON (ci.agent_id,ci.accepted_client_id) ci.agent_id,ci.accepted_client_id,ci.permissions,ci.invite_id,
  CASE WHEN ci.status='REVOKED' THEN 'REVOKED' ELSE 'ACTIVE' END,COALESCE(ci.accepted_at,ci.created_at),ci.updated_at
FROM public.client_invites ci JOIN public.users u ON u.userid=ci.accepted_client_id
WHERE ci.accepted_client_id IS NOT NULL AND ci.invite_access_role='Builder/Client' AND ci.status IN ('ACCEPTED','REVOKED') AND u.access_role='Builder/Client'
ORDER BY ci.agent_id,ci.accepted_client_id,ci.updated_at DESC
ON CONFLICT(agent_id,client_id) DO NOTHING;
CREATE TABLE IF NOT EXISTS public.client_activity (
  event_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(userid) ON DELETE CASCADE,
  session_id UUID REFERENCES public.auth_sessions(session_id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('PAGE_VIEW','COMMUNITY_VIEW','PROPERTY_VIEW','MODEL_VIEW','FAVORITE_ADDED','FAVORITE_REMOVED','HOTLIST_ADDED','HOTLIST_REMOVED')),
  label TEXT NOT NULL DEFAULT '',
  community TEXT,
  property_id TEXT,
  dashboard_type TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.client_activity ADD COLUMN IF NOT EXISTS dedupe_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_client_activity_dedupe ON public.client_activity(dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_client_activity_user_time ON public.client_activity(user_id,occurred_at DESC,event_id DESC);
`;
