ALTER TABLE doctor_schedule_presets
    ADD COLUMN IF NOT EXISTS paired_nurse_user_id bigint REFERENCES users(id) ON DELETE SET NULL;
