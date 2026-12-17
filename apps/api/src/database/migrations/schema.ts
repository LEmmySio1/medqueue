import { clinicalText } from '../clinicalColumn.ts';
import { pgEnum, pgTable, integer, bigint, smallint, uuid, varchar, text, timestamp, boolean, date, time, real, doublePrecision, jsonb, index, uniqueIndex, foreignKey, primaryKey, unique, check } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const activityRole = pgEnum("activity_role", ["root", "admin", "doctor", "nurse", "staff", "patient"])
export const appointmentStatus = pgEnum("appointment_status", ["pending", "confirmed", "ongoing", "completed", "cancelled", "referred"])
export const fileAccessType = pgEnum("file_access_type", ["public", "private"])
export const genderType = pgEnum("gender_type", ["male", "female", "not-specified"])
export const organizationType = pgEnum("organization_type", ["public", "private", "non-profit"])
export const recurringType = pgEnum("recurring_type", ["daily", "weekly", "monthly", "yearly"])
export const templateKind = pgEnum("template_kind", ["email", "report"])
export const templateScope = pgEnum("template_scope", ["facility", "global"])


export const announcementReads = pgTable("announcement_reads", {
	announcementId: bigint("announcement_id", { mode: 'number' }).notNull().references(() => announcements.id, { onDelete: "cascade" } ),
	userId: bigint("user_id", { mode: 'number' }).notNull().references(() => users.id, { onDelete: "cascade" } ),
	readAt: timestamp("read_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	primaryKey({ columns: [table.announcementId, table.userId], name: "announcement_reads_announcement_user_pk"}),
	index("announcement_reads_user_idx").using("btree", table.userId.asc().nullsLast()),
]);

export const announcementTypes = pgTable("announcement_types", {
	id: smallint().primaryKey().generatedByDefaultAsIdentity(),
	code: varchar({ length: 32 }).notNull(),
	name: varchar({ length: 64 }).notNull(),
	description: varchar({ length: 255 }).notNull(),
	icon: varchar({ length: 32 }).notNull(),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	unique("announcement_types_code_key").on(table.code),]);

export const announcements = pgTable("announcements", {
	id: bigint({ mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
	announcementTypeId: smallint("announcement_type_id").notNull().references(() => announcementTypes.id),
	facilityId: integer("facility_id").references(() => facilities.id, { onDelete: "cascade" } ),
	createdByUserId: bigint("created_by_user_id", { mode: 'number' }).notNull().references(() => users.id),
	title: varchar({ length: 160 }).notNull(),
	htmlContent: text("html_content").notNull(),
	publishedAt: timestamp("published_at", { precision: 6, withTimezone: true }).notNull(),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	deletedAt: timestamp("deleted_at", { precision: 6, withTimezone: true }),
}, (table) => [
	index("announcements_creator_idx").using("btree", table.createdByUserId.asc().nullsLast()),
	index("announcements_scope_published_idx").using("btree", table.facilityId.asc().nullsLast(), table.publishedAt.desc().nullsFirst()).where(sql`(deleted_at IS NULL)`),
]);

export const appointmentOutcomes = pgTable("appointment_outcomes", {
	id: bigint({ mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
	appointmentId: bigint("appointment_id", { mode: 'number' }).notNull().references(() => appointments.id),
	diagnosis: clinicalText('diagnosis', 'appointment_outcomes.diagnosis').notNull(),
	prescription: clinicalText('prescription', 'appointment_outcomes.prescription').notNull(),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }),
}, (table) => [
	unique("appointment_outcomes_appointment_d_unique").on(table.appointmentId),]);

export const appointmentPatientVitals = pgTable("appointment_patient_vitals", {
	id: bigint({ mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
	appointmentId: bigint("appointment_id", { mode: 'number' }).notNull().references(() => appointments.id),
	userId: bigint("user_id", { mode: 'number' }).references(() => users.id, { onDelete: "set null" } ),
	heartRate: smallint("heart_rate"),
	bloodOxygenLevel: smallint("blood_oxygen_level"),
	temperature: doublePrecision(),
	weight: real(),
	bloodGlucose: varchar("blood_glucose", { length: 255 }),
	bloodPressure: varchar("blood_pressure", { length: 255 }),
	alergies: clinicalText('alergies', 'appointment_patient_vitals.alergies'),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }),
}, (table) => [
	uniqueIndex("appointment_patient_vitals_appointment_unique").using("btree", table.appointmentId.asc().nullsLast()),
	index("appointment_patient_vitals_updated_idx").using("btree", table.updatedAt.desc().nullsLast()),
	check("appointment_patient_vitals_heart_rate_check", sql`heart_rate IS NULL OR heart_rate >= 0`),
	check("appointment_patient_vitals_blood_oxygen_check", sql`blood_oxygen_level IS NULL OR blood_oxygen_level BETWEEN 0 AND 100`),
	check("appointment_patient_vitals_temperature_check", sql`temperature IS NULL OR temperature > 0`),
	check("appointment_patient_vitals_weight_check", sql`weight IS NULL OR weight > 0`),
]);

export const appointments = pgTable("appointments", {
	arrivedAt: timestamp("arrived_at", { withTimezone: true }),
	arrivedById: bigint("arrived_by_id", { mode: "number" }).references(() => users.id, { onDelete: "restrict" }),
	consultationStartedAt: timestamp("consultation_started_at", {withTimezone:true}),
	consultationCompletedAt: timestamp("consultation_completed_at", {withTimezone:true}),
	id: bigint({ mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
	facilityId: integer("facility_id").notNull().references(() => facilities.id),
	patientUserId: bigint("patient_user_id", { mode: 'number' }).notNull().references(() => users.id),
	appointedDoctorId: integer("appointed_doctor_id").notNull().references(() => doctors.id),
	attendedDoctorId: integer("attended_doctor_id").references(() => doctors.id),
	status: appointmentStatus(),
	appointmentDate: date("appointment_date").notNull(),
	appointmentTime: time("appointment_time", { precision: 6 }),
	durationMinutes: integer("duration_minutes").default(30).notNull(),
	referenceCode: varchar("reference_code", { length: 10 }),
	patientComplaints: clinicalText('patient_complaints', 'appointments.patient_complaints'),
	notes: clinicalText('notes', 'appointments.notes'),
	confirmedById: bigint("confirmed_by_id", { mode: 'number' }).references(() => users.id),
	walkInRegisteredById: bigint("walk_in_registered_by_id", { mode: 'number' }).references(() => users.id, { onDelete: "restrict" }),
	isFollowup: boolean("is_followup"),
	rescheduleReason: clinicalText('reschedule_reason', 'appointments.reschedule_reason'),
	cancelReason: clinicalText('cancel_reason', 'appointments.cancel_reason'),
	consultationTimingKind: text("consultation_timing_kind"),
	consultationTimingReason: clinicalText('consultation_timing_reason', 'appointments.consultation_timing_reason'),
	consultationTimingRecordedAt: timestamp("consultation_timing_recorded_at", { withTimezone: true }),
	cancelledAt: timestamp("cancelled_at", { precision: 6, withTimezone: true }),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	deletedAt: timestamp("deleted_at", { precision: 6, withTimezone: true }),
}, (table) => [
	index("appointments_appointed_doctor_active_schedule_idx").using("btree", table.appointedDoctorId.asc().nullsLast(), table.appointmentDate.desc().nullsLast(), table.appointmentTime.desc().nullsLast(), table.id.desc().nullsLast()).where(sql`(deleted_at IS NULL)`),
	index("appointments_expiry_candidates_idx").using("btree", table.appointmentDate.asc().nullsLast()).where(sql`((deleted_at IS NULL) AND (status = ANY (ARRAY['pending'::appointment_status, 'confirmed'::appointment_status])))`),
	index("appointments_facility_active_schedule_idx").using("btree", table.facilityId.asc().nullsLast(), table.appointmentDate.asc().nullsLast(), table.appointmentTime.asc().nullsLast()).where(sql`(deleted_at IS NULL)`),
	index("appointments_facility_date_idx").using("btree", table.facilityId.asc().nullsLast(), table.appointmentDate.asc().nullsLast()),
	index("appointments_patient_active_schedule_idx").using("btree", table.patientUserId.asc().nullsLast(), table.appointmentDate.desc().nullsLast(), table.appointmentTime.desc().nullsLast(), table.id.desc().nullsLast()).where(sql`(deleted_at IS NULL)`),
	index("appointments_patient_date_idx").using("btree", table.patientUserId.asc().nullsLast(), table.appointmentDate.asc().nullsLast()),
	uniqueIndex("appointments_reference_code_unique").using("btree", table.referenceCode.asc().nullsLast()),
]);

export const countries = pgTable("countries", {
	id: integer().primaryKey(),
	numCode: integer("num_code").notNull(),
	alpha2Code: varchar("alpha_2_code", { length: 255 }).notNull(),
	alpha3Code: varchar("alpha_3_code", { length: 255 }).notNull(),
	countryName: varchar("country_name", { length: 255 }).notNull(),
	nationality: varchar({ length: 255 }).notNull(),
}, (table) => [
	index("IDX_69c6da9574151020d186279419").using("btree", table.alpha2Code.asc().nullsLast()),
	index("IDX_9f88595b715818e292be347225").using("btree", table.alpha3Code.asc().nullsLast()),
	index("IDX_d0fbe9f375713a00970bf33443").using("btree", table.numCode.asc().nullsLast()),
]);

export const doctorFacilities = pgTable("doctor_facilities", {
	id: integer().primaryKey().generatedByDefaultAsIdentity(),
	doctorId: integer("doctor_id").references(() => doctors.id),
	facilityId: integer("facility_id").references(() => facilities.id),
	isActive: boolean("is_active"),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }),
}, (table) => [
	uniqueIndex("doctor_facilities_doctor_facility_unique").using("btree", table.doctorId.asc().nullsLast(), table.facilityId.asc().nullsLast()),
	index("doctor_facilities_facility_idx").using("btree", table.facilityId.asc().nullsLast()),
]);

export const doctorSchedules = pgTable("doctor_schedules", {
	closedAt: timestamp("closed_at", { withTimezone: true }),
	appointmentMinutes: integer("appointment_minutes"),
	presetId: integer("preset_id").references(() => doctorSchedulePresets.id),
	id: integer().primaryKey(),
	facilityId: integer("facility_id").references(() => facilities.id, { onDelete: "cascade" } ),
	doctorId: integer("doctor_id"),
	pairedNurseUserId: bigint("paired_nurse_user_id", { mode: 'number' }).references(() => users.id, { onDelete: "set null" } ),
	scheduledDate: date("scheduled_date"),
	timeIn: time("time_in", { precision: 6 }),
	timeOut: time("time_out", { precision: 6 }),
	maxSlot: smallint("max_slot"),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }),
}, (table) => [
	check("doctor_schedules_appointment_minutes_check",sql`appointment_minutes BETWEEN 1 AND 1439`),
	index("doctor_schedules_preset_idx").on(table.presetId).where(sql`preset_id IS NOT NULL`),
	index("doctor_schedules_doctor_date_idx").using("btree", table.doctorId.asc().nullsLast(), table.scheduledDate.asc().nullsLast()),
	index("doctor_schedules_facility_date_idx").using("btree", table.facilityId.asc().nullsLast(), table.scheduledDate.asc().nullsLast()),
	index("doctor_schedules_facility_date_nurse_idx").using("btree", table.facilityId.asc().nullsLast(), table.scheduledDate.asc().nullsLast(), table.pairedNurseUserId.asc().nullsLast()),
]);

export const doctors = pgTable("doctors", {
	id: integer().primaryKey().generatedByDefaultAsIdentity(),
	userId: bigint("user_id", { mode: 'number' }).references(() => users.id, { onDelete: "cascade" } ),
	specializationId: smallint("specialization_id").notNull().references(() => specializations.id, { onDelete: "cascade" } ),
	isActive: boolean("is_active"),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }),
	deletedAt: timestamp("deleted_at", { precision: 6, withTimezone: true }),
}, (table) => [
	index("doctors_specialization_active_idx").using("btree", table.specializationId.asc().nullsLast()).where(sql`(is_active IS TRUE)`),
	uniqueIndex("doctors_user_unique").using("btree", table.userId.asc().nullsLast()),
]);

