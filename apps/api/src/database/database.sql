/*
 Navicat Premium Data Transfer

 Source Server         : PostgreSQL
 Source Server Type    : PostgreSQL
 Source Server Version : 180004
 Source Host           : localhost:5432
 Source Catalog        : medqueue
 Source Schema         : public

 Target Server Type    : PostgreSQL
 Target Server Version : 180004
 File Encoding         : 65001

 Date: 17/10/2026 22:02:43
*/


-- ----------------------------
-- Type structure for activity_role
-- ----------------------------
DROP TYPE IF EXISTS "public"."activity_role";
CREATE TYPE "public"."activity_role" AS ENUM (
  'root',
  'admin',
  'doctor',
  'nurse',
  'staff',
  'patient'
);
ALTER TYPE "public"."activity_role" OWNER TO "postgres";

-- ----------------------------
-- Type structure for appointment_status
-- ----------------------------
DROP TYPE IF EXISTS "public"."appointment_status";
CREATE TYPE "public"."appointment_status" AS ENUM (
  'pending',
  'confirmed',
  'ongoing',
  'completed',
  'cancelled'
);
ALTER TYPE "public"."appointment_status" OWNER TO "postgres";

-- ----------------------------
-- Type structure for file_access_type
-- ----------------------------
DROP TYPE IF EXISTS "public"."file_access_type";
CREATE TYPE "public"."file_access_type" AS ENUM (
  'public',
  'private'
);
ALTER TYPE "public"."file_access_type" OWNER TO "postgres";

-- ----------------------------
-- Type structure for gender_type
-- ----------------------------
DROP TYPE IF EXISTS "public"."gender_type";
CREATE TYPE "public"."gender_type" AS ENUM (
  'male',
  'female',
  'not-specified'
);
ALTER TYPE "public"."gender_type" OWNER TO "postgres";

-- ----------------------------
-- Type structure for organization_type
-- ----------------------------
DROP TYPE IF EXISTS "public"."organization_type";
CREATE TYPE "public"."organization_type" AS ENUM (
  'public',
  'private',
  'non-profit'
);
ALTER TYPE "public"."organization_type" OWNER TO "postgres";

-- ----------------------------
-- Type structure for recurring_type
-- ----------------------------
DROP TYPE IF EXISTS "public"."recurring_type";
CREATE TYPE "public"."recurring_type" AS ENUM (
  'daily',
  'weekly',
  'monthly',
  'yearly'
);
ALTER TYPE "public"."recurring_type" OWNER TO "postgres";

-- ----------------------------
-- Type structure for template_kind
-- ----------------------------
DROP TYPE IF EXISTS "public"."template_kind";
CREATE TYPE "public"."template_kind" AS ENUM (
  'email',
  'report'
);
ALTER TYPE "public"."template_kind" OWNER TO "postgres";

-- ----------------------------
-- Type structure for template_scope
-- ----------------------------
DROP TYPE IF EXISTS "public"."template_scope";
CREATE TYPE "public"."template_scope" AS ENUM (
  'facility',
  'global'
);
ALTER TYPE "public"."template_scope" OWNER TO "postgres";

-- ----------------------------
-- Sequence structure for announcement_types_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."announcement_types_id_seq";
CREATE SEQUENCE "public"."announcement_types_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 32767
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for announcements_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."announcements_id_seq";
CREATE SEQUENCE "public"."announcements_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for appointment_outcomes_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."appointment_outcomes_id_seq";
CREATE SEQUENCE "public"."appointment_outcomes_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for appointment_patient_vitals_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."appointment_patient_vitals_id_seq";
CREATE SEQUENCE "public"."appointment_patient_vitals_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for appointments_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."appointments_id_seq";
CREATE SEQUENCE "public"."appointments_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for doctor_facilities_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."doctor_facilities_id_seq";
CREATE SEQUENCE "public"."doctor_facilities_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for doctors_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."doctors_id_seq";
CREATE SEQUENCE "public"."doctors_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for event_logs_id_seq1
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."event_logs_id_seq1";
CREATE SEQUENCE "public"."event_logs_id_seq1" 
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for facilities_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."facilities_id_seq";
CREATE SEQUENCE "public"."facilities_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for facility_templates_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."facility_templates_id_seq";
CREATE SEQUENCE "public"."facility_templates_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for facility_types_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."facility_types_id_seq";
CREATE SEQUENCE "public"."facility_types_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 32767
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for organizations_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."organizations_id_seq";
CREATE SEQUENCE "public"."organizations_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for person_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."person_id_seq";
CREATE SEQUENCE "public"."person_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for recurring_appointments_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."recurring_appointments_id_seq";
CREATE SEQUENCE "public"."recurring_appointments_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for roles_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."roles_id_seq";
CREATE SEQUENCE "public"."roles_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 32767
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for specializations_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."specializations_id_seq";
CREATE SEQUENCE "public"."specializations_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 32767
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for staff_facilities_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."staff_facilities_id_seq";
CREATE SEQUENCE "public"."staff_facilities_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for template_definitions_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."template_definitions_id_seq";
CREATE SEQUENCE "public"."template_definitions_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for template_revisions_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."template_revisions_id_seq";
CREATE SEQUENCE "public"."template_revisions_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for user_roles_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."user_roles_id_seq";
CREATE SEQUENCE "public"."user_roles_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
CACHE 1;

-- ----------------------------
-- Sequence structure for users_id_seq
-- ----------------------------
DROP SEQUENCE IF EXISTS "public"."users_id_seq";
CREATE SEQUENCE "public"."users_id_seq" 
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
CACHE 1;

