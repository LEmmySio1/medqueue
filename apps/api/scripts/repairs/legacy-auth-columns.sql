-- Targeted compatibility repair for legacy databases; run against a backed-up database.
-- Preserve the legacy remeber_token column and existing migration history.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS remember_token text,
  ADD COLUMN IF NOT EXISTS theme varchar(10) NOT NULL DEFAULT 'light',
  ADD COLUMN IF NOT EXISTS profile_completed boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS remember_token_expires_at timestamp(6) WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS remember_token_persistent boolean NOT NULL DEFAULT false;
COMMIT;