export const eventLogs = pgTable("event_logs", {
	id: bigint({ mode: 'number' }).primaryKey().generatedByDefaultAsIdentity({ name: "event_logs_id_seq1" }),
	actorUserId: bigint("actor_user_id", { mode: 'number' }).references(() => users.id, { onDelete: "set null" } ),
	facilityId: integer("facility_id").references(() => facilities.id, { onDelete: "set null" } ),
	eventType: varchar("event_type", { length: 80 }).notNull(),
	method: varchar({ length: 8 }).notNull(),
	path: varchar({ length: 255 }).notNull(),
	statusCode: smallint("status_code").notNull(),
	metadata: jsonb().default({}).notNull(),
	occurredAt: timestamp("occurred_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	index("event_logs_facility_occurred_idx").using("btree", table.facilityId.asc().nullsLast(), table.occurredAt.desc().nullsFirst()),
	index("event_logs_occurred_idx").using("btree", table.occurredAt.desc().nullsFirst()),
]);

export const facilities = pgTable("facilities", {
	id: integer().primaryKey().generatedByDefaultAsIdentity(),
	organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" } ),
	code: varchar({ length: 4 }),
	facilityTypeId: smallint("facility_type_id").notNull().references(() => facilityTypes.id),
	name: varchar({ length: 255 }).notNull(),
	address: text().notNull(),
	cityMunicipality: varchar("city_municipality", { length: 255 }),
	province: varchar({ length: 255 }),
	mobileNumber: varchar("mobile_number", { length: 14 }).notNull(),
	landlineNumber: varchar("landline_number", { length: 14 }).notNull(),
	emailAddress: text("email_address").notNull(),
	openTime: time("open_time", { precision: 6 }).notNull(),
	closingTime: time("closing_time", { precision: 6 }).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
});

export const facilityTemplates = pgTable("facility_templates", {
	id: integer().primaryKey().generatedByDefaultAsIdentity(),
	facilityId: integer("facility_id").notNull().references(() => facilities.id, { onDelete: "cascade" } ),
	templateDefinitionId: integer("template_definition_id").notNull().references(() => templateDefinitions.id),
	subjectTemplate: text("subject_template"),
	htmlTemplate: text("html_template").notNull(),
	sourceDefinitionVersion: integer("source_definition_version").notNull(),
	revision: integer().default(1).notNull(),
	lastResetAt: timestamp("last_reset_at", { precision: 6, withTimezone: true }),
	updatedByUserId: bigint("updated_by_user_id", { mode: 'number' }).references(() => users.id),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	unique("facility_templates_facility_id_template_definition_id_key").on(table.facilityId, table.templateDefinitionId),]);

export const facilityTypes = pgTable("facility_types", {
	id: smallint().primaryKey().generatedByDefaultAsIdentity(),
	name: varchar({ length: 255 }),
	description: varchar({ length: 255 }),
});

export const fileDownloadPermissions = pgTable("file_download_permissions", {
	fileId: uuid("file_id").notNull().references(() => uploadedFiles.id, { onDelete: "cascade" } ),
	userId: bigint("user_id", { mode: 'number' }).notNull().references(() => users.id, { onDelete: "cascade" } ),
	grantedByUserId: bigint("granted_by_user_id", { mode: 'number' }).notNull().references(() => users.id),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	primaryKey({ columns: [table.fileId, table.userId], name: "file_download_permissions_pkey"}),
	index("file_download_permissions_user_idx").using("btree", table.userId.asc().nullsLast(), table.fileId.asc().nullsLast()),
]);

export const notifications = pgTable("notifications", {
	id: uuid().defaultRandom().primaryKey(),
	recipientUserId: bigint("recipient_user_id", { mode: 'number' }).notNull().references(() => users.id, { onDelete: "cascade" } ),
	actorUserId: bigint("actor_user_id", { mode: 'number' }).references(() => users.id, { onDelete: "set null" } ),
	facilityId: integer("facility_id").references(() => facilities.id, { onDelete: "set null" } ),
	scope: varchar({ length: 16 }).notNull(),
	type: varchar({ length: 100 }).notNull(),
	title: varchar({ length: 160 }).notNull(),
	body: varchar({ length: 500 }).notNull(),
	resourceType: varchar("resource_type", { length: 100 }).notNull(),
	resourceId: varchar("resource_id", { length: 100 }).notNull(),
	readAt: timestamp("read_at", { precision: 6, withTimezone: true }),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	index("notifications_recipient_created_idx").using("btree", table.recipientUserId.asc().nullsLast(), table.createdAt.desc().nullsFirst()),
	index("notifications_recipient_unread_idx").using("btree", table.recipientUserId.asc().nullsLast()).where(sql`(read_at IS NULL)`),
]);

export const organizations = pgTable("organizations", {
	id: integer().primaryKey().generatedByDefaultAsIdentity(),
	organizationType: organizationType("organization_type").notNull(),
	name: varchar({ length: 255 }).notNull(),
	contactEmail: varchar("contact_email", { length: 255 }).notNull(),
	contactNumber: varchar("contact_number", { length: 14 }).notNull(),
	contactProvince: varchar("contact_province", { length: 255 }),
	contactMunicipalityOrCity: varchar("contact_municipality_or_city", { length: 255 }),
	contactBarangay: varchar("contact_barangay", { length: 255 }),
	contactAddress1: text("contact_address_1"),
	contactAddress2: text("contact_address_2"),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).default(sql`now()`),
});

