-- Google Calendar / Meet integration.
-- Run this in Supabase SQL editor before deploying the Edge Functions.

CREATE TABLE IF NOT EXISTS google_connections (
    teacher_id UUID PRIMARY KEY REFERENCES teachers(id) ON DELETE CASCADE,
    google_account_email TEXT,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    scope TEXT,
    token_type TEXT,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    connected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS google_oauth_states (
    state TEXT PRIMARY KEY,
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    return_to TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

ALTER TABLE lessons
ADD COLUMN IF NOT EXISTS google_calendar_event_id TEXT,
ADD COLUMN IF NOT EXISTS google_calendar_id TEXT DEFAULT 'primary' NOT NULL,
ADD COLUMN IF NOT EXISTS google_calendar_synced_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS google_calendar_sync_error TEXT;

CREATE INDEX IF NOT EXISTS idx_lessons_google_calendar_event_id
ON lessons(google_calendar_event_id)
WHERE google_calendar_event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_google_oauth_states_teacher_id
ON google_oauth_states(teacher_id);

CREATE INDEX IF NOT EXISTS idx_google_oauth_states_expires_at
ON google_oauth_states(expires_at);

ALTER TABLE google_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE google_oauth_states ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_update_google_connections_updated_at ON google_connections;
CREATE TRIGGER trg_update_google_connections_updated_at
    BEFORE UPDATE ON google_connections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- No user-facing RLS policies are added for google_connections or google_oauth_states.
-- Edge Functions use the service role to read/write OAuth tokens, keeping tokens
-- unavailable to browser-side Supabase queries.
