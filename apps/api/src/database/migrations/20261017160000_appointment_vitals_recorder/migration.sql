-- Add attribution without rewriting historical clinical records. The nullable
-- column keeps existing rows valid; new vital records always receive the actor.
ALTER TABLE "appointment_patient_vitals" ADD COLUMN IF NOT EXISTS "user_id" bigint;--> statement-breakpoint

-- NOT VALID avoids scanning the existing vitals table while adding the
-- constraint. Validation permits normal reads and writes while it scans.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'appointment_patient_vitals_user_id_users_id_fkey'
          AND conrelid = 'appointment_patient_vitals'::regclass
    ) THEN
        ALTER TABLE "appointment_patient_vitals"
            ADD CONSTRAINT "appointment_patient_vitals_user_id_users_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
    END IF;
END $$;--> statement-breakpoint

ALTER TABLE "appointment_patient_vitals"
    VALIDATE CONSTRAINT "appointment_patient_vitals_user_id_users_id_fkey";
