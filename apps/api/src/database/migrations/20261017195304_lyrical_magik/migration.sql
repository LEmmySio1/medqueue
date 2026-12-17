ALTER TABLE "doctor_schedules" ADD COLUMN "paired_nurse_user_id" bigint;--> statement-breakpoint
CREATE INDEX "doctor_schedules_facility_date_nurse_idx" ON "doctor_schedules" ("facility_id","scheduled_date","paired_nurse_user_id");--> statement-breakpoint
ALTER TABLE "doctor_schedules" ADD CONSTRAINT "doctor_schedules_paired_nurse_user_id_users_id_fkey" FOREIGN KEY ("paired_nurse_user_id") REFERENCES "users"("id") ON DELETE SET NULL;
