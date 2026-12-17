ALTER TABLE doctor_schedules ADD COLUMN IF NOT EXISTS appointment_minutes integer CHECK (appointment_minutes BETWEEN 1 AND 1439);
--> statement-breakpoint
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS consultation_started_at timestamptz;
--> statement-breakpoint
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS consultation_completed_at timestamptz;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS appointment_relocations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 appointment_id bigint NOT NULL REFERENCES appointments(id),
 patient_user_id bigint NOT NULL REFERENCES users(id),
 facility_id integer NOT NULL REFERENCES facilities(id),
 doctor_id integer NOT NULL REFERENCES doctors(id),
 proposed_date date NOT NULL,
 proposed_time time NOT NULL,
 source_date date NOT NULL,
 source_time time NOT NULL,
 source_status text NOT NULL,
 reason text NOT NULL CHECK (reason IN ('overtime','cancellation','referral','other')),
 note varchar(500) NOT NULL DEFAULT '',
 created_by_user_id bigint NOT NULL REFERENCES users(id),
 patient_accepted_at timestamptz,
 doctor_accepted_at timestamptz,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined','cancelled')),
 replacement_appointment_id bigint REFERENCES appointments(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 decided_at timestamptz
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS appointment_relocations_one_pending_idx ON appointment_relocations(appointment_id) WHERE status='pending';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS appointment_relocations_patient_idx ON appointment_relocations(patient_user_id,created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS appointment_relocations_doctor_idx ON appointment_relocations(doctor_id,facility_id,created_at DESC);

--> statement-breakpoint
-- Preserve existing booked sessions; split only future availability with no reserved patients.
UPDATE doctor_schedules ds SET appointment_minutes=floor(extract(epoch from (ds.time_out-ds.time_in))/60/nullif(ds.max_slot,0))::integer
WHERE ds.appointment_minutes IS NULL AND ds.max_slot>0 AND ds.time_out>ds.time_in
 AND floor(extract(epoch from (ds.time_out-ds.time_in))/60/nullif(ds.max_slot,0)) BETWEEN 1 AND 1439
 AND ds.scheduled_date>=(now() at time zone 'Asia/Manila')::date
 AND NOT EXISTS(SELECT 1 FROM appointments a WHERE coalesce(a.attended_doctor_id,a.appointed_doctor_id)=ds.doctor_id AND a.facility_id=ds.facility_id AND a.appointment_date=ds.scheduled_date AND a.appointment_time>=ds.time_in AND a.appointment_time<ds.time_out AND a.deleted_at IS NULL AND a.status IN ('pending','confirmed','ongoing','completed'));
--> statement-breakpoint
-- Future publications retain the capacity originally configured by the administrator.
UPDATE doctor_schedule_presets p SET time_blocks=(SELECT jsonb_agg(block || CASE WHEN floor(extract(epoch from ((block->>'timeOut')::time-(block->>'timeIn')::time))/60/nullif(p.max_slot,0)) BETWEEN 1 AND 1439 THEN jsonb_build_object('appointmentMinutes',floor(extract(epoch from ((block->>'timeOut')::time-(block->>'timeIn')::time))/60/nullif(p.max_slot,0))::integer,'maxSlot',p.max_slot) ELSE '{}'::jsonb END ORDER BY ord) FROM jsonb_array_elements(p.time_blocks) WITH ORDINALITY AS entries(block,ord)) WHERE p.is_active=true AND p.max_slot>0 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p.time_blocks) b WHERE b ? 'appointmentMinutes');