export const person = pgTable("person", {
	id: bigint({ mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
	firstName: varchar("first_name", { length: 255 }).notNull(),
	middleName: varchar("middle_name", { length: 255 }),
	lastName: varchar("last_name", { length: 255 }).notNull(),
	dateOfBirth: varchar("date_of_birth", { length: 255 }).notNull(),
	gender: genderType(),
	nationality: varchar({ length: 255 }),
	country: varchar({ length: 255 }).notNull(),
	religion: varchar({ length: 255 }),
	address: varchar({ length: 255 }),
	cityMunicipality: varchar("city_municipality", { length: 255 }),
	province: varchar({ length: 255 }),
	mobileNumber: varchar("mobile_number", { length: 14 }),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }),
	deletedAt: timestamp("deleted_at", { precision: 6, withTimezone: true }),
});

export const phBarangays = pgTable("ph_barangays", {
	barangayId: integer("barangay_id").primaryKey(),
	municipalityId: integer("municipality_id").notNull().references(() => phMunicipalities.municipalityId),
	barangayName: varchar("barangay_name", { length: 255 }).notNull(),
}, (table) => [
	index("fk_municipality_barangay_municipality_id_foreign").using("btree", table.municipalityId.asc().nullsLast()),
]);

export const phMunicipalities = pgTable("ph_municipalities", {
	municipalityId: integer("municipality_id").primaryKey(),
	provinceId: integer("province_id").notNull().references(() => phProvinces.provinceId),
	municipalityName: varchar("municipality_name", { length: 255 }).notNull(),
}, (table) => [
	index("fk_province_municipality_province_id_foreign").using("btree", table.provinceId.asc().nullsLast()),
]);

