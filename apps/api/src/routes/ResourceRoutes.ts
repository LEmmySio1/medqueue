import AppointmentRelocationController from '../app/controllers/AppointmentRelocationController.ts';
import ReferralController from '../app/controllers/ReferralController.ts';
import CrudController from '../app/controllers/CrudController.ts';
import UserController from '../app/controllers/UserController.ts';
import { requireAuthenticatedUser, requireRoles } from '../app/middleware/Authenticate.ts';
import Router from '../lib/Router.ts';
import FacilityRequestController from '../app/controllers/FacilityRequestController.ts';
import { authorizeDashboard } from '../app/controllers/DashboardController.ts';
import AuthController from '../app/controllers/AuthController.ts';
import PortalController from '../app/controllers/PortalController.ts';
import RootPortalController from '../app/controllers/RootPortalController.ts';
import AvatarController from '../app/controllers/AvatarController.ts';
import TemplateController from '../app/controllers/TemplateController.ts';
import FileController from '../app/controllers/FileController.ts';
import RealtimeController from '../app/controllers/RealtimeController.ts';
import AnnouncementController from '../app/controllers/AnnouncementController.ts';
import MonitoringController from '../app/controllers/MonitoringController.ts';
import ContactController from '../app/controllers/ContactController.ts';
import PortalVisualsController from '../app/controllers/PortalVisualsController.ts';

import CountryModel from '../app/models/CountryModel.ts';
import SpecializationModel from '../app/models/SpecializationModel.ts';

