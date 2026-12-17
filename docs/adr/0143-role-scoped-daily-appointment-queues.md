# 0143. Scope the daily appointment queue by role

Facility metrics count all current-day appointment statuses. The doctor queue previously omitted pending and cancelled appointments and opened with appointments across the facility.

Facility administrators now have a daily queue across all doctors and statuses. Doctors see visits they handle. Queue-in requires the appointed doctor and preserves the existing referral and facility restrictions. Handoffs use the existing referral workflow with patient and receiving-doctor acceptance. Existing coverage consultations remain with the attending doctor.

The queues use the Philippine operational date. Ongoing consultations remain in the attending doctor's queue across midnight. The facility metric remains facility-wide, so its count can exceed the doctor's personal queue. No schema migration is required.

The Appointments register’s paginated Today’s Appointments tab also includes all statuses for the current Philippine date. Both register endpoints share facility authorization, search, visit-type filtering, sorting, and pagination. The daily endpoint determines the date on the server.

The daily appointment cards and Clinical Intake queue can be searched by reference code, patient name, appointment date, or appointment time. The queue endpoints send appointment dates as calendar strings to preserve the stored Philippine day. This search operates on the role- and facility-scoped rows already returned by each queue.
