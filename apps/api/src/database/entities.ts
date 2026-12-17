import {
    doctors,
    countries,
    phPostalCodes,
    announcements,
    announcementReads,
    users,
    announcementTypes,
    facilities,
    appointments,
    appointmentOutcomes,
    appointmentPatientVitals,
    doctorFacilities,
    doctorSchedules,
    specializations,
    eventLogs,
    facilityTypes,
    organizations,
    facilityTemplates,
    templateDefinitions,
    uploadedFiles,
    fileDownloadPermissions,
    notifications,
    phMunicipalities,
    phBarangays,
    phProvinces,
    phRegions,
    realtimeEvents,
    recurringAppointments,
    staffFacilities,
    templateRevisions,
    userActivity,
    roles,
    userRoles,
    person,
} from './migrations/schema.ts';
export type DoctorEntity = typeof doctors.$inferInsert;
export type CountryEntity = typeof countries.$inferInsert;
export type PhPostalCodeEntity = typeof phPostalCodes.$inferInsert;
export type AnnouncementEntity = typeof announcements.$inferInsert;
export type AnnouncementReadEntity = typeof announcementReads.$inferInsert;
export type UserEntity = typeof users.$inferInsert;
export type AnnouncementTypeEntity = typeof announcementTypes.$inferInsert;
export type FacilityEntity = typeof facilities.$inferInsert;
export type AppointmentEntity = typeof appointments.$inferInsert;
export type AppointmentOutcomeEntity = typeof appointmentOutcomes.$inferInsert;
export type AppointmentPatientVitalEntity = typeof appointmentPatientVitals.$inferInsert;
export type DoctorFacilityEntity = typeof doctorFacilities.$inferInsert;
export type DoctorScheduleEntity = typeof doctorSchedules.$inferInsert;
export type SpecializationEntity = typeof specializations.$inferInsert;
export type EventLogEntity = typeof eventLogs.$inferInsert;
export type FacilityTypeEntity = typeof facilityTypes.$inferInsert;
export type OrganizationEntity = typeof organizations.$inferInsert;
export type FacilityTemplateEntity = typeof facilityTemplates.$inferInsert;
export type TemplateDefinitionEntity = typeof templateDefinitions.$inferInsert;
export type UploadedFileEntity = typeof uploadedFiles.$inferInsert;
export type FileDownloadPermissionEntity = typeof fileDownloadPermissions.$inferInsert;
export type NotificationEntity = typeof notifications.$inferInsert;
export type PhMunicipalityEntity = typeof phMunicipalities.$inferInsert;
export type PhBarangayEntity = typeof phBarangays.$inferInsert;
export type PhProvinceEntity = typeof phProvinces.$inferInsert;
export type PhRegionEntity = typeof phRegions.$inferInsert;
export type RealtimeEventEntity = typeof realtimeEvents.$inferInsert;
export type RecurringAppointmentEntity = typeof recurringAppointments.$inferInsert;
export type StaffFacilityEntity = typeof staffFacilities.$inferInsert;
export type TemplateRevisionEntity = typeof templateRevisions.$inferInsert;
export type UserActivityEntity = typeof userActivity.$inferInsert;
export type RoleEntity = typeof roles.$inferInsert;
export type UserRoleEntity = typeof userRoles.$inferInsert;
export type PersonEntity = typeof person.$inferInsert;