/** Registers scoped portal operations and approved reference lists. */
export default function ResourceRoutes(): void {
    Router.add(
        'GET',
        '/facility-requests',
        requireRoles('admin', 'doctor', 'nurse', 'staff'),
        FacilityRequestController.list,
    );
    Router.add(
        'POST',
        '/facility-requests',
        requireRoles('doctor', 'nurse', 'staff'),
        FacilityRequestController.create,
    );
    Router.add(
        'GET',
        '/facility-requests/:id',
        requireRoles('admin', 'doctor', 'nurse', 'staff'),
        FacilityRequestController.detail,
    );
    Router.add(
        'POST',
        '/facility-requests/:id/replies',
        requireRoles('admin', 'doctor', 'nurse', 'staff'),
        FacilityRequestController.reply,
    );
    Router.add('GET', '/referrals/options', requireRoles('doctor'), ReferralController.options);
    Router.add('GET', '/referrals', requireRoles('doctor', 'patient'), ReferralController.list);
    Router.add('POST', '/referrals', requireRoles('doctor'), ReferralController.create);
    Router.add('GET', '/referrals/:id', requireRoles('doctor', 'patient'), ReferralController.detail);
    Router.add('POST', '/referrals/:id/respond', requireRoles('doctor', 'patient'), ReferralController.respond);
    Router.add(
        'GET',
        '/referrals/:referralId/files/:id',
        requireRoles('doctor', 'patient'),
        FileController.referralDownload,
    );
    Router.add('GET', '/announcement-types', requireAuthenticatedUser, AnnouncementController.types);
    Router.add('GET', '/announcement-assets/:filename', AnnouncementController.asset);
    Router.add('POST', '/announcements/assets', requireRoles('root', 'admin'), AnnouncementController.uploadAsset);
    Router.add('GET', '/announcements/alerts', requireRoles('root', 'admin'), AnnouncementController.alerts);
    Router.add('POST', '/announcements/:id/read', requireRoles('root', 'admin'), AnnouncementController.markAlertRead);
    Router.add(
        'GET',
        '/admin/announcements',
        requireRoles('admin', 'doctor', 'nurse', 'staff'),
        AnnouncementController.listAdmin,
    );
    Router.add('POST', '/admin/announcements', requireRoles('admin'), AnnouncementController.create);
    Router.add(
        'GET',
        '/admin/announcements/:id',
        requireRoles('admin', 'doctor', 'nurse', 'staff'),
        AnnouncementController.detailAdmin,
    );
    Router.add('PUT', '/admin/announcements/:id', requireRoles('admin'), AnnouncementController.update);
    Router.add('DELETE', '/admin/announcements/:id', requireRoles('admin'), AnnouncementController.remove);
    Router.add('GET', '/root/announcements', requireRoles('root'), AnnouncementController.listRoot);
    Router.add('GET', '/root/announcements/:id', requireRoles('root'), AnnouncementController.detailRoot);
    Router.add('GET', '/root/announcement-facilities', requireRoles('root'), AnnouncementController.facilities);
    Router.add('POST', '/root/announcements', requireRoles('root'), AnnouncementController.create);
    Router.add('PUT', '/root/announcements/:id', requireRoles('root'), AnnouncementController.update);
    Router.add('DELETE', '/root/announcements/:id', requireRoles('root'), AnnouncementController.remove);
    Router.add('GET', '/realtime/stream', requireAuthenticatedUser, RealtimeController.stream);
    Router.add('GET', '/notifications', requireAuthenticatedUser, RealtimeController.listNotifications);
    Router.add('POST', '/notifications/read-all', requireAuthenticatedUser, RealtimeController.markAllRead);
    Router.add('POST', '/notifications/:id/read', requireAuthenticatedUser, RealtimeController.markRead);
    Router.add('POST', '/auth/login', AuthController.login);
    Router.add('POST', '/auth/refresh', AuthController.refresh);
    Router.add('GET', '/auth/captcha', AuthController.captcha);
    Router.add('POST', '/auth/logout', AuthController.logout);
    Router.add('POST', '/presence', requireAuthenticatedUser, MonitoringController.heartbeat);
    Router.add('GET', '/root/system-status', requireRoles('root'), MonitoringController.systemStatus);
    Router.add('GET', '/root/system-status/deployment', requireRoles('root'), MonitoringController.deploymentStatus);
    Router.add('GET', '/root/event-logs', requireRoles('root'), MonitoringController.eventLogs);
    Router.add('POST', '/root/send-mail', requireRoles('root'), MonitoringController.sendMail);
    Router.add('POST', '/auth/change-password', requireAuthenticatedUser, AuthController.changePassword);
    Router.add('GET', '/account/theme', requireAuthenticatedUser, AuthController.theme);
    Router.add('PUT', '/account/theme', requireAuthenticatedUser, AuthController.saveTheme);
    Router.add('GET', '/portal/visuals', requireRoles('root', 'admin'), PortalVisualsController.show);
    Router.add('PUT', '/root/visuals', requireRoles('root'), PortalVisualsController.save);
    Router.add('POST', '/auth/register', PortalController.registerPatient);
    Router.add('POST', '/public/contact', ContactController.create);
    Router.add('POST', '/account/avatar', requireAuthenticatedUser, AvatarController.upload);
    Router.add('GET', '/files/public/:id', FileController.publicDownload);
    Router.add('GET', '/template-assets/:id', FileController.publicTemplateAsset);
    Router.add('GET', '/files', requireAuthenticatedUser, FileController.list);
    Router.add('POST', '/files', requireAuthenticatedUser, FileController.upload);
    Router.add('GET', '/files/recipients', requireAuthenticatedUser, FileController.recipients);
    Router.add('GET', '/files/:id/permissions', requireAuthenticatedUser, FileController.permissions);
    Router.add('POST', '/files/:id/permissions', requireAuthenticatedUser, FileController.grantPermission);
    Router.add('DELETE', '/files/:id/permissions/:userId', requireAuthenticatedUser, FileController.revokePermission);
    Router.add('GET', '/files/:id/download', requireAuthenticatedUser, FileController.download);
    Router.add('DELETE', '/files', requireAuthenticatedUser, FileController.bulkRemove);
    Router.add('DELETE', '/files/:id', requireAuthenticatedUser, FileController.remove);
    Router.add('GET', '/root/files', requireRoles('root'), FileController.list);
    Router.add('GET', '/root/files/:id/download', requireRoles('root'), FileController.downloadDeleted);
    Router.add('POST', '/root/files/:id/restore', requireRoles('root'), FileController.restore);
    Router.add('DELETE', '/root/files/:id/hard', requireRoles('root'), FileController.hardRemove);
    Router.add('GET', '/root/upload-policy', requireRoles('root'), FileController.policy);
    Router.add('PUT', '/root/upload-policy', requireRoles('root'), FileController.savePolicy);
    Router.add('GET', '/admin/templates', requireRoles('root', 'admin'), TemplateController.listFacility);
    Router.add('GET', '/admin/templates/:slug', requireRoles('root', 'admin'), TemplateController.getFacility);
    Router.add('PUT', '/admin/templates/:slug', requireRoles('root', 'admin'), TemplateController.saveFacility);
    Router.add(
        'POST',
        '/admin/templates/:slug/preview',
        requireRoles('root', 'admin'),
        TemplateController.previewFacility,
    );
    Router.add(
        'POST',
        '/admin/templates/:slug/sample-pdf',
        requireRoles('root', 'admin'),
        TemplateController.sampleFacilityPdf,
    );
    Router.add(
        'POST',
        '/admin/templates/:slug/sample-email',
        requireRoles('root', 'admin'),
        TemplateController.sampleFacilityEmail,
    );
    Router.add('POST', '/admin/templates/:slug/reset', requireRoles('root', 'admin'), TemplateController.resetFacility);
    Router.add('GET', '/root/templates', requireRoles('root'), TemplateController.listRoot);
    Router.add('GET', '/root/templates/:slug', requireRoles('root'), TemplateController.getRoot);
    Router.add('PUT', '/root/templates/:slug', requireRoles('root'), TemplateController.saveRoot);
    Router.add('POST', '/root/templates/:slug/preview', requireRoles('root'), TemplateController.previewRoot);
    Router.add('POST', '/root/templates/:slug/sample-pdf', requireRoles('root'), TemplateController.sampleRootPdf);
    Router.add('POST', '/root/templates/:slug/sample-email', requireRoles('root'), TemplateController.sampleRootEmail);
    Router.add('GET', '/avatars/initials', AvatarController.initials);
    Router.add('GET', '/avatars/:assetId', requireAuthenticatedUser, AvatarController.render);
    Router.add(
        'GET',
        '/admin/profile/mine',
        requireRoles('root', 'admin', 'doctor', 'nurse', 'staff'),
        PortalController.myProfile,
    );
    Router.add(
        'PUT',
        '/admin/profile/mine',
        requireRoles('root', 'admin', 'doctor', 'nurse', 'staff'),
        PortalController.updateMyProfile,
    );
    Router.add('GET', '/root/patients/:id/sensitive', requireRoles('root'), RootPortalController.patientSensitive);
    Router.add(
        'GET',
        '/root/patients/:id/consultations',
        requireRoles('root'),
        RootPortalController.patientConsultations,
    );
    Router.add(
        'GET',
        '/root/patients/:id/consultations/sensitive',
        requireRoles('root'),
        RootPortalController.patientConsultationOutcomes,
    );
    Router.add(
        'GET',
        '/root/patients/:id/consultations/:appointmentId/report',
        requireRoles('root'),
        RootPortalController.downloadCareTimelineReport,
    );
    Router.add(
        'GET',
        '/root/appointments/:id/sensitive',
        requireRoles('root'),
        RootPortalController.appointmentSensitive,
    );
    Router.add('GET', '/profile/mine', requireRoles('patient'), PortalController.myProfile);
    Router.add('PUT', '/profile/mine', requireRoles('patient'), PortalController.updateMyProfile);
    Router.add('GET', '/profile/address-options', requireRoles('patient'), PortalController.profileAddressOptions);
    Router.add(
        'GET',
        '/admin/profile/address-options',
        requireRoles('root', 'admin', 'doctor', 'nurse', 'staff'),
        PortalController.profileAddressOptions,
    );
    Router.add('GET', '/directory/facilities', requireAuthenticatedUser, PortalController.listFacilities);
    Router.add(
        'GET',
        '/directory/facilities/visited',
        requireRoles('patient'),
        PortalController.listPreviouslyVisitedFacilities,
    );
    Router.add(
        'GET',
        '/directory/facilities/:facilityId/doctors',
        requireRoles('patient'),
        PortalController.listFacilityDoctors,
    );
    Router.add('GET', '/root/overview', requireRoles('root'), RootPortalController.overview);
    Router.add('GET', '/root/reports/:kind', requireRoles('root'), RootPortalController.downloadReport);
    Router.add('GET', '/root/appointment-filters', requireRoles('root'), RootPortalController.appointmentFilters);
    Router.add('GET', '/root/facility-form-options', requireRoles('root'), RootPortalController.facilityFormOptions);
    Router.add('GET', '/root/organizations', requireRoles('root'), RootPortalController.organizations);
    Router.add('POST', '/root/organizations', requireRoles('root'), RootPortalController.createOrganization);
    Router.add('POST', '/root/facilities', requireRoles('root'), RootPortalController.createFacility);
    Router.add('GET', '/root/facilities/:id', requireRoles('root'), RootPortalController.facilityDetails);
    Router.add('POST', '/root/specializations', requireRoles('root'), RootPortalController.createSpecialization);
    Router.add('GET', '/root/facility-types', requireRoles('root'), RootPortalController.facilityTypes);
    Router.add('POST', '/root/facility-types', requireRoles('root'), RootPortalController.createFacilityType);
    Router.add('GET', '/root/appointments', requireRoles('root'), RootPortalController.appointments);
    Router.add('GET', '/root/appointments/:id', requireRoles('root'), RootPortalController.appointmentDetails);
    Router.add('POST', '/root/appointments/:id/cancel', requireRoles('root'), RootPortalController.cancelAppointment);
    Router.add('POST', '/root/appointments/:id/notify', requireRoles('root'), RootPortalController.notifyAppointment);
    Router.add('GET', '/root/patients/:id', requireRoles('root'), RootPortalController.patientDetails);
    Router.add('GET', '/root/doctors/:id', requireRoles('root'), RootPortalController.doctorDetails);
    Router.add('GET', '/root/nurses/:id', requireRoles('root'), RootPortalController.nurseDetails);
    Router.add('GET', '/root/schedules', requireRoles('root'), RootPortalController.schedules);
    Router.add('GET', '/root/user-form-options', requireRoles('root'), RootPortalController.userFormOptions);
    Router.add('POST', '/root/users', requireRoles('root'), RootPortalController.createUser);
    Router.add('GET', '/root/users/:id/facilities', requireRoles('root'), RootPortalController.userFacilities);
    Router.add('POST', '/root/users/:id/facilities', requireRoles('root'), RootPortalController.assignUserFacility);
    Router.add(
        'DELETE',
        '/root/users/:id/facilities/:facilityId',
        requireRoles('root'),
        RootPortalController.removeUserFacility,
    );
    Router.add('GET', '/root/:kind/:id/edit', requireRoles('root'), RootPortalController.directoryEditDetails);
    Router.add('POST', '/root/email-edit-unlock', requireRoles('root'), RootPortalController.verifyEmailEditUnlock);
    Router.add('PUT', '/root/:kind/:id/profile', requireRoles('root'), RootPortalController.updateDirectoryProfile);
    Router.add('POST', '/root/:kind/:id/password', requireRoles('root'), RootPortalController.resetDirectoryPassword);
    Router.add('POST', '/root/:kind/:id/restore', requireRoles('root'), RootPortalController.restoreDirectoryRecord);
    Router.add('PUT', '/root/:kind/:id', requireRoles('root'), RootPortalController.updateDirectoryRecord);
    Router.add('DELETE', '/root/:kind/:id', requireRoles('root'), RootPortalController.softDeleteDirectoryRecord);
    Router.add('GET', '/root/:kind', requireRoles('root'), RootPortalController.directory);
    Router.add('GET', '/public/directory/search', PortalController.searchPublicDirectory);
    Router.add('GET', '/public/network', PortalController.networkFacilities);
    Router.add('GET', '/public/network/filters', PortalController.networkFacilityFilters);
    Router.add('GET', '/public/network/facilities/:id', PortalController.publicFacilityDetails);
    Router.add('GET', '/patient/facilities/:id', requireRoles('patient'), PortalController.patientFacilityDetails);
    Router.add('GET', '/public/specializations', PortalController.publicSpecializationSuggestions);
    Router.add('GET', '/directory/search', requireRoles('patient'), PortalController.searchDirectory);
    Router.add(
        'GET',
        '/admin/specializations',
        requireRoles('root', 'admin', 'nurse', 'staff'),
        PortalController.facilitySpecializationSuggestions,
    );
    Router.add(
        'GET',
        '/admin/search',
        requireRoles('root', 'admin', 'doctor', 'nurse', 'staff'),
        PortalController.searchOperational,
    );
    Router.add(
        'GET',
        '/admin/reports/:kind',
        requireRoles('root', 'admin', 'doctor', 'nurse', 'staff'),
        PortalController.downloadReport,
    );
    Router.add(
        'GET',
        '/context/facilities',
        requireRoles('root', 'admin', 'doctor', 'staff', 'nurse'),
        PortalController.myFacilities,
    );
    Router.add('GET', '/admin/members', requireRoles('root', 'admin'), PortalController.members);
    Router.add('GET', '/admin/facilities/:id', requireRoles('root', 'admin'), PortalController.facilityDetails);
    Router.add('GET', '/admin/members/lookup', requireRoles('root', 'admin'), PortalController.memberLookup);
    Router.add('POST', '/admin/members', requireRoles('root', 'admin'), PortalController.createMember);
    Router.add('PUT', '/admin/members/:userId', requireRoles('root', 'admin'), PortalController.updateMember);
    Router.add('DELETE', '/admin/members/:userId', requireRoles('root', 'admin'), PortalController.removeMember);
    Router.add('DELETE', '/admin/members', requireRoles('root', 'admin'), PortalController.removeMembers);
    Router.add('GET', '/directory/availability', requireAuthenticatedUser, PortalController.listAvailability);
    Router.add('GET', '/appointments/mine', requireRoles('patient'), PortalController.myAppointments);
    Router.add(
        'GET',
        '/appointments/mine/:referenceCode',
        requireRoles('patient'),
        PortalController.myAppointmentDetails,
    );
    Router.add('POST', '/appointments/mine', requireRoles('patient'), PortalController.createAppointment);
    Router.add(
        'PUT',
        '/appointments/mine/:appointmentId',
        requireRoles('patient'),
        PortalController.updateMyAppointment,
    );
    Router.add(
        'POST',
        '/appointments/mine/:appointmentId/cancel',
        requireRoles('patient'),
        PortalController.cancelMyAppointment,
    );
    Router.add('GET', '/dashboard/admin/overview', requireRoles('root', 'admin'), PortalController.adminOverview);
    Router.add('GET', '/dashboard/nurse/schedules', requireRoles('nurse'), PortalController.nurseSchedules);
    Router.add('GET', '/dashboard/overview', requireRoles('doctor', 'nurse', 'staff'), PortalController.roleOverview);
    // Keep the single-segment legacy role route after concrete dashboard paths so "overview" is not treated as a role.
    Router.add('GET', '/dashboard/:role', requireAuthenticatedUser, authorizeDashboard);
    Router.add('GET', '/doctor/appointments/today', requireRoles('doctor'), PortalController.doctorAppointmentsToday);
    Router.add(
        'GET',
        '/admin/appointments/daily-queue',
        requireRoles('admin'),
        PortalController.doctorAppointmentsToday,
    );
    Router.add(
        'GET',
        '/nursing/appointments/today',
        requireRoles('nurse', 'staff'),
        PortalController.nursingAppointmentsToday,
    );
    Router.add(
        'POST',
        '/admin/appointments/:appointmentId/arrival',
        requireRoles('admin', 'staff', 'nurse'),
        PortalController.recordArrival,
    );
    Router.add(
        'PUT',
        '/nursing/appointments/:appointmentId/vitals',
        requireRoles('nurse', 'staff'),
        PortalController.saveAppointmentVitals,
    );
    Router.add(
        'GET',
        '/doctor/appointments/:appointmentId/consultation',
        requireRoles('doctor'),
        PortalController.doctorConsultation,
    );
    Router.add(
        'PUT',
        '/doctor/appointments/:appointmentId/vitals',
        requireRoles('doctor'),
        PortalController.saveAppointmentVitals,
    );
    Router.add(
        'PUT',
        '/doctor/appointments/:appointmentId/consultation',
        requireRoles('doctor'),
        PortalController.saveDoctorConsultation,
    );
    Router.add(
        'PUT',
        '/doctor/appointments/:appointmentId/timing-reason',
        requireRoles('doctor'),
        PortalController.recordConsultationTimingReason,
    );
    Router.add(
        'POST',
        '/doctor/appointments/:appointmentId/cancel',
        requireRoles('doctor'),
        PortalController.cancelDoctorAppointment,
    );
    Router.add(
        'POST',
        '/doctor/appointments/:appointmentId/queue-in',
        requireRoles('doctor'),
        PortalController.queueInDoctorAppointment,
    );
    Router.add(
        'POST',
        '/doctor/appointments/:appointmentId/complete',
        requireRoles('doctor'),
        PortalController.completeDoctorAppointment,
    );
    Router.add(
        'GET',
        '/admin/appointments',
        requireRoles('root', 'admin', 'doctor', 'nurse', 'staff'),
        PortalController.listAppointments,
    );
    Router.add(
        'GET',
        '/admin/appointments/pending-alert',
        requireRoles('admin'),
        PortalController.pendingAppointmentAlert,
    );
    Router.add(
        'GET',
        '/admin/appointments/today',
        requireRoles('root', 'admin', 'doctor', 'nurse', 'staff'),
        PortalController.listTodaysAppointments,
    );
    Router.add(
        'GET',
        '/admin/appointments/:appointmentId',
        requireRoles('root', 'admin', 'doctor', 'nurse', 'staff'),
        PortalController.appointmentDetails,
    );
    Router.add(
        'POST',
        '/admin/appointments',
        requireRoles('root', 'admin', 'staff'),
        PortalController.createFacilityAppointment,
    );
    Router.add(
        'PUT',
        '/admin/appointments/:appointmentId',
        requireRoles('root', 'admin', 'staff'),
        PortalController.updateFacilityAppointment,
    );
    Router.add(
        'POST',
        '/admin/appointments/:appointmentId/cancel',
        requireRoles('root', 'admin', 'doctor', 'staff'),
        PortalController.cancelAppointment,
    );
    Router.add(
        'POST',
        '/admin/appointments/:appointmentId/confirm',
        requireRoles('root', 'admin', 'doctor', 'staff'),
        PortalController.confirmAppointment,
    );
    Router.add(
        'POST',
        '/admin/appointments/:appointmentId/notify-delay',
        requireRoles('admin', 'staff'),
        PortalController.notifyAppointmentDelay,
    );
    Router.add(
        'POST',
        '/admin/appointments/:appointmentId/notify',
        requireRoles('admin', 'staff'),
        PortalController.notifyAppointment,
    );
    Router.add(
        'GET',
        '/admin/directory/:kind',
        requireRoles('root', 'admin', 'doctor', 'nurse', 'staff'),
        PortalController.facilityDirectory,
    );
    Router.add(
        'GET',
        '/admin/patients/:patientUserId/consultations/sensitive',
        requireRoles('root', 'admin', 'doctor'),
        PortalController.patientConsultationOutcomes,
    );
    Router.add(
        'GET',
        '/admin/patients/:patientUserId/consultations/:appointmentId/report',
        requireRoles('root', 'admin', 'doctor'),
        PortalController.downloadCareTimelineReport,
    );
    Router.add(
        'GET',
        '/admin/patients/:patientUserId/consultations',
        requireRoles('root', 'admin', 'doctor'),
        PortalController.patientConsultations,
    );
    Router.add(
        'GET',
        '/admin/patients/:patientUserId',
        requireRoles('root', 'admin', 'doctor'),
        PortalController.patientDetails,
    );
    Router.add('GET', '/admin/doctors/:doctorId', requireRoles('root', 'admin'), PortalController.doctorDetails);
    Router.add('GET', '/admin/nurses/:nurseId', requireRoles('root', 'admin'), PortalController.nurseDetails);
    Router.add(
        'DELETE',
        '/admin/directory/:kind',
        requireRoles('root', 'admin'),
        PortalController.removeDirectoryAssignments,
    );
    Router.add(
        'GET',
        '/appointment-changes/options',
        requireRoles('patient', 'doctor', 'admin', 'staff'),
        AppointmentRelocationController.options,
    );
    Router.add(
        'GET',
        '/appointment-changes',
        requireRoles('patient', 'doctor', 'admin', 'staff'),
        AppointmentRelocationController.list,
    );
    Router.add(
        'POST',
        '/appointment-changes',
        requireRoles('patient', 'doctor', 'admin', 'staff'),
        AppointmentRelocationController.create,
    );
    Router.add(
        'POST',
        '/appointment-changes/:id/respond',
        requireRoles('patient', 'doctor', 'admin', 'staff'),
        AppointmentRelocationController.respond,
    );
    Router.add('GET', '/admin/schedules', requireRoles('root', 'admin', 'staff', 'doctor'), PortalController.schedules);
    Router.add(
        'GET',
        '/admin/schedule-presets',
        requireRoles('root', 'admin', 'staff'),
        PortalController.schedulePresets,
    );
    Router.add(
        'DELETE',
        '/admin/schedule-presets/:presetId',
        requireRoles('root', 'admin', 'staff'),
        PortalController.stopSchedulePreset,
    );
    Router.add('POST', '/admin/schedules', requireRoles('root', 'admin', 'staff'), PortalController.createSchedule);
    Router.add(
        'PATCH',
        '/admin/schedule-presets/:presetId',
        requireRoles('root', 'admin', 'staff'),
        PortalController.createSchedule,
    );
    Router.add(
        'GET',
        '/admin/schedules/:scheduleId/affected-appointments',
        requireRoles('root', 'admin', 'staff', 'doctor'),
        PortalController.scheduleAffectedAppointments,
    );
    Router.add(
        'POST',
        '/admin/schedules/:scheduleId/close',
        requireRoles('root', 'admin', 'staff'),
        PortalController.closeSchedule,
    );
    Router.add(
        'POST',
        '/admin/schedules/:scheduleId/reopen',
        requireRoles('root', 'admin', 'staff'),
        PortalController.reopenSchedule,
    );
    Router.add(
        'DELETE',
        '/admin/schedules/:scheduleId',
        requireRoles('root', 'admin', 'staff'),
        PortalController.deleteSchedule,
    );
    Router.add(
        'GET',
        '/resources/countries',
        requireAuthenticatedUser,
        new CrudController(CountryModel, 'Country').list,
    );
    Router.add(
        'GET',
        '/resources/specializations',
        requireAuthenticatedUser,
        new CrudController(SpecializationModel, 'Specialization').list,
    );

    Router.add('POST', '/resources/users', requireRoles('root'), UserController.create);
}
