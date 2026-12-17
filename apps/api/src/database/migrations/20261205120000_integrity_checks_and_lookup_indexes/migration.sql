-- Structural (non-clinical) vitals bounds. NOT VALID checks new and updated rows only, so legacy rows never block the
-- migration. Physiological upper limits are a clinical decision and are intentionally not set here.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointment_patient_vitals_heart_rate_check' AND conrelid = 'appointment_patient_vitals'::regclass) THEN
        ALTER TABLE appointment_patient_vitals ADD CONSTRAINT appointment_patient_vitals_heart_rate_check CHECK (heart_rate IS NULL OR heart_rate >= 0) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointment_patient_vitals_blood_oxygen_check' AND conrelid = 'appointment_patient_vitals'::regclass) THEN
        ALTER TABLE appointment_patient_vitals ADD CONSTRAINT appointment_patient_vitals_blood_oxygen_check CHECK (blood_oxygen_level IS NULL OR blood_oxygen_level BETWEEN 0 AND 100) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointment_patient_vitals_temperature_check' AND conrelid = 'appointment_patient_vitals'::regclass) THEN
        ALTER TABLE appointment_patient_vitals ADD CONSTRAINT appointment_patient_vitals_temperature_check CHECK (temperature IS NULL OR temperature > 0) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointment_patient_vitals_weight_check' AND conrelid = 'appointment_patient_vitals'::regclass) THEN
        ALTER TABLE appointment_patient_vitals ADD CONSTRAINT appointment_patient_vitals_weight_check CHECK (weight IS NULL OR weight > 0) NOT VALID;
    END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS appointment_relocations_appointment_idx ON appointment_relocations (appointment_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS appointment_relocations_replacement_idx ON appointment_relocations (replacement_appointment_id) WHERE replacement_appointment_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email_address));
--> statement-breakpoint
-- System actors (the expiry worker) have no user; a NULL actor marks a system-recorded referral event.
ALTER TABLE care_referral_events ALTER COLUMN actor_user_id DROP NOT NULL;
