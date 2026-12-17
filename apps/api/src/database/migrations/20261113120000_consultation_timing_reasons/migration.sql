ALTER TABLE "appointments"
    ADD COLUMN IF NOT EXISTS "consultation_timing_kind" text,
    ADD COLUMN IF NOT EXISTS "consultation_timing_reason" text,
    ADD COLUMN IF NOT EXISTS "consultation_timing_recorded_at" timestamptz;
