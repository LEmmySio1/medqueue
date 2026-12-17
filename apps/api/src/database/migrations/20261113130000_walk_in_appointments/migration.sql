ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS walk_in_registered_by_id bigint REFERENCES users(id) ON DELETE RESTRICT;
