export const ADMIN_NOTIFICATION_SCHEMA = `
CREATE TABLE IF NOT EXISTS public.admin_notification_settings (
  kind TEXT PRIMARY KEY CHECK (kind IN ('access_request','daily_buildbase','inquiry')),
  recipient_ids TEXT[] NOT NULL DEFAULT '{}',
  report_hour INTEGER NOT NULL DEFAULT 23 CHECK (report_hour BETWEEN 0 AND 23),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO public.admin_notification_settings(kind) VALUES ('access_request'),('daily_buildbase'),('inquiry') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS public.admin_notification_outbox (
  id BIGSERIAL PRIMARY KEY, event_key TEXT NOT NULL, kind TEXT NOT NULL,
  recipient_id TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL,
  details JSONB, attempts INTEGER NOT NULL DEFAULT 0, sent_at TIMESTAMPTZ,
  last_error TEXT, next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(event_key, recipient_id)
);
CREATE INDEX IF NOT EXISTS admin_notification_pending ON public.admin_notification_outbox(next_attempt_at) WHERE sent_at IS NULL;
`;
