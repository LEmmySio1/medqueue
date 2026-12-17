import { defineRelations } from "drizzle-orm";
import * as schema from "./schema";

export const relations = defineRelations(schema, (r) => ({
	announcements: {
		users: r.many.users({
			from: r.announcements.id.through(r.announcementReads.announcementId),
			to: r.users.id.through(r.announcementReads.userId),
			alias: "announcements_id_users_id_via_announcementReads"
		}),
		announcementType: r.one.announcementTypes({
			from: r.announcements.announcementTypeId,
			to: r.announcementTypes.id
		}),
		user: r.one.users({
			from: r.announcements.createdByUserId,
			to: r.users.id,
			alias: "announcements_createdByUserId_users_id"
		}),
		facility: r.one.facilities({
			from: r.announcements.facilityId,
			to: r.facilities.id
		}),
	},
	users: {
		announcementsViaAnnouncementReads: r.many.announcements({
			alias: "announcements_id_users_id_via_announcementReads"
		}),
		announcementsCreatedByUserId: r.many.announcements({
			alias: "announcements_createdByUserId_users_id"
		}),
		appointmentsConfirmedById: r.many.appointments({
			alias: "appointments_confirmedById_users_id"
		}),
		appointmentsPatientUserId: r.many.appointments({
			alias: "appointments_patientUserId_users_id"
		}),
		appointmentPatientVitals: r.many.appointmentPatientVitals(),
		specializations: r.many.specializations(),
		facilitiesViaEventLogs: r.many.facilities({
			from: r.users.id.through(r.eventLogs.actorUserId),
			to: r.facilities.id.through(r.eventLogs.facilityId),
			alias: "users_id_facilities_id_via_eventLogs"
		}),
		facilityTemplates: r.many.facilityTemplates(),
		fileDownloadPermissionsGrantedByUserId: r.many.fileDownloadPermissions({
			alias: "fileDownloadPermissions_grantedByUserId_users_id"
		}),
		fileDownloadPermissionsUserId: r.many.fileDownloadPermissions({
			alias: "fileDownloadPermissions_userId_users_id"
		}),
		notificationsActorUserId: r.many.notifications({
			alias: "notifications_actorUserId_users_id"
		}),
		notificationsRecipientUserId: r.many.notifications({
			alias: "notifications_recipientUserId_users_id"
		}),
		realtimeEventsActorUserId: r.many.realtimeEvents({
			alias: "realtimeEvents_actorUserId_users_id"
		}),
		realtimeEventsSubjectUserId: r.many.realtimeEvents({
			alias: "realtimeEvents_subjectUserId_users_id"
		}),
		recurringAppointments: r.many.recurringAppointments(),
		facilitiesViaStaffFacilities: r.many.facilities({
			alias: "facilities_id_users_id_via_staffFacilities"
		}),
		templateDefinitions: r.many.templateDefinitions(),
		templateRevisions: r.many.templateRevisions(),
		uploadedFilesDeletedByUserId: r.many.uploadedFiles({
			alias: "uploadedFiles_deletedByUserId_users_id"
		}),
		uploadedFilesUploadedByUserId: r.many.uploadedFiles({
			alias: "uploadedFiles_uploadedByUserId_users_id"
		}),
		facilitiesViaUserActivity: r.many.facilities({
			alias: "facilities_id_users_id_via_userActivity"
		}),
		roles: r.many.roles(),
		person: r.one.person({
			from: r.users.personId,
			to: r.person.id
		}),
	},
	announcementTypes: {
		announcements: r.many.announcements(),
	},
	facilities: {
		announcements: r.many.announcements(),
		appointments: r.many.appointments(),
		doctors: r.many.doctors(),
		doctorSchedules: r.many.doctorSchedules(),
		usersViaEventLogs: r.many.users({
			alias: "users_id_facilities_id_via_eventLogs"
		}),
		facilityTemplates: r.many.facilityTemplates(),
		notifications: r.many.notifications(),
		realtimeEvents: r.many.realtimeEvents(),
		usersViaStaffFacilities: r.many.users({
			from: r.facilities.id.through(r.staffFacilities.facilityId),
			to: r.users.id.through(r.staffFacilities.userId),
			alias: "facilities_id_users_id_via_staffFacilities"
		}),
		usersViaUserActivity: r.many.users({
			from: r.facilities.id.through(r.userActivity.facilityId),
			to: r.users.id.through(r.userActivity.userId),
			alias: "facilities_id_users_id_via_userActivity"
		}),
	},
	appointmentOutcomes: {
		appointment: r.one.appointments({
			from: r.appointmentOutcomes.appointmentId,
			to: r.appointments.id
		}),
	},
	appointments: {
		appointmentOutcomes: r.many.appointmentOutcomes(),
		appointmentPatientVitals: r.many.appointmentPatientVitals(),
		doctorAppointedDoctorId: r.one.doctors({
			from: r.appointments.appointedDoctorId,
			to: r.doctors.id,
			alias: "appointments_appointedDoctorId_doctors_id"
		}),
		doctorAttendedDoctorId: r.one.doctors({
			from: r.appointments.attendedDoctorId,
			to: r.doctors.id,
			alias: "appointments_attendedDoctorId_doctors_id"
		}),
		userConfirmedById: r.one.users({
			from: r.appointments.confirmedById,
			to: r.users.id,
			alias: "appointments_confirmedById_users_id"
		}),
		facility: r.one.facilities({
			from: r.appointments.facilityId,
			to: r.facilities.id
		}),
		userPatientUserId: r.one.users({
			from: r.appointments.patientUserId,
			to: r.users.id,
			alias: "appointments_patientUserId_users_id"
		}),
	},
	appointmentPatientVitals: {
		appointment: r.one.appointments({
			from: r.appointmentPatientVitals.appointmentId,
			to: r.appointments.id
		}),
		user: r.one.users({
			from: r.appointmentPatientVitals.userId,
			to: r.users.id
		}),
	},
	doctors: {
		appointmentsAppointedDoctorId: r.many.appointments({
			alias: "appointments_appointedDoctorId_doctors_id"
		}),
		appointmentsAttendedDoctorId: r.many.appointments({
			alias: "appointments_attendedDoctorId_doctors_id"
		}),
		facilities: r.many.facilities({
			from: r.doctors.id.through(r.doctorFacilities.doctorId),
			to: r.facilities.id.through(r.doctorFacilities.facilityId)
		}),
	},
	doctorSchedules: {
		facility: r.one.facilities({
			from: r.doctorSchedules.facilityId,
			to: r.facilities.id
		}),
	},
	specializations: {
		users: r.many.users({
			from: r.specializations.id.through(r.doctors.specializationId),
			to: r.users.id.through(r.doctors.userId)
		}),
	},
	facilityTypes: {
		organizations: r.many.organizations({
			from: r.facilityTypes.id.through(r.facilities.facilityTypeId),
			to: r.organizations.id.through(r.facilities.organizationId)
		}),
	},
	organizations: {
		facilityTypes: r.many.facilityTypes(),
	},
	facilityTemplates: {
		facility: r.one.facilities({
			from: r.facilityTemplates.facilityId,
			to: r.facilities.id
		}),
		templateDefinition: r.one.templateDefinitions({
			from: r.facilityTemplates.templateDefinitionId,
			to: r.templateDefinitions.id
		}),
		user: r.one.users({
			from: r.facilityTemplates.updatedByUserId,
			to: r.users.id
		}),
		templateRevisions: r.many.templateRevisions(),
		uploadedFiles: r.many.uploadedFiles(),
	},
	templateDefinitions: {
		facilityTemplates: r.many.facilityTemplates(),
		user: r.one.users({
			from: r.templateDefinitions.createdByUserId,
			to: r.users.id
		}),
		templateRevisions: r.many.templateRevisions(),
		uploadedFiles: r.many.uploadedFiles(),
	},
	fileDownloadPermissions: {
		uploadedFile: r.one.uploadedFiles({
			from: r.fileDownloadPermissions.fileId,
			to: r.uploadedFiles.id
		}),
		userGrantedByUserId: r.one.users({
			from: r.fileDownloadPermissions.grantedByUserId,
			to: r.users.id,
			alias: "fileDownloadPermissions_grantedByUserId_users_id"
		}),
		userUserId: r.one.users({
			from: r.fileDownloadPermissions.userId,
			to: r.users.id,
			alias: "fileDownloadPermissions_userId_users_id"
		}),
	},
	uploadedFiles: {
		fileDownloadPermissions: r.many.fileDownloadPermissions(),
		templateDefinition: r.one.templateDefinitions({
			from: r.uploadedFiles.templateDefinitionId,
			to: r.templateDefinitions.id
		}),
		userDeletedByUserId: r.one.users({
			from: r.uploadedFiles.deletedByUserId,
			to: r.users.id,
			alias: "uploadedFiles_deletedByUserId_users_id"
		}),
		facilityTemplate: r.one.facilityTemplates({
			from: r.uploadedFiles.facilityTemplateId,
			to: r.facilityTemplates.id
		}),
		userUploadedByUserId: r.one.users({
			from: r.uploadedFiles.uploadedByUserId,
			to: r.users.id,
			alias: "uploadedFiles_uploadedByUserId_users_id"
		}),
	},
	notifications: {
		userActorUserId: r.one.users({
			from: r.notifications.actorUserId,
			to: r.users.id,
			alias: "notifications_actorUserId_users_id"
		}),
		facility: r.one.facilities({
			from: r.notifications.facilityId,
			to: r.facilities.id
		}),
		userRecipientUserId: r.one.users({
			from: r.notifications.recipientUserId,
			to: r.users.id,
			alias: "notifications_recipientUserId_users_id"
		}),
	},
	phBarangays: {
		phMunicipality: r.one.phMunicipalities({
			from: r.phBarangays.municipalityId,
			to: r.phMunicipalities.municipalityId
		}),
	},
	phMunicipalities: {
		phBarangays: r.many.phBarangays(),
		phProvince: r.one.phProvinces({
			from: r.phMunicipalities.provinceId,
			to: r.phProvinces.provinceId
		}),
	},
	phProvinces: {
		phMunicipalities: r.many.phMunicipalities(),
		phRegion: r.one.phRegions({
			from: r.phProvinces.regionId,
			to: r.phRegions.regionId
		}),
	},
	phRegions: {
		phProvinces: r.many.phProvinces(),
	},
	realtimeEvents: {
		userActorUserId: r.one.users({
			from: r.realtimeEvents.actorUserId,
			to: r.users.id,
			alias: "realtimeEvents_actorUserId_users_id"
		}),
		facility: r.one.facilities({
			from: r.realtimeEvents.facilityId,
			to: r.facilities.id
		}),
		userSubjectUserId: r.one.users({
			from: r.realtimeEvents.subjectUserId,
			to: r.users.id,
			alias: "realtimeEvents_subjectUserId_users_id"
		}),
	},
	recurringAppointments: {
		user: r.one.users({
			from: r.recurringAppointments.patientUserId,
			to: r.users.id
		}),
	},
	templateRevisions: {
		facilityTemplate: r.one.facilityTemplates({
			from: r.templateRevisions.facilityTemplateId,
			to: r.facilityTemplates.id
		}),
		user: r.one.users({
			from: r.templateRevisions.actorUserId,
			to: r.users.id
		}),
		templateDefinition: r.one.templateDefinitions({
			from: r.templateRevisions.templateDefinitionId,
			to: r.templateDefinitions.id
		}),
	},
	roles: {
		users: r.many.users({
			from: r.roles.id.through(r.userRoles.roleId),
			to: r.users.id.through(r.userRoles.userId)
		}),
	},
	person: {
		users: r.many.users(),
	},
}))
