CREATE TABLE IF NOT EXISTS doctor_schedule_presets (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 facility_id integer NOT NULL REFERENCES facilities(id),
 doctor_id integer NOT NULL REFERENCES doctors(id),
 starts_on date NOT NULL,
 weekdays integer[] NOT NULL CHECK (cardinality(weekdays) BETWEEN 1 AND 7 AND weekdays <@ ARRAY[0,1,2,3,4,5,6]),
 time_blocks jsonb NOT NULL CHECK (jsonb_typeof(time_blocks)='array' AND jsonb_array_length(time_blocks) BETWEEN 1 AND 12),
 max_slot smallint NOT NULL CHECK (max_slot>0),
 generated_through date,
 is_active boolean NOT NULL DEFAULT true,
 created_by_user_id bigint NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE doctor_schedules ADD COLUMN IF NOT EXISTS preset_id integer REFERENCES doctor_schedule_presets(id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS doctor_schedule_presets_active_facility_idx ON doctor_schedule_presets(facility_id) WHERE is_active=true;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS doctor_schedules_preset_idx ON doctor_schedules(preset_id) WHERE preset_id IS NOT NULL;