-- ----------------------------
-- Table structure for announcement_reads
-- ----------------------------
DROP TABLE IF EXISTS "public"."announcement_reads";
CREATE TABLE "public"."announcement_reads" (
  "announcement_id" int8 NOT NULL,
  "user_id" int8 NOT NULL,
  "read_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for announcement_types
-- ----------------------------
DROP TABLE IF EXISTS "public"."announcement_types";
CREATE TABLE "public"."announcement_types" (
  "id" int2 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 32767
START 1
),
  "code" varchar(32) COLLATE "pg_catalog"."default" NOT NULL,
  "name" varchar(64) COLLATE "pg_catalog"."default" NOT NULL,
  "description" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "icon" varchar(32) COLLATE "pg_catalog"."default" NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for announcements
-- ----------------------------
DROP TABLE IF EXISTS "public"."announcements";
CREATE TABLE "public"."announcements" (
  "id" int8 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
),
  "announcement_type_id" int2 NOT NULL,
  "facility_id" int4,
  "created_by_user_id" int8 NOT NULL,
  "title" varchar(160) COLLATE "pg_catalog"."default" NOT NULL,
  "html_content" text COLLATE "pg_catalog"."default" NOT NULL,
  "published_at" timestamptz(6) NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT now(),
  "updated_at" timestamptz(6) NOT NULL DEFAULT now(),
  "deleted_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for appointment_outcomes
-- ----------------------------
DROP TABLE IF EXISTS "public"."appointment_outcomes";
CREATE TABLE "public"."appointment_outcomes" (
  "id" int8 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
),
  "appointment_id" int8 NOT NULL,
  "diagnosis" text COLLATE "pg_catalog"."default" NOT NULL,
  "prescription" text COLLATE "pg_catalog"."default" NOT NULL,
  "created_at" timestamptz(6),
  "updated_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for appointment_patient_vitals
-- ----------------------------
DROP TABLE IF EXISTS "public"."appointment_patient_vitals";
CREATE TABLE "public"."appointment_patient_vitals" (
  "id" int8 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
),
  "appointment_id" int8 NOT NULL,
  "heart_rate" int2,
  "blood_oxygen_level" int2,
  "temperature" int2,
  "weight" float4,
  "blood_glucose" varchar(255) COLLATE "pg_catalog"."default",
  "blood_pressure" varchar(255) COLLATE "pg_catalog"."default",
  "alergies" text COLLATE "pg_catalog"."default",
  "created_at" timestamptz(6),
  "updated_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for appointments
-- ----------------------------
DROP TABLE IF EXISTS "public"."appointments";
CREATE TABLE "public"."appointments" (
  "id" int8 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
),
  "facility_id" int4 NOT NULL,
  "patient_user_id" int8 NOT NULL,
  "appointed_doctor_id" int4 NOT NULL,
  "attended_doctor_id" int4,
  "status" "public"."appointment_status",
  "appointment_date" date NOT NULL,
  "appointment_time" time(6),
  "duration_minutes" int4 NOT NULL DEFAULT 30,
  "reference_code" varchar(10) COLLATE "pg_catalog"."default",
  "patient_complaints" text COLLATE "pg_catalog"."default",
  "notes" text COLLATE "pg_catalog"."default",
  "confirmed_by_id" int8,
  "is_followup" bool,
  "reschedule_reason" text COLLATE "pg_catalog"."default",
  "cancel_reason" text COLLATE "pg_catalog"."default",
  "cancelled_at" timestamptz(6),
  "created_at" timestamptz(6) NOT NULL DEFAULT now(),
  "updated_at" timestamptz(6) NOT NULL DEFAULT now(),
  "deleted_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for countries
-- ----------------------------
DROP TABLE IF EXISTS "public"."countries";
CREATE TABLE "public"."countries" (
  "id" int4 NOT NULL,
  "num_code" int4 NOT NULL,
  "alpha_2_code" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "alpha_3_code" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "country_name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "nationality" varchar(255) COLLATE "pg_catalog"."default" NOT NULL
)
;

-- ----------------------------
-- Table structure for doctor_facilities
-- ----------------------------
DROP TABLE IF EXISTS "public"."doctor_facilities";
CREATE TABLE "public"."doctor_facilities" (
  "id" int4 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
),
  "doctor_id" int4,
  "facility_id" int4,
  "is_active" bool,
  "created_at" timestamptz(6),
  "updated_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for doctor_schedules
-- ----------------------------
DROP TABLE IF EXISTS "public"."doctor_schedules";
CREATE TABLE "public"."doctor_schedules" (
  "id" int4 NOT NULL,
  "facility_id" int4,
  "doctor_id" int4,
  "scheduled_date" date,
  "time_in" time(6),
  "time_out" time(6),
  "max_slot" int2,
  "created_at" timestamptz(6),
  "updated_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for doctors
-- ----------------------------
DROP TABLE IF EXISTS "public"."doctors";
CREATE TABLE "public"."doctors" (
  "id" int4 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
),
  "user_id" int8,
  "specialization_id" int2 NOT NULL,
  "is_active" bool,
  "created_at" timestamptz(6) NOT NULL,
  "updated_at" timestamptz(6),
  "deleted_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for event_logs
-- ----------------------------
DROP TABLE IF EXISTS "public"."event_logs";
CREATE TABLE "public"."event_logs" (
  "id" int8 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
),
  "actor_user_id" int8,
  "facility_id" int4,
  "event_type" varchar(80) COLLATE "pg_catalog"."default" NOT NULL,
  "method" varchar(8) COLLATE "pg_catalog"."default" NOT NULL,
  "path" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "status_code" int2 NOT NULL,
  "metadata" "pg_catalog"."jsonb" NOT NULL DEFAULT '{}'::jsonb,
  "occurred_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for facilities
-- ----------------------------
DROP TABLE IF EXISTS "public"."facilities";
CREATE TABLE "public"."facilities" (
  "id" int4 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
),
  "organization_id" int4 NOT NULL,
  "code" varchar(4) COLLATE "pg_catalog"."default",
  "facility_type_id" int2 NOT NULL,
  "name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "address" text COLLATE "pg_catalog"."default" NOT NULL,
  "city_municipality" varchar(255) COLLATE "pg_catalog"."default",
  "province" varchar(255) COLLATE "pg_catalog"."default",
  "mobile_number" varchar(14) COLLATE "pg_catalog"."default" NOT NULL,
  "landline_number" varchar(14) COLLATE "pg_catalog"."default" NOT NULL,
  "email_address" text COLLATE "pg_catalog"."default" NOT NULL,
  "open_time" time(6) NOT NULL,
  "closing_time" time(6) NOT NULL,
  "is_active" bool NOT NULL DEFAULT true,
  "created_at" timestamptz(6) NOT NULL DEFAULT now(),
  "updated_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for facility_templates
-- ----------------------------
DROP TABLE IF EXISTS "public"."facility_templates";
CREATE TABLE "public"."facility_templates" (
  "id" int4 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
),
  "facility_id" int4 NOT NULL,
  "template_definition_id" int4 NOT NULL,
  "subject_template" text COLLATE "pg_catalog"."default",
  "html_template" text COLLATE "pg_catalog"."default" NOT NULL,
  "source_definition_version" int4 NOT NULL,
  "revision" int4 NOT NULL DEFAULT 1,
  "last_reset_at" timestamptz(6),
  "updated_by_user_id" int8,
  "created_at" timestamptz(6) NOT NULL DEFAULT now(),
  "updated_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for facility_types
-- ----------------------------
DROP TABLE IF EXISTS "public"."facility_types";
CREATE TABLE "public"."facility_types" (
  "id" int2 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 32767
START 1
),
  "name" varchar(255) COLLATE "pg_catalog"."default",
  "description" varchar(255) COLLATE "pg_catalog"."default"
)
;

-- ----------------------------
-- Table structure for file_download_permissions
-- ----------------------------
DROP TABLE IF EXISTS "public"."file_download_permissions";
CREATE TABLE "public"."file_download_permissions" (
  "file_id" "pg_catalog"."uuid" NOT NULL,
  "user_id" int8 NOT NULL,
  "granted_by_user_id" int8 NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for notifications
-- ----------------------------
DROP TABLE IF EXISTS "public"."notifications";
CREATE TABLE "public"."notifications" (
  "id" "pg_catalog"."uuid" NOT NULL DEFAULT gen_random_uuid(),
  "recipient_user_id" int8 NOT NULL,
  "actor_user_id" int8,
  "facility_id" int4,
  "scope" varchar(16) COLLATE "pg_catalog"."default" NOT NULL,
  "type" varchar(100) COLLATE "pg_catalog"."default" NOT NULL,
  "title" varchar(160) COLLATE "pg_catalog"."default" NOT NULL,
  "body" varchar(500) COLLATE "pg_catalog"."default" NOT NULL,
  "resource_type" varchar(100) COLLATE "pg_catalog"."default" NOT NULL,
  "resource_id" varchar(100) COLLATE "pg_catalog"."default" NOT NULL,
  "read_at" timestamptz(6),
  "created_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for organizations
-- ----------------------------
DROP TABLE IF EXISTS "public"."organizations";
CREATE TABLE "public"."organizations" (
  "id" int4 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
),
  "organization_type" "public"."organization_type" NOT NULL,
  "name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "contact_email" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "contact_number" varchar(14) COLLATE "pg_catalog"."default" NOT NULL,
  "contact_province" varchar(255) COLLATE "pg_catalog"."default",
  "contact_municipality_or_city" varchar(255) COLLATE "pg_catalog"."default",
  "contact_barangay" varchar(255) COLLATE "pg_catalog"."default",
  "contact_address_1" text COLLATE "pg_catalog"."default",
  "contact_address_2" text COLLATE "pg_catalog"."default",
  "is_active" bool NOT NULL DEFAULT true,
  "created_at" timestamptz(6) NOT NULL DEFAULT now(),
  "updated_at" timestamptz(6) DEFAULT now()
)
;

-- ----------------------------
-- Table structure for person
-- ----------------------------
DROP TABLE IF EXISTS "public"."person";
CREATE TABLE "public"."person" (
  "id" int8 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
),
  "first_name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "middle_name" varchar(255) COLLATE "pg_catalog"."default",
  "last_name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "date_of_birth" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "gender" "public"."gender_type",
  "nationality" varchar(255) COLLATE "pg_catalog"."default",
  "country" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "religion" varchar(255) COLLATE "pg_catalog"."default",
  "address" varchar(255) COLLATE "pg_catalog"."default",
  "city_municipality" varchar(255) COLLATE "pg_catalog"."default",
  "province" varchar(255) COLLATE "pg_catalog"."default",
  "mobile_number" varchar(14) COLLATE "pg_catalog"."default",
  "created_at" timestamptz(6),
  "updated_at" timestamptz(6),
  "deleted_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for ph_barangays
-- ----------------------------
DROP TABLE IF EXISTS "public"."ph_barangays";
CREATE TABLE "public"."ph_barangays" (
  "barangay_id" int4 NOT NULL,
  "municipality_id" int4 NOT NULL,
  "barangay_name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL
)
;

-- ----------------------------
-- Table structure for ph_municipalities
-- ----------------------------
DROP TABLE IF EXISTS "public"."ph_municipalities";
CREATE TABLE "public"."ph_municipalities" (
  "municipality_id" int4 NOT NULL,
  "province_id" int4 NOT NULL,
  "municipality_name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL
)
;

-- ----------------------------
-- Table structure for ph_postal_codes
-- ----------------------------
DROP TABLE IF EXISTS "public"."ph_postal_codes";
CREATE TABLE "public"."ph_postal_codes" (
  "postal_id" int4 NOT NULL,
  "postal_code" varchar(10) COLLATE "pg_catalog"."default",
  "region" varchar(100) COLLATE "pg_catalog"."default",
  "province" varchar(100) COLLATE "pg_catalog"."default",
  "municipality" varchar(100) COLLATE "pg_catalog"."default",
  "barangay" varchar(100) COLLATE "pg_catalog"."default",
  "location" varchar(255) COLLATE "pg_catalog"."default"
)
;

-- ----------------------------
-- Table structure for ph_provinces
-- ----------------------------
DROP TABLE IF EXISTS "public"."ph_provinces";
CREATE TABLE "public"."ph_provinces" (
  "province_id" int4 NOT NULL,
  "region_id" int4 NOT NULL,
  "province_name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL
)
;

-- ----------------------------
-- Table structure for ph_regions
-- ----------------------------
DROP TABLE IF EXISTS "public"."ph_regions";
CREATE TABLE "public"."ph_regions" (
  "region_id" int4 NOT NULL,
  "region_name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "region_description" text COLLATE "pg_catalog"."default" NOT NULL,
  "region_abbr" varchar(10) COLLATE "pg_catalog"."default"
)
;

-- ----------------------------
-- Table structure for realtime_events
-- ----------------------------
DROP TABLE IF EXISTS "public"."realtime_events";
CREATE TABLE "public"."realtime_events" (
  "id" "pg_catalog"."uuid" NOT NULL,
  "event_type" varchar(100) COLLATE "pg_catalog"."default" NOT NULL,
  "version" int2 NOT NULL DEFAULT 1,
  "action" varchar(32) COLLATE "pg_catalog"."default" NOT NULL,
  "scope" varchar(16) COLLATE "pg_catalog"."default" NOT NULL,
  "facility_id" int4,
  "subject_user_id" int8,
  "resource_type" varchar(100) COLLATE "pg_catalog"."default" NOT NULL,
  "resource_id" varchar(100) COLLATE "pg_catalog"."default" NOT NULL,
  "invalidates" "pg_catalog"."jsonb" NOT NULL DEFAULT '[]'::jsonb,
  "actor_user_id" int8,
  "occurred_at" timestamptz(6) NOT NULL DEFAULT now(),
  "expires_at" timestamptz(6) NOT NULL,
  "published_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for recurring_appointments
-- ----------------------------
DROP TABLE IF EXISTS "public"."recurring_appointments";
CREATE TABLE "public"."recurring_appointments" (
  "id" int4 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
),
  "patient_user_id" int4 NOT NULL,
  "schedule_type" "public"."recurring_type" NOT NULL,
  "created_at" timestamptz(6) NOT NULL,
  "updated_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for roles
-- ----------------------------
DROP TABLE IF EXISTS "public"."roles";
CREATE TABLE "public"."roles" (
  "id" int2 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 32767
START 1
),
  "code" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "description" text COLLATE "pg_catalog"."default"
)
;

-- ----------------------------
-- Table structure for specializations
-- ----------------------------
DROP TABLE IF EXISTS "public"."specializations";
CREATE TABLE "public"."specializations" (
  "id" int2 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 32767
START 1
),
  "name" text COLLATE "pg_catalog"."default" NOT NULL,
  "description" text COLLATE "pg_catalog"."default",
  "is_active" bool NOT NULL DEFAULT true,
  "created_at" timestamptz(6) NOT NULL DEFAULT now(),
  "updated_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for staff_facilities
-- ----------------------------
DROP TABLE IF EXISTS "public"."staff_facilities";
CREATE TABLE "public"."staff_facilities" (
  "id" int4 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
),
  "user_id" int8 NOT NULL,
  "facility_id" int4 NOT NULL,
  "is_active" bool NOT NULL DEFAULT true,
  "created_at" timestamptz(6) NOT NULL DEFAULT now(),
  "updated_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for template_definitions
-- ----------------------------
DROP TABLE IF EXISTS "public"."template_definitions";
CREATE TABLE "public"."template_definitions" (
  "id" int4 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
),
  "slug" varchar(100) COLLATE "pg_catalog"."default" NOT NULL,
  "scope" "public"."template_scope" NOT NULL,
  "kind" "public"."template_kind" NOT NULL,
  "name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "description" text COLLATE "pg_catalog"."default" NOT NULL,
  "subject_template" text COLLATE "pg_catalog"."default",
  "default_html" text COLLATE "pg_catalog"."default" NOT NULL,
  "data_contract_key" varchar(100) COLLATE "pg_catalog"."default" NOT NULL,
  "is_system" bool NOT NULL DEFAULT true,
  "is_active" bool NOT NULL DEFAULT true,
  "current_version" int4 NOT NULL DEFAULT 1,
  "created_by_user_id" int8,
  "created_at" timestamptz(6) NOT NULL DEFAULT now(),
  "updated_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for template_revisions
-- ----------------------------
DROP TABLE IF EXISTS "public"."template_revisions";
CREATE TABLE "public"."template_revisions" (
  "id" int8 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
),
  "template_definition_id" int4,
  "facility_template_id" int4,
  "action" varchar(30) COLLATE "pg_catalog"."default" NOT NULL,
  "before_hash" varchar(64) COLLATE "pg_catalog"."default",
  "after_hash" varchar(64) COLLATE "pg_catalog"."default",
  "source_definition_version" int4,
  "actor_user_id" int8,
  "created_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for uploaded_files
-- ----------------------------
DROP TABLE IF EXISTS "public"."uploaded_files";
CREATE TABLE "public"."uploaded_files" (
  "id" "pg_catalog"."uuid" NOT NULL DEFAULT gen_random_uuid(),
  "storage_key" varchar(500) COLLATE "pg_catalog"."default" NOT NULL,
  "original_filename" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "generated_filename" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "mime_type" varchar(150) COLLATE "pg_catalog"."default" NOT NULL,
  "extension" varchar(20) COLLATE "pg_catalog"."default" NOT NULL,
  "size_bytes" int8 NOT NULL,
  "checksum" varchar(64) COLLATE "pg_catalog"."default" NOT NULL,
  "uploaded_by_user_id" int8 NOT NULL,
  "access_type" "public"."file_access_type" NOT NULL DEFAULT 'private'::file_access_type,
  "template_definition_id" int4,
  "facility_template_id" int4,
  "uploaded_at" timestamptz(6) NOT NULL DEFAULT now(),
  "updated_at" timestamptz(6) NOT NULL DEFAULT now(),
  "deleted_at" timestamptz(6),
  "deleted_by_user_id" int8
)
;

-- ----------------------------
-- Table structure for user_activity
-- ----------------------------
DROP TABLE IF EXISTS "public"."user_activity";
CREATE TABLE "public"."user_activity" (
  "user_id" int8 NOT NULL,
  "role" "public"."activity_role" NOT NULL,
  "facility_id" int4,
  "last_seen_at" timestamptz(6) NOT NULL DEFAULT now()
)
;

-- ----------------------------
-- Table structure for user_roles
-- ----------------------------
DROP TABLE IF EXISTS "public"."user_roles";
CREATE TABLE "public"."user_roles" (
  "id" int4 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 2147483647
START 1
),
  "user_id" int4,
  "role_id" int2,
  "created_at" timestamptz(6),
  "updated_at" timestamptz(6),
  "deleted_at" timestamptz(6)
)
;

-- ----------------------------
-- Table structure for users
-- ----------------------------
DROP TABLE IF EXISTS "public"."users";
CREATE TABLE "public"."users" (
  "id" int8 NOT NULL GENERATED BY DEFAULT AS IDENTITY (
INCREMENT 1
MINVALUE  1
MAXVALUE 9223372036854775807
START 1
),
  "email_address" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "password_hash" text COLLATE "pg_catalog"."default" NOT NULL,
  "avatar_url" text COLLATE "pg_catalog"."default",
  "remember_token" text COLLATE "pg_catalog"."default",
  "is_active" bool NOT NULL,
  "display_name" varchar(255) COLLATE "pg_catalog"."default" NOT NULL,
  "created_at" timestamptz(6) NOT NULL,
  "updated_at" timestamptz(6),
  "last_login_at" timestamptz(6),
  "person_id" int8,
  "theme" varchar(10) COLLATE "pg_catalog"."default" NOT NULL DEFAULT 'light'::character varying,
  "profile_completed" bool NOT NULL DEFAULT true,
  "remember_token_expires_at" timestamptz(6),
  "remember_token_persistent" bool NOT NULL DEFAULT false,
  "deleted_at" timestamptz(6)
)
;

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."announcement_types_id_seq"
OWNED BY "public"."announcement_types"."id";
SELECT setval('"public"."announcement_types_id_seq"', 16, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."announcements_id_seq"
OWNED BY "public"."announcements"."id";
SELECT setval('"public"."announcements_id_seq"', 69, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."appointment_outcomes_id_seq"
OWNED BY "public"."appointment_outcomes"."id";
SELECT setval('"public"."appointment_outcomes_id_seq"', 2, false);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."appointment_patient_vitals_id_seq"
OWNED BY "public"."appointment_patient_vitals"."id";
SELECT setval('"public"."appointment_patient_vitals_id_seq"', 24, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."appointments_id_seq"
OWNED BY "public"."appointments"."id";
SELECT setval('"public"."appointments_id_seq"', 100001, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."doctor_facilities_id_seq"
OWNED BY "public"."doctor_facilities"."id";
SELECT setval('"public"."doctor_facilities_id_seq"', 3469, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."doctors_id_seq"
OWNED BY "public"."doctors"."id";
SELECT setval('"public"."doctors_id_seq"', 3469, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."event_logs_id_seq1"
OWNED BY "public"."event_logs"."id";
SELECT setval('"public"."event_logs_id_seq1"', 180, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."facilities_id_seq"
OWNED BY "public"."facilities"."id";
SELECT setval('"public"."facilities_id_seq"', 1387, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."facility_templates_id_seq"
OWNED BY "public"."facility_templates"."id";
SELECT setval('"public"."facility_templates_id_seq"', 2, false);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."facility_types_id_seq"
OWNED BY "public"."facility_types"."id";
SELECT setval('"public"."facility_types_id_seq"', 7, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."organizations_id_seq"
OWNED BY "public"."organizations"."id";
SELECT setval('"public"."organizations_id_seq"', 27, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."person_id_seq"
OWNED BY "public"."person"."id";
SELECT setval('"public"."person_id_seq"', 24714, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."recurring_appointments_id_seq"
OWNED BY "public"."recurring_appointments"."id";
SELECT setval('"public"."recurring_appointments_id_seq"', 2, false);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."roles_id_seq"
OWNED BY "public"."roles"."id";
SELECT setval('"public"."roles_id_seq"', 2, false);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."specializations_id_seq"
OWNED BY "public"."specializations"."id";
SELECT setval('"public"."specializations_id_seq"', 20, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."staff_facilities_id_seq"
OWNED BY "public"."staff_facilities"."id";
SELECT setval('"public"."staff_facilities_id_seq"', 2720, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."template_definitions_id_seq"
OWNED BY "public"."template_definitions"."id";
SELECT setval('"public"."template_definitions_id_seq"', 97, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."template_revisions_id_seq"
OWNED BY "public"."template_revisions"."id";
SELECT setval('"public"."template_revisions_id_seq"', 2, false);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."user_roles_id_seq"
OWNED BY "public"."user_roles"."id";
SELECT setval('"public"."user_roles_id_seq"', 24714, true);

-- ----------------------------
-- Alter sequences owned by
-- ----------------------------
ALTER SEQUENCE "public"."users_id_seq"
OWNED BY "public"."users"."id";
SELECT setval('"public"."users_id_seq"', 24714, true);

-- ----------------------------
-- Indexes structure for table announcement_reads
-- ----------------------------
CREATE INDEX "announcement_reads_user_idx" ON "public"."announcement_reads" USING btree (
  "user_id" "pg_catalog"."int8_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table announcement_reads
-- ----------------------------
ALTER TABLE "public"."announcement_reads" ADD CONSTRAINT "announcement_reads_announcement_user_pk" PRIMARY KEY ("announcement_id", "user_id");

-- ----------------------------
-- Uniques structure for table announcement_types
-- ----------------------------
ALTER TABLE "public"."announcement_types" ADD CONSTRAINT "announcement_types_code_key" UNIQUE ("code");

-- ----------------------------
-- Primary Key structure for table announcement_types
-- ----------------------------
ALTER TABLE "public"."announcement_types" ADD CONSTRAINT "announcement_types_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table announcements
-- ----------------------------
CREATE INDEX "announcements_creator_idx" ON "public"."announcements" USING btree (
  "created_by_user_id" "pg_catalog"."int8_ops" ASC NULLS LAST
);
CREATE INDEX "announcements_scope_published_idx" ON "public"."announcements" USING btree (
  "facility_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "published_at" "pg_catalog"."timestamptz_ops" DESC NULLS FIRST
) WHERE deleted_at IS NULL;

-- ----------------------------
-- Primary Key structure for table announcements
-- ----------------------------
ALTER TABLE "public"."announcements" ADD CONSTRAINT "announcements_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Uniques structure for table appointment_outcomes
-- ----------------------------
ALTER TABLE "public"."appointment_outcomes" ADD CONSTRAINT "appointment_outcomes_appointment_d_unique" UNIQUE ("appointment_id");

-- ----------------------------
-- Primary Key structure for table appointment_outcomes
-- ----------------------------
ALTER TABLE "public"."appointment_outcomes" ADD CONSTRAINT "appointment_outcomes_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table appointment_patient_vitals
-- ----------------------------
CREATE UNIQUE INDEX "appointment_patient_vitals_appointment_unique" ON "public"."appointment_patient_vitals" USING btree (
  "appointment_id" "pg_catalog"."int8_ops" ASC NULLS LAST
);
CREATE INDEX "appointment_patient_vitals_updated_idx" ON "public"."appointment_patient_vitals" USING btree (
  "updated_at" "pg_catalog"."timestamptz_ops" DESC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table appointment_patient_vitals
-- ----------------------------
ALTER TABLE "public"."appointment_patient_vitals" ADD CONSTRAINT "appointment_patient_vitals_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table appointments
-- ----------------------------
CREATE INDEX "appointments_appointed_doctor_active_schedule_idx" ON "public"."appointments" USING btree (
  "appointed_doctor_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "appointment_date" "pg_catalog"."date_ops" DESC NULLS LAST,
  "appointment_time" "pg_catalog"."time_ops" DESC NULLS LAST,
  "id" "pg_catalog"."int8_ops" DESC NULLS LAST
) WHERE deleted_at IS NULL;
CREATE INDEX "appointments_expiry_candidates_idx" ON "public"."appointments" USING btree (
  "appointment_date" "pg_catalog"."date_ops" ASC NULLS LAST
) WHERE deleted_at IS NULL AND (status = ANY (ARRAY['pending'::appointment_status, 'confirmed'::appointment_status]));
CREATE INDEX "appointments_facility_active_schedule_idx" ON "public"."appointments" USING btree (
  "facility_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "appointment_date" "pg_catalog"."date_ops" ASC NULLS LAST,
  "appointment_time" "pg_catalog"."time_ops" ASC NULLS LAST
) WHERE deleted_at IS NULL;
CREATE INDEX "appointments_facility_date_idx" ON "public"."appointments" USING btree (
  "facility_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "appointment_date" "pg_catalog"."date_ops" ASC NULLS LAST
);
CREATE INDEX "appointments_patient_active_schedule_idx" ON "public"."appointments" USING btree (
  "patient_user_id" "pg_catalog"."int8_ops" ASC NULLS LAST,
  "appointment_date" "pg_catalog"."date_ops" DESC NULLS LAST,
  "appointment_time" "pg_catalog"."time_ops" DESC NULLS LAST,
  "id" "pg_catalog"."int8_ops" DESC NULLS LAST
) WHERE deleted_at IS NULL;
CREATE INDEX "appointments_patient_date_idx" ON "public"."appointments" USING btree (
  "patient_user_id" "pg_catalog"."int8_ops" ASC NULLS LAST,
  "appointment_date" "pg_catalog"."date_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table appointments
-- ----------------------------
ALTER TABLE "public"."appointments" ADD CONSTRAINT "appointments_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table countries
-- ----------------------------
CREATE INDEX "IDX_69c6da9574151020d186279419" ON "public"."countries" USING btree (
  "alpha_2_code" COLLATE "pg_catalog"."default" "pg_catalog"."text_ops" ASC NULLS LAST
);
CREATE INDEX "IDX_9f88595b715818e292be347225" ON "public"."countries" USING btree (
  "alpha_3_code" COLLATE "pg_catalog"."default" "pg_catalog"."text_ops" ASC NULLS LAST
);
CREATE INDEX "IDX_d0fbe9f375713a00970bf33443" ON "public"."countries" USING btree (
  "num_code" "pg_catalog"."int4_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table countries
-- ----------------------------
ALTER TABLE "public"."countries" ADD CONSTRAINT "countries_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table doctor_facilities
-- ----------------------------
CREATE UNIQUE INDEX "doctor_facilities_doctor_facility_unique" ON "public"."doctor_facilities" USING btree (
  "doctor_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "facility_id" "pg_catalog"."int4_ops" ASC NULLS LAST
);
CREATE INDEX "doctor_facilities_facility_idx" ON "public"."doctor_facilities" USING btree (
  "facility_id" "pg_catalog"."int4_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table doctor_facilities
-- ----------------------------
ALTER TABLE "public"."doctor_facilities" ADD CONSTRAINT "doctor_facilities_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table doctor_schedules
-- ----------------------------
CREATE INDEX "doctor_schedules_doctor_date_idx" ON "public"."doctor_schedules" USING btree (
  "doctor_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "scheduled_date" "pg_catalog"."date_ops" ASC NULLS LAST
);
CREATE INDEX "doctor_schedules_facility_date_idx" ON "public"."doctor_schedules" USING btree (
  "facility_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "scheduled_date" "pg_catalog"."date_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table doctor_schedules
-- ----------------------------
ALTER TABLE "public"."doctor_schedules" ADD CONSTRAINT "doctor_schedules_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table doctors
-- ----------------------------
CREATE INDEX "doctors_specialization_active_idx" ON "public"."doctors" USING btree (
  "specialization_id" "pg_catalog"."int2_ops" ASC NULLS LAST
) WHERE is_active IS TRUE;
CREATE UNIQUE INDEX "doctors_user_unique" ON "public"."doctors" USING btree (
  "user_id" "pg_catalog"."int8_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table doctors
-- ----------------------------
ALTER TABLE "public"."doctors" ADD CONSTRAINT "doctors_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table event_logs
-- ----------------------------
CREATE INDEX "event_logs_facility_occurred_idx" ON "public"."event_logs" USING btree (
  "facility_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "occurred_at" "pg_catalog"."timestamptz_ops" DESC NULLS FIRST
);
CREATE INDEX "event_logs_occurred_idx" ON "public"."event_logs" USING btree (
  "occurred_at" "pg_catalog"."timestamptz_ops" DESC NULLS FIRST
);

-- ----------------------------
-- Primary Key structure for table event_logs
-- ----------------------------
ALTER TABLE "public"."event_logs" ADD CONSTRAINT "event_logs_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Primary Key structure for table facilities
-- ----------------------------
ALTER TABLE "public"."facilities" ADD CONSTRAINT "facilities_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Uniques structure for table facility_templates
-- ----------------------------
ALTER TABLE "public"."facility_templates" ADD CONSTRAINT "facility_templates_facility_id_template_definition_id_key" UNIQUE ("facility_id", "template_definition_id");

-- ----------------------------
-- Primary Key structure for table facility_templates
-- ----------------------------
ALTER TABLE "public"."facility_templates" ADD CONSTRAINT "facility_templates_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Primary Key structure for table facility_types
-- ----------------------------
ALTER TABLE "public"."facility_types" ADD CONSTRAINT "facility_types_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table file_download_permissions
-- ----------------------------
CREATE INDEX "file_download_permissions_user_idx" ON "public"."file_download_permissions" USING btree (
  "user_id" "pg_catalog"."int8_ops" ASC NULLS LAST,
  "file_id" "pg_catalog"."uuid_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table file_download_permissions
-- ----------------------------
ALTER TABLE "public"."file_download_permissions" ADD CONSTRAINT "file_download_permissions_pkey" PRIMARY KEY ("file_id", "user_id");

-- ----------------------------
-- Indexes structure for table notifications
-- ----------------------------
CREATE INDEX "notifications_recipient_created_idx" ON "public"."notifications" USING btree (
  "recipient_user_id" "pg_catalog"."int8_ops" ASC NULLS LAST,
  "created_at" "pg_catalog"."timestamptz_ops" DESC NULLS FIRST
);
CREATE INDEX "notifications_recipient_unread_idx" ON "public"."notifications" USING btree (
  "recipient_user_id" "pg_catalog"."int8_ops" ASC NULLS LAST
) WHERE read_at IS NULL;

-- ----------------------------
-- Primary Key structure for table notifications
-- ----------------------------
ALTER TABLE "public"."notifications" ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Primary Key structure for table organizations
-- ----------------------------
ALTER TABLE "public"."organizations" ADD CONSTRAINT "organizations_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Primary Key structure for table person
-- ----------------------------
ALTER TABLE "public"."person" ADD CONSTRAINT "person_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table ph_barangays
-- ----------------------------
CREATE INDEX "fk_municipality_barangay_municipality_id_foreign" ON "public"."ph_barangays" USING btree (
  "municipality_id" "pg_catalog"."int4_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table ph_barangays
-- ----------------------------
ALTER TABLE "public"."ph_barangays" ADD CONSTRAINT "ph_barangays_pkey" PRIMARY KEY ("barangay_id");

-- ----------------------------
-- Indexes structure for table ph_municipalities
-- ----------------------------
CREATE INDEX "fk_province_municipality_province_id_foreign" ON "public"."ph_municipalities" USING btree (
  "province_id" "pg_catalog"."int4_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table ph_municipalities
-- ----------------------------
ALTER TABLE "public"."ph_municipalities" ADD CONSTRAINT "ph_municipalities_pkey" PRIMARY KEY ("municipality_id");

-- ----------------------------
-- Primary Key structure for table ph_postal_codes
-- ----------------------------
ALTER TABLE "public"."ph_postal_codes" ADD CONSTRAINT "ph_postal_codes_pkey" PRIMARY KEY ("postal_id");

-- ----------------------------
-- Indexes structure for table ph_provinces
-- ----------------------------
CREATE INDEX "fk_region_province_region_id_foreign" ON "public"."ph_provinces" USING btree (
  "region_id" "pg_catalog"."int4_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table ph_provinces
-- ----------------------------
ALTER TABLE "public"."ph_provinces" ADD CONSTRAINT "ph_provinces_pkey" PRIMARY KEY ("province_id");

-- ----------------------------
-- Primary Key structure for table ph_regions
-- ----------------------------
ALTER TABLE "public"."ph_regions" ADD CONSTRAINT "ph_regions_pkey" PRIMARY KEY ("region_id");

-- ----------------------------
-- Indexes structure for table realtime_events
-- ----------------------------
CREATE INDEX "realtime_events_expires_idx" ON "public"."realtime_events" USING btree (
  "expires_at" "pg_catalog"."timestamptz_ops" ASC NULLS LAST
);
CREATE INDEX "realtime_events_scope_facility_idx" ON "public"."realtime_events" USING btree (
  "scope" COLLATE "pg_catalog"."default" "pg_catalog"."text_ops" ASC NULLS LAST,
  "facility_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "occurred_at" "pg_catalog"."timestamptz_ops" DESC NULLS FIRST
);

-- ----------------------------
-- Primary Key structure for table realtime_events
-- ----------------------------
ALTER TABLE "public"."realtime_events" ADD CONSTRAINT "realtime_events_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Primary Key structure for table recurring_appointments
-- ----------------------------
ALTER TABLE "public"."recurring_appointments" ADD CONSTRAINT "recurring_appointments_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Primary Key structure for table roles
-- ----------------------------
ALTER TABLE "public"."roles" ADD CONSTRAINT "roles_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Primary Key structure for table specializations
-- ----------------------------
ALTER TABLE "public"."specializations" ADD CONSTRAINT "specializations_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table staff_facilities
-- ----------------------------
CREATE INDEX "staff_facilities_facility_active_user_idx" ON "public"."staff_facilities" USING btree (
  "facility_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "user_id" "pg_catalog"."int8_ops" ASC NULLS LAST
) WHERE is_active IS TRUE;

-- ----------------------------
-- Uniques structure for table staff_facilities
-- ----------------------------
ALTER TABLE "public"."staff_facilities" ADD CONSTRAINT "staff_facilities_user_facility_unique" UNIQUE ("user_id", "facility_id");

-- ----------------------------
-- Primary Key structure for table staff_facilities
-- ----------------------------
ALTER TABLE "public"."staff_facilities" ADD CONSTRAINT "staff_facilities_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Uniques structure for table template_definitions
-- ----------------------------
ALTER TABLE "public"."template_definitions" ADD CONSTRAINT "template_definitions_slug_key" UNIQUE ("slug");

-- ----------------------------
-- Primary Key structure for table template_definitions
-- ----------------------------
ALTER TABLE "public"."template_definitions" ADD CONSTRAINT "template_definitions_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Primary Key structure for table template_revisions
-- ----------------------------
ALTER TABLE "public"."template_revisions" ADD CONSTRAINT "template_revisions_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table uploaded_files
-- ----------------------------
CREATE INDEX "uploaded_files_owner_active_idx" ON "public"."uploaded_files" USING btree (
  "uploaded_by_user_id" "pg_catalog"."int8_ops" ASC NULLS LAST,
  "deleted_at" "pg_catalog"."timestamptz_ops" ASC NULLS LAST
);
CREATE INDEX "uploaded_files_owner_active_uploaded_idx" ON "public"."uploaded_files" USING btree (
  "uploaded_by_user_id" "pg_catalog"."int8_ops" ASC NULLS LAST,
  "uploaded_at" "pg_catalog"."timestamptz_ops" DESC NULLS LAST
) WHERE deleted_at IS NULL;

-- ----------------------------
-- Primary Key structure for table uploaded_files
-- ----------------------------
ALTER TABLE "public"."uploaded_files" ADD CONSTRAINT "uploaded_files_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table user_activity
-- ----------------------------
CREATE INDEX "user_activity_last_seen_idx" ON "public"."user_activity" USING btree (
  "last_seen_at" "pg_catalog"."timestamptz_ops" DESC NULLS FIRST
);

-- ----------------------------
-- Primary Key structure for table user_activity
-- ----------------------------
ALTER TABLE "public"."user_activity" ADD CONSTRAINT "user_activity_pkey" PRIMARY KEY ("user_id");

-- ----------------------------
-- Indexes structure for table user_roles
-- ----------------------------
CREATE INDEX "user_roles_active_user_role_idx" ON "public"."user_roles" USING btree (
  "user_id" "pg_catalog"."int4_ops" ASC NULLS LAST,
  "role_id" "pg_catalog"."int2_ops" ASC NULLS LAST
) WHERE deleted_at IS NULL;

-- ----------------------------
-- Primary Key structure for table user_roles
-- ----------------------------
ALTER TABLE "public"."user_roles" ADD CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Indexes structure for table users
-- ----------------------------
CREATE UNIQUE INDEX "users_email_address_unique" ON "public"."users" USING btree (
  "email_address" COLLATE "pg_catalog"."default" "pg_catalog"."text_ops" ASC NULLS LAST
);
CREATE UNIQUE INDEX "users_person_unique" ON "public"."users" USING btree (
  "person_id" "pg_catalog"."int8_ops" ASC NULLS LAST
);

-- ----------------------------
-- Primary Key structure for table users
-- ----------------------------
ALTER TABLE "public"."users" ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");

-- ----------------------------
-- Foreign Keys structure for table announcement_reads
-- ----------------------------
ALTER TABLE "public"."announcement_reads" ADD CONSTRAINT "announcement_reads_announcement_id_announcements_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "public"."announcement_reads" ADD CONSTRAINT "announcement_reads_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table announcements
-- ----------------------------
ALTER TABLE "public"."announcements" ADD CONSTRAINT "announcements_announcement_type_id_announcement_types_id_fkey" FOREIGN KEY ("announcement_type_id") REFERENCES "public"."announcement_types" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."announcements" ADD CONSTRAINT "announcements_created_by_user_id_users_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."announcements" ADD CONSTRAINT "announcements_facility_id_facilities_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table appointment_outcomes
-- ----------------------------
ALTER TABLE "public"."appointment_outcomes" ADD CONSTRAINT "appointment_outcomes_appointment_id_appointments_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table appointment_patient_vitals
-- ----------------------------
ALTER TABLE "public"."appointment_patient_vitals" ADD CONSTRAINT "appointment_patient_vitals_appointment_id_appointments_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table appointments
-- ----------------------------
ALTER TABLE "public"."appointments" ADD CONSTRAINT "appointments_appointed_doctor_id_doctors_id_fkey" FOREIGN KEY ("appointed_doctor_id") REFERENCES "public"."doctors" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."appointments" ADD CONSTRAINT "appointments_attended_doctor_id_doctors_id_fkey" FOREIGN KEY ("attended_doctor_id") REFERENCES "public"."doctors" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."appointments" ADD CONSTRAINT "appointments_confirmed_by_id_users_id_fkey" FOREIGN KEY ("confirmed_by_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."appointments" ADD CONSTRAINT "appointments_facility_id_facilities_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."appointments" ADD CONSTRAINT "appointments_patient_user_id_users_id_fkey" FOREIGN KEY ("patient_user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table doctor_facilities
-- ----------------------------
ALTER TABLE "public"."doctor_facilities" ADD CONSTRAINT "doctor_facilities_doctor_id_doctors_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "public"."doctors" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."doctor_facilities" ADD CONSTRAINT "doctor_facilities_facility_id_facilities_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table doctor_schedules
-- ----------------------------
ALTER TABLE "public"."doctor_schedules" ADD CONSTRAINT "doctor_schedules_facility_id_facilities_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table doctors
-- ----------------------------
ALTER TABLE "public"."doctors" ADD CONSTRAINT "doctors_specialization_id_specializations_id_fkey" FOREIGN KEY ("specialization_id") REFERENCES "public"."specializations" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "public"."doctors" ADD CONSTRAINT "doctors_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table event_logs
-- ----------------------------
ALTER TABLE "public"."event_logs" ADD CONSTRAINT "event_logs_actor_user_id_users_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "public"."event_logs" ADD CONSTRAINT "event_logs_facility_id_facilities_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table facilities
-- ----------------------------
ALTER TABLE "public"."facilities" ADD CONSTRAINT "facilities_facility_type_id_facility_types_id_fkey" FOREIGN KEY ("facility_type_id") REFERENCES "public"."facility_types" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."facilities" ADD CONSTRAINT "facilities_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table facility_templates
-- ----------------------------
ALTER TABLE "public"."facility_templates" ADD CONSTRAINT "facility_templates_facility_id_facilities_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "public"."facility_templates" ADD CONSTRAINT "facility_templates_iOamD5tof4VE_fkey" FOREIGN KEY ("template_definition_id") REFERENCES "public"."template_definitions" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."facility_templates" ADD CONSTRAINT "facility_templates_updated_by_user_id_users_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table file_download_permissions
-- ----------------------------
ALTER TABLE "public"."file_download_permissions" ADD CONSTRAINT "file_download_permissions_file_id_uploaded_files_id_fkey" FOREIGN KEY ("file_id") REFERENCES "public"."uploaded_files" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "public"."file_download_permissions" ADD CONSTRAINT "file_download_permissions_granted_by_user_id_users_id_fkey" FOREIGN KEY ("granted_by_user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."file_download_permissions" ADD CONSTRAINT "file_download_permissions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table notifications
-- ----------------------------
ALTER TABLE "public"."notifications" ADD CONSTRAINT "notifications_actor_user_id_users_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "public"."notifications" ADD CONSTRAINT "notifications_facility_id_facilities_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "public"."notifications" ADD CONSTRAINT "notifications_recipient_user_id_users_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table ph_barangays
-- ----------------------------
ALTER TABLE "public"."ph_barangays" ADD CONSTRAINT "ph_barangays_o3jVGG9dbMAd_fkey" FOREIGN KEY ("municipality_id") REFERENCES "public"."ph_municipalities" ("municipality_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table ph_municipalities
-- ----------------------------
ALTER TABLE "public"."ph_municipalities" ADD CONSTRAINT "ph_municipalities_province_id_ph_provinces_province_id_fkey" FOREIGN KEY ("province_id") REFERENCES "public"."ph_provinces" ("province_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table ph_provinces
-- ----------------------------
ALTER TABLE "public"."ph_provinces" ADD CONSTRAINT "ph_provinces_region_id_ph_regions_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "public"."ph_regions" ("region_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table realtime_events
-- ----------------------------
ALTER TABLE "public"."realtime_events" ADD CONSTRAINT "realtime_events_actor_user_id_users_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "public"."realtime_events" ADD CONSTRAINT "realtime_events_facility_id_facilities_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "public"."realtime_events" ADD CONSTRAINT "realtime_events_subject_user_id_users_id_fkey" FOREIGN KEY ("subject_user_id") REFERENCES "public"."users" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table recurring_appointments
-- ----------------------------
ALTER TABLE "public"."recurring_appointments" ADD CONSTRAINT "recurring_appointments_patient_user_id_users_id_fkey" FOREIGN KEY ("patient_user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table staff_facilities
-- ----------------------------
ALTER TABLE "public"."staff_facilities" ADD CONSTRAINT "staff_facilities_facility_id_facilities_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."staff_facilities" ADD CONSTRAINT "staff_facilities_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table template_definitions
-- ----------------------------
ALTER TABLE "public"."template_definitions" ADD CONSTRAINT "template_definitions_created_by_user_id_users_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table template_revisions
-- ----------------------------
ALTER TABLE "public"."template_revisions" ADD CONSTRAINT "template_revisions_2UclQhiHqcOs_fkey" FOREIGN KEY ("facility_template_id") REFERENCES "public"."facility_templates" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."template_revisions" ADD CONSTRAINT "template_revisions_LbtXOiiLLfm8_fkey" FOREIGN KEY ("template_definition_id") REFERENCES "public"."template_definitions" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."template_revisions" ADD CONSTRAINT "template_revisions_actor_user_id_users_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table uploaded_files
-- ----------------------------
ALTER TABLE "public"."uploaded_files" ADD CONSTRAINT "uploaded_files_bHJZACFRkYZd_fkey" FOREIGN KEY ("template_definition_id") REFERENCES "public"."template_definitions" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."uploaded_files" ADD CONSTRAINT "uploaded_files_deleted_by_user_id_users_id_fkey" FOREIGN KEY ("deleted_by_user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."uploaded_files" ADD CONSTRAINT "uploaded_files_facility_template_id_facility_templates_id_fkey" FOREIGN KEY ("facility_template_id") REFERENCES "public"."facility_templates" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."uploaded_files" ADD CONSTRAINT "uploaded_files_uploaded_by_user_id_users_id_fkey" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table user_activity
-- ----------------------------
ALTER TABLE "public"."user_activity" ADD CONSTRAINT "user_activity_facility_id_facilities_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "public"."user_activity" ADD CONSTRAINT "user_activity_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table user_roles
-- ----------------------------
ALTER TABLE "public"."user_roles" ADD CONSTRAINT "user_roles_role_id_roles_id_fkey" FOREIGN KEY ("role_id") REFERENCES "public"."roles" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "public"."user_roles" ADD CONSTRAINT "user_roles_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ----------------------------
-- Foreign Keys structure for table users
-- ----------------------------
ALTER TABLE "public"."users" ADD CONSTRAINT "users_person_id_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."person" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
