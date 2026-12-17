ALTER TABLE doctor_schedule_presets
    DROP CONSTRAINT doctor_schedule_presets_max_slot_check,
    ADD CONSTRAINT doctor_schedule_presets_max_slot_check CHECK (max_slot >= 0);