export const phPostalCodes = pgTable("ph_postal_codes", {
	postalId: integer("postal_id").primaryKey(),
	postalCode: varchar("postal_code", { length: 10 }),
	region: varchar({ length: 100 }),
	province: varchar({ length: 100 }),
	municipality: varchar({ length: 100 }),
	barangay: varchar({ length: 100 }),
	location: varchar({ length: 255 }),
});

export const phProvinces = pgTable("ph_provinces", {
	provinceId: integer("province_id").primaryKey(),
	regionId: integer("region_id").notNull().references(() => phRegions.regionId),
	provinceName: varchar("province_name", { length: 255 }).notNull(),
}, (table) => [
	index("fk_region_province_region_id_foreign").using("btree", table.regionId.asc().nullsLast()),
]);

export const phRegions = pgTable("ph_regions", {
	regionId: integer("region_id").primaryKey(),
	regionName: varchar("region_name", { length: 255 }).notNull(),
	regionDescription: text("region_description").notNull(),
	regionAbbr: varchar("region_abbr", { length: 10 }),
});

export const realtimeEvents = pgTable("realtime_events", {
	id: uuid().primaryKey(),
	seq: bigint({ mode: 'number' }).generatedByDefaultAsIdentity().notNull(),
	eventType: varchar("event_type", { length: 100 }).notNull(),
	version: smallint().default(1).notNull(),
	action: varchar({ length: 32 }).notNull(),
	scope: varchar({ length: 16 }).notNull(),
	facilityId: integer("facility_id").references(() => facilities.id, { onDelete: "set null" } ),
	subjectUserId: bigint("subject_user_id", { mode: 'number' }).references(() => users.id, { onDelete: "set null" } ),
	resourceType: varchar("resource_type", { length: 100 }).notNull(),
	resourceId: varchar("resource_id", { length: 100 }).notNull(),
	invalidates: jsonb().default([]).notNull(),
	actorUserId: bigint("actor_user_id", { mode: 'number' }).references(() => users.id, { onDelete: "set null" } ),
	occurredAt: timestamp("occurred_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	expiresAt: timestamp("expires_at", { precision: 6, withTimezone: true }).notNull(),
	publishedAt: timestamp("published_at", { precision: 6, withTimezone: true }),
}, (table) => [
	index("realtime_events_expires_idx").using("btree", table.expiresAt.asc().nullsLast()),
	uniqueIndex("realtime_events_seq_unique").using("btree", table.seq.asc().nullsLast()),
	index("realtime_events_scope_facility_idx").using("btree", table.scope.asc().nullsLast(), table.facilityId.asc().nullsLast(), table.occurredAt.desc().nullsFirst()),
]);

export const recurringAppointments = pgTable("recurring_appointments", {
	id: integer().primaryKey().generatedByDefaultAsIdentity(),
	patientUserId: integer("patient_user_id").notNull().references(() => users.id),
	scheduleType: recurringType("schedule_type").notNull(),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }),
});

