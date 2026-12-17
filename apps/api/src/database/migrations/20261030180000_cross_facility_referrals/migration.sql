ALTER TYPE appointment_status ADD VALUE IF NOT EXISTS 'referred';
--> statement-breakpoint
ALTER TABLE care_referrals ADD COLUMN IF NOT EXISTS destination_facility_id integer REFERENCES facilities(id);
--> statement-breakpoint
UPDATE care_referrals SET destination_facility_id=facility_id WHERE destination_facility_id IS NULL;
--> statement-breakpoint
ALTER TABLE care_referrals ALTER COLUMN destination_facility_id SET NOT NULL;
--> statement-breakpoint
ALTER TABLE care_referrals ADD COLUMN IF NOT EXISTS destination_appointment_id bigint REFERENCES appointments(id);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS care_referrals_destination_visit ON care_referrals(destination_appointment_id) WHERE destination_appointment_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS care_referrals_destination_inbox ON care_referrals(receiver_doctor_id,destination_facility_id,created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS care_referrals_source_history ON care_referrals(appointment_id,transferred_at DESC) WHERE status='accepted';
