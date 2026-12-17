ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS arrived_at timestamptz,
    ADD COLUMN IF NOT EXISTS arrived_by_id bigint REFERENCES users(id) ON DELETE RESTRICT;