export const roles = pgTable("roles", {
	id: smallint().primaryKey().generatedByDefaultAsIdentity(),
	code: varchar({ length: 255 }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	description: text(),
});

export const specializations = pgTable("specializations", {
	id: smallint().primaryKey().generatedByDefaultAsIdentity(),
	name: text().notNull(),
	description: text(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
});

export const staffFacilities = pgTable("staff_facilities", {
	id: integer().primaryKey().generatedByDefaultAsIdentity(),
	userId: bigint("user_id", { mode: 'number' }).notNull().references(() => users.id),
	facilityId: integer("facility_id").notNull().references(() => facilities.id),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	index("staff_facilities_facility_active_user_idx").using("btree", table.facilityId.asc().nullsLast(), table.userId.asc().nullsLast()).where(sql`(is_active IS TRUE)`),
	unique("staff_facilities_user_facility_unique").on(table.userId, table.facilityId),]);

export const templateDefinitions = pgTable("template_definitions", {
	id: integer().primaryKey().generatedByDefaultAsIdentity(),
	slug: varchar({ length: 100 }).notNull(),
	scope: templateScope().notNull(),
	kind: templateKind().notNull(),
	name: varchar({ length: 255 }).notNull(),
	description: text().notNull(),
	subjectTemplate: text("subject_template"),
	defaultHtml: text("default_html").notNull(),
	dataContractKey: varchar("data_contract_key", { length: 100 }).notNull(),
	isSystem: boolean("is_system").default(true).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	currentVersion: integer("current_version").default(1).notNull(),
	createdByUserId: bigint("created_by_user_id", { mode: 'number' }).references(() => users.id),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	unique("template_definitions_slug_key").on(table.slug),]);

export const templateRevisions = pgTable("template_revisions", {
	id: bigint({ mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
	templateDefinitionId: integer("template_definition_id").references(() => templateDefinitions.id),
	facilityTemplateId: integer("facility_template_id").references(() => facilityTemplates.id),
	action: varchar({ length: 30 }).notNull(),
	beforeHash: varchar("before_hash", { length: 64 }),
	afterHash: varchar("after_hash", { length: 64 }),
	sourceDefinitionVersion: integer("source_definition_version"),
	actorUserId: bigint("actor_user_id", { mode: 'number' }).references(() => users.id),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
});

export const uploadedFiles = pgTable("uploaded_files", {
	id: uuid().defaultRandom().primaryKey(),
	storageKey: varchar("storage_key", { length: 500 }).notNull(),
	originalFilename: varchar("original_filename", { length: 255 }).notNull(),
	generatedFilename: varchar("generated_filename", { length: 255 }).notNull(),
	mimeType: varchar("mime_type", { length: 150 }).notNull(),
	extension: varchar({ length: 20 }).notNull(),
	sizeBytes: bigint("size_bytes", { mode: 'number' }).notNull(),
	checksum: varchar({ length: 64 }).notNull(),
	uploadedByUserId: bigint("uploaded_by_user_id", { mode: 'number' }).notNull().references(() => users.id),
	accessType: fileAccessType("access_type").default("private").notNull(),
	templateDefinitionId: integer("template_definition_id").references(() => templateDefinitions.id),
	facilityTemplateId: integer("facility_template_id").references(() => facilityTemplates.id),
	uploadedAt: timestamp("uploaded_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
	deletedAt: timestamp("deleted_at", { precision: 6, withTimezone: true }),
	deletedByUserId: bigint("deleted_by_user_id", { mode: 'number' }).references(() => users.id),
}, (table) => [
	index("uploaded_files_owner_active_idx").using("btree", table.uploadedByUserId.asc().nullsLast(), table.deletedAt.asc().nullsLast()),
	index("uploaded_files_owner_active_uploaded_idx").using("btree", table.uploadedByUserId.asc().nullsLast(), table.uploadedAt.desc().nullsLast()).where(sql`(deleted_at IS NULL)`),
]);

export const userActivity = pgTable("user_activity", {
	userId: bigint("user_id", { mode: 'number' }).primaryKey().references(() => users.id, { onDelete: "cascade" } ),
	role: activityRole().notNull(),
	facilityId: integer("facility_id").references(() => facilities.id, { onDelete: "set null" } ),
	lastSeenAt: timestamp("last_seen_at", { precision: 6, withTimezone: true }).default(sql`now()`).notNull(),
}, (table) => [
	index("user_activity_last_seen_idx").using("btree", table.lastSeenAt.desc().nullsFirst()),
]);

export const userRoles = pgTable("user_roles", {
	id: integer().primaryKey().generatedByDefaultAsIdentity(),
	userId: integer("user_id").references(() => users.id),
	roleId: smallint("role_id").references(() => roles.id),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }),
	deletedAt: timestamp("deleted_at", { precision: 6, withTimezone: true }),
}, (table) => [
	index("user_roles_active_user_role_idx").using("btree", table.userId.asc().nullsLast(), table.roleId.asc().nullsLast()).where(sql`(deleted_at IS NULL)`),
]);

export const users = pgTable("users", {
	id: bigint({ mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
	emailAddress: varchar("email_address", { length: 255 }).notNull(),
	passwordHash: text("password_hash").notNull(),
	avatarUrl: text("avatar_url"),
	sessionVersion: integer("session_version").default(0).notNull(),
	rememberToken: text("remember_token"),
	isActive: boolean("is_active").notNull(),
	displayName: varchar("display_name", { length: 255 }).notNull(),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }),
	lastLoginAt: timestamp("last_login_at", { precision: 6, withTimezone: true }),
	personId: bigint("person_id", { mode: 'number' }).references(() => person.id),
	theme: varchar({ length: 10 }).default("light").notNull(),
	profileCompleted: boolean("profile_completed").default(true).notNull(),
	rememberTokenExpiresAt: timestamp("remember_token_expires_at", { precision: 6, withTimezone: true }),
	rememberTokenPersistent: boolean("remember_token_persistent").default(false).notNull(),
	deletedAt: timestamp("deleted_at", { precision: 6, withTimezone: true }),
}, (table) => [
	uniqueIndex("users_email_address_unique").using("btree", table.emailAddress.asc().nullsLast()),
	uniqueIndex("users_person_unique").using("btree", table.personId.asc().nullsLast()),
	index("users_email_lower_idx").using("btree", sql`lower(email_address)`),
	uniqueIndex("users_email_lower_unique").using("btree", sql`lower(email_address)`),
]);


/** Same-facility handoffs retain a minimal, selected clinical disclosure. */
export const careReferrals = pgTable(
    'care_referrals',
    {
        destinationFacilityId:integer('destination_facility_id').notNull().references(()=>facilities.id),
        destinationAppointmentId:bigint('destination_appointment_id',{mode:'number'}).references(()=>appointments.id),
        id: uuid().primaryKey(),
        appointmentId: bigint('appointment_id', { mode: 'number' })
            .notNull()
            .references(() => appointments.id),
        facilityId: integer('facility_id')
            .notNull()
            .references(() => facilities.id),
        patientUserId: bigint('patient_user_id', { mode: 'number' })
            .notNull()
            .references(() => users.id),
        senderDoctorId: integer('sender_doctor_id')
            .notNull()
            .references(() => doctors.id),
        receiverDoctorId: integer('receiver_doctor_id')
            .notNull()
            .references(() => doctors.id),
        status: varchar({ length: 16 }).notNull().default('pending'),
        snapshot: jsonb().notNull(),
        medications: text().notNull().default(''),
        symptoms: text().notNull(),
        historySummary: text('history_summary').notNull().default(''),
        patientAcceptedAt: timestamp('patient_accepted_at', { withTimezone: true }),
        doctorAcceptedAt: timestamp('doctor_accepted_at', { withTimezone: true }),
        transferredAt: timestamp('transferred_at', { withTimezone: true }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        check('care_referrals_status_check',sql`status IN ('pending','accepted','declined','cancelled')`),
        check('care_referrals_check',sql`sender_doctor_id <> receiver_doctor_id`),
        uniqueIndex('care_referrals_one_pending_visit')
            .on(t.appointmentId)
            .where(sql`status='pending'`),
        uniqueIndex('care_referrals_destination_visit').on(t.destinationAppointmentId).where(sql`destination_appointment_id IS NOT NULL`),
        index('care_referrals_destination_inbox').on(t.receiverDoctorId,t.destinationFacilityId,t.createdAt.desc()),
        index('care_referrals_source_history').on(t.appointmentId,t.transferredAt.desc()).where(sql`status='accepted'`),
        index('care_referrals_patient').on(t.patientUserId, t.createdAt.desc()),
        index('care_referrals_receiver').on(t.receiverDoctorId, t.facilityId, t.createdAt.desc()),
    ],
);
export const careReferralFiles = pgTable(
    'care_referral_files',
    {
        referralId: uuid('referral_id')
            .notNull()
            .references(() => careReferrals.id),
        fileId: uuid('file_id')
            .notNull()
            .references(() => uploadedFiles.id),
    },
    (t) => [primaryKey({ columns: [t.referralId, t.fileId] })],
);
export const careReferralEvents = pgTable('care_referral_events', {
    id: bigint({ mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
    referralId: uuid('referral_id')
        .notNull()
        .references(() => careReferrals.id),
    actorUserId: bigint('actor_user_id', { mode: 'number' }).references(() => users.id),
    action: varchar({ length: 32 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
export const careReferralOutcomes = pgTable('care_referral_outcomes', {
    referralId: uuid('referral_id')
        .primaryKey()
        .references(() => careReferrals.id),
    authorDoctorId: integer('author_doctor_id')
        .notNull()
        .references(() => doctors.id),
    outcome: jsonb().notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true }).notNull().defaultNow(),
});

export const doctorSchedulePresets = pgTable(
    'doctor_schedule_presets',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        facilityId: integer('facility_id')
            .notNull()
            .references(() => facilities.id),
        doctorId: integer('doctor_id')
            .notNull()
            .references(() => doctors.id),
        pairedNurseUserId: bigint('paired_nurse_user_id', { mode: 'number' }).references(() => users.id, { onDelete: 'set null' }),
        startsOn: date('starts_on').notNull(),
        weekdays: integer().array().notNull(),
        timeBlocks: jsonb('time_blocks').notNull(),
        maxSlot: smallint('max_slot').notNull(),
        generatedThrough: date('generated_through'),
        isActive: boolean('is_active').notNull().default(true),
        createdByUserId: bigint('created_by_user_id', { mode: 'number' })
            .notNull()
            .references(() => users.id),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
        index('doctor_schedule_presets_active_facility_idx')
            .on(table.facilityId)
            .where(sql`is_active=true`),
        check(
            'doctor_schedule_presets_weekdays_check',
            sql`cardinality(weekdays) BETWEEN 1 AND 7 AND weekdays <@ ARRAY[0,1,2,3,4,5,6]`,
        ),
        check(
            'doctor_schedule_presets_time_blocks_check',
            sql`jsonb_typeof(time_blocks)='array' AND jsonb_array_length(time_blocks) BETWEEN 1 AND 12`,
        ),
        check('doctor_schedule_presets_max_slot_check', sql`max_slot>=0`),
    ],
);

export const appointmentRelocations = pgTable(
    'appointment_relocations',
    {
        id: uuid().primaryKey().defaultRandom(),
        appointmentId: bigint('appointment_id', { mode: 'number' })
            .notNull()
            .references(() => appointments.id),
        patientUserId: bigint('patient_user_id', { mode: 'number' })
            .notNull()
            .references(() => users.id),
        facilityId: integer('facility_id')
            .notNull()
            .references(() => facilities.id),
        doctorId: integer('doctor_id')
            .notNull()
            .references(() => doctors.id),
        proposedDate: date('proposed_date').notNull(),
        proposedTime: time('proposed_time').notNull(),
        sourceDate: date('source_date').notNull(),
        sourceTime: time('source_time').notNull(),
        sourceStatus: text('source_status').notNull(),
        reason: text().notNull(),
        note: clinicalText('note', 'appointment_relocations.note').notNull().default(''),
        createdByUserId: bigint('created_by_user_id', { mode: 'number' })
            .notNull()
            .references(() => users.id),
        patientAcceptedAt: timestamp('patient_accepted_at', { withTimezone: true }),
        doctorAcceptedAt: timestamp('doctor_accepted_at', { withTimezone: true }),
        status: text().notNull().default('pending'),
        replacementAppointmentId: bigint('replacement_appointment_id', { mode: 'number' }).references(
            () => appointments.id,
        ),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        decidedAt: timestamp('decided_at', { withTimezone: true }),
    },
    (table) => [
        uniqueIndex('appointment_relocations_one_pending_idx')
            .on(table.appointmentId)
            .where(sql`status='pending'`),
        index('appointment_relocations_appointment_idx').on(table.appointmentId),
        index('appointment_relocations_replacement_idx').on(table.replacementAppointmentId).where(sql`replacement_appointment_id IS NOT NULL`),
        index('appointment_relocations_patient_idx').on(table.patientUserId, table.createdAt.desc()),
        index('appointment_relocations_doctor_idx').on(table.doctorId, table.facilityId, table.createdAt.desc()),
        check('appointment_relocations_status_check', sql`status IN ('pending','accepted','declined','cancelled')`),
        check('appointment_relocations_reason_check', sql`reason IN ('overtime','cancellation','referral','other')`),
    ],
);

export const facilityRequests = pgTable(
    'facility_requests',
    {
        id: uuid().primaryKey().defaultRandom(),
        facilityId: integer('facility_id')
            .notNull()
            .references(() => facilities.id),
        requesterUserId: bigint('requester_user_id', { mode: 'number' })
            .notNull()
            .references(() => users.id),
        category: varchar({ length: 24 }).notNull(),
        subject: varchar({ length: 120 }).notNull(),
        message: text().notNull(),
        startsOn: date('starts_on'),
        endsOn: date('ends_on'),
        status: varchar({ length: 16 }).notNull().default('open'),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
        index('facility_requests_facility_created_idx').on(table.facilityId, table.createdAt.desc()),
        index('facility_requests_sender_created_idx').on(
            table.requesterUserId,
            table.facilityId,
            table.createdAt.desc(),
        ),
        check(
            'facility_requests_category_check',
            sql`category IN ('leave','off_day','schedule_conflict','update','other')`,
        ),
        check('facility_requests_subject_check', sql`length(trim(subject)) > 0`),
        check('facility_requests_message_check', sql`length(trim(message)) BETWEEN 1 AND 2000`),
        check('facility_requests_status_check', sql`status IN ('open','in_review','resolved','declined')`),
        check(
            'facility_requests_check',
            sql`(starts_on IS NULL AND ends_on IS NULL) OR (starts_on IS NOT NULL AND ends_on IS NOT NULL AND ends_on >= starts_on)`,
        ),
    ],
);
export const facilityRequestReplies = pgTable(
    'facility_request_replies',
    {
        id: uuid().primaryKey().defaultRandom(),
        requestId: uuid('request_id')
            .notNull()
            .references(() => facilityRequests.id, { onDelete: 'cascade' }),
        authorUserId: bigint('author_user_id', { mode: 'number' })
            .notNull()
            .references(() => users.id),
        authorRole: varchar('author_role', { length: 16 }).notNull(),
        message: text().notNull(),
        status: varchar({ length: 16 }).notNull(),
        createdAt: timestamp('created_at', { withTimezone: true })
            .notNull()
            .default(sql`clock_timestamp()`),
    },
    (table) => [
        index('facility_request_replies_thread_idx').on(table.requestId, table.createdAt),
        check('facility_request_replies_author_role_check', sql`author_role IN ('admin','doctor','nurse','staff')`),
        check('facility_request_replies_message_check', sql`length(trim(message)) BETWEEN 1 AND 2000`),
        check('facility_request_replies_status_check', sql`status IN ('open','in_review','resolved','declined')`),
    ],
);
