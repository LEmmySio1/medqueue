import { Route, Routes as RouterRoutes } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { LoadingState } from '../shared/components';
import { RoutePresentation } from './RoutePresentation';
import { OfflineNotices } from '../offline/OfflineProvider.tsx';
import {
    AdminOnly,
    LoginEntry,
    LogoutRoute,
    PatientOnly,
    PatientOnlyFacilityInfo,
    PatientOnlyNetwork,
    PatientOnlyAppointmentDetails,
    PatientOnlyAccountSettings,
    PatientOnlyAppointments,
    PatientOnlyReferrals,
    PatientOnlyAppointmentChanges,
    PatientOnlyOutcomeDetails,
    PatientOnlyOutcomes,
    PatientOnlyProfile,
    PatientOnlySharedFiles,
    PublicAccountEntry,
    PendingAccountSetupRoute,
    RoleProtected,
    RootRoute,
    RouteFallback,
    RootOnly,
} from './guards';

/** Same-facility referral screens are loaded only at their portal boundary. */
const Referrals = lazy(() => import('../pages/admin/Referrals'));
const AppointmentChanges = lazy(() => import('../pages/admin/AppointmentChanges'));

/**
 * Stores root Dashboard for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootDashboard = value;
 */

const RootDashboard = lazy(() => import('../pages/root/RootDashboard'));
const Legal = lazy(() => import('../pages/public/Legal'));
const About = lazy(() => import('../pages/public/About'));
const Contact = lazy(() => import('../pages/public/Contact'));

/**
 * Stores root Search for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootSearch = value;
 */

const RootSearch = lazy(() => import('../pages/root/RootSearch'));

/**
 * Stores root Appointments for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootAppointments = value;
 */

const RootAppointments = lazy(() => import('../pages/root/RootAppointments'));
const RootAppointmentDetails = lazy(() => import('../pages/root/RootAppointmentDetails'));

/**
 * Stores root Facilities for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootFacilities = value;
 */

const RootFacilities = lazy(() => import('../pages/root/RootFacilities'));
const RootOrganizations = lazy(() => import('../pages/root/RootOrganizations'));
const RootFacility = lazy(() => import('../pages/root/RootFacility'));

/** Stores the root facility type catalog page. */
const RootFacilityTypes = lazy(() => import('../pages/root/RootFacilityTypes'));

/**
 * Stores root Patients for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootPatients = value;
 */

const RootPatients = lazy(() => import('../pages/root/RootPatients'));

/**
 * Stores root Patient for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootPatient = value;
 */

const RootPatient = lazy(() => import('../pages/root/RootPatient'));

/**
 * Stores root Doctors for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootDoctors = value;
 */

const RootDoctors = lazy(() => import('../pages/root/RootDoctors'));
const RootDoctor = lazy(() => import('../pages/root/RootDoctor'));

/**
 * Stores root Schedules for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootSchedules = value;
 */

const RootSchedules = lazy(() => import('../pages/root/RootSchedules'));

/**
 * Stores root Nurses for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootNurses = value;
 */

const RootNurses = lazy(() => import('../pages/root/RootNurses'));
const RootNurse = lazy(() => import('../pages/root/RootNurse'));

/**
 * Stores root Users for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootUsers = value;
 */

const RootUsers = lazy(() => import('../pages/root/RootUsers'));
const RootStaff = lazy(() => import('../pages/root/RootStaff'));

/**
 * Stores root Specializations for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const RootSpecializations = value;
 */

const RootSpecializations = lazy(() => import('../pages/root/RootSpecializations'));
const RootMedicalProfessionals = lazy(() => import('../pages/root/RootMedicalProfessionals'));

/** Stores root-only network report downloads. */
const RootReports = lazy(() => import('../pages/root/RootReports'));
const RootFileManager = lazy(() => import('../pages/root/RootFileManager'));
const RootTemplateManager = lazy(() => import('../pages/root/RootTemplateManager'));
const RootTools = lazy(() => import('../pages/root/RootTools'));
const RootSystemStatus = lazy(() => import('../pages/root/RootSystemStatus'));
const RootEventLogs = lazy(() => import('../pages/root/RootEventLogs'));
const RootSendMail = lazy(() => import('../pages/root/RootSendMail'));
const RootVisuals = lazy(() => import('../pages/root/RootVisuals'));
const RootAnnouncements = lazy(() => import('../pages/root/RootAnnouncements'));
const RootAnnouncementDetails = lazy(() => import('../pages/root/RootAnnouncementDetails'));

/**
 * Stores my Profile for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const MyProfile = value;
 */

const MyProfile = lazy(() => import('../pages/admin/MyProfile'));

/** Stores the facility-scoped report library. */
const Reports = lazy(() => import('../pages/admin/Reports'));
const FileManager = lazy(() => import('../pages/admin/FileManager'));
const TemplateManager = lazy(() => import('../pages/admin/TemplateManager'));
const Tools = lazy(() => import('../pages/admin/Tools'));
const FacilityRequests = lazy(() => import('../pages/admin/FacilityRequests'));
const Announcements = lazy(() => import('../pages/admin/Announcements'));
const AdminAnnouncementDetails = lazy(() => import('../pages/admin/AnnouncementDetails'));

/**
 * Stores members for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const Members = value;
 */

const Members = lazy(() => import('../pages/admin/Members'));
const Facility = lazy(() => import('../pages/admin/Facility'));
const AdminMedicalProfessionals = lazy(() => import('../pages/admin/AdminMedicalProfessionals'));

/**
 * Stores facility List for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<({ title, kind, }: { title: string; kind: "doctors" | "nurses" | "patients" | "specializations"; }) => import("react").JSX.Element>}
 * @example
 * const FacilityList = value;
 */

const FacilityList = lazy(() =>
    import('../pages/admin/FacilityDirectory').then(({ FacilityList }) => ({ default: FacilityList })),
);

/**
 * Stores schedule Calendar for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const ScheduleCalendar = value;
 */

const ScheduleCalendar = lazy(() =>
    import('../pages/admin/FacilitySchedules').then(({ ScheduleCalendar }) => ({ default: ScheduleCalendar })),
);

/**
 * Stores appointment List for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const AppointmentList = value;
 */

const AppointmentList = lazy(() => import('../pages/admin/AppointmentList'));
const AppointmentDetails = lazy(() => import('../pages/admin/AppointmentDetails'));

/**
 * Stores account Settings for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const AccountSettings = value;
 */

const AccountSettings = lazy(() => import('../shared/components/AccountSettings.tsx'));

/**
 * Stores search for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element | null>}
 * @example
 * const Search = value;
 */

const Search = lazy(() => import('../pages/admin/Search'));

/**
 * Stores today Appointments for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element | null>}
 * @example
 * const TodayAppointments = value;
 */

const TodayAppointments = lazy(() => import('../pages/admin/FacilityTodaysAppointments.tsx'));
const NursingTodayAppointments = lazy(() => import('../pages/admin/NursingTodaysAppointments.tsx'));

/**
 * Stores patient Consultation for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const PatientConsultation = value;
 */

const PatientConsultation = lazy(() => import('../pages/admin/PatientConsultation.tsx'));

/**
 * Stores patient for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const Patient = value;
 */

const Patient = lazy(() => import('../pages/admin/Patient.tsx'));
const Doctor = lazy(() => import('../pages/admin/Doctor.tsx'));
const Nurse = lazy(() => import('../pages/admin/Nurse.tsx'));

/**
 * Stores register for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const Register = value;
 */

const Register = lazy(() => import('../pages/public/Register'));

/**
 * Stores explore for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const Explore = value;
 */

const Explore = lazy(() => import('../pages/public/Explore'));

/**
 * Stores find Care for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const FindCare = value;
 */

const FindCare = lazy(() => import('../pages/public/FindCare'));
const PublicNetwork = lazy(() => import('../pages/public/OurNetwork'));
const PublicFacilityInfo = lazy(() => import('../pages/public/FacilityInfo'));

/** Shows a lightweight, accessible placeholder while a route's code is downloaded. */
function RouteLoading() {
    return (
        <main className="grid min-h-screen place-items-center bg-mint text-ink" role="status" aria-live="polite">
            <LoadingState label="Loading Page" />
        </main>
    );
}

/**
 * Composes all dashboard routes without embedding page implementations.
 *
 * @example
 * <Routes />
 */
export default function Routes() {
    return (
        <>
            <RoutePresentation />
            <OfflineNotices />
            <Suspense fallback={<RouteLoading />}>
                <RouterRoutes>
                    <Route
                        path="/profile"
                        element={
                            <AdminOnly>
                                <MyProfile />
                            </AdminOnly>
                        }
                    />
                    <Route path="/logout" element={<LogoutRoute />} />
                    <Route path="/login" element={<LoginEntry />} />
                    <Route path="/pending-account-setup" element={<PendingAccountSetupRoute />} />
                    <Route path="/agreement" element={<Legal document="agreement" />} />
                    <Route path="/privacy" element={<Legal document="privacy" />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route
                        path="/register"
                        element={
                            <PublicAccountEntry>
                                <Register />
                            </PublicAccountEntry>
                        }
                    />
                    <Route path="/explore" element={<Explore />} />
                    <Route path="/find-care" element={<FindCare />} />
                    <Route path="/our-network" element={<PublicNetwork />} />
                    <Route path="/our-network/facility/:facilityId" element={<PublicFacilityInfo />} />
                    <Route
                        path="/root"
                        element={
                            <RootOnly>
                                <RootDashboard />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/search"
                        element={
                            <RootOnly>
                                <RootSearch />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/profile"
                        element={
                            <RootOnly>
                                <MyProfile />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/appointments"
                        element={
                            <RootOnly>
                                <RootAppointments />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/appointments/:appointmentId"
                        element={
                            <RootOnly>
                                <RootAppointmentDetails />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/organizations"
                        element={
                            <RootOnly>
                                <RootOrganizations />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/facilities"
                        element={
                            <RootOnly>
                                <RootFacilities />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/facilities/:facilityId"
                        element={
                            <RootOnly>
                                <RootFacility />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/facilities/types"
                        element={
                            <RootOnly>
                                <RootFacilityTypes />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/patients"
                        element={
                            <RootOnly>
                                <RootPatients />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/patients/:patientId"
                        element={
                            <RootOnly>
                                <RootPatient />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/doctors"
                        element={
                            <RootOnly>
                                <RootDoctors />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/doctors/:doctorId"
                        element={
                            <RootOnly>
                                <RootDoctor />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/doctor-schedules"
                        element={
                            <RootOnly>
                                <RootSchedules />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/nurses"
                        element={
                            <RootOnly>
                                <RootNurses />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/nurses/:nurseId"
                        element={
                            <RootOnly>
                                <RootNurse />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/users"
                        element={
                            <RootOnly>
                                <RootUsers />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/staffs"
                        element={
                            <RootOnly>
                                <RootStaff />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/clinicians"
                        element={
                            <RootOnly>
                                <RootMedicalProfessionals />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/specializations"
                        element={
                            <RootOnly>
                                <RootSpecializations />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/tools/reports"
                        element={
                            <RootOnly>
                                <RootReports />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/tools/files"
                        element={
                            <RootOnly>
                                <RootFileManager />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/tools/templates"
                        element={
                            <RootOnly>
                                <RootTemplateManager />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/tools"
                        element={
                            <RootOnly>
                                <RootTools />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/tools/system-status"
                        element={
                            <RootOnly>
                                <RootSystemStatus />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/tools/event-logs"
                        element={
                            <RootOnly>
                                <RootEventLogs />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/tools/send-mail"
                        element={
                            <RootOnly>
                                <RootSendMail />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/tools/visuals"
                        element={
                            <RootOnly>
                                <RootVisuals />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/announcements"
                        element={
                            <RootOnly>
                                <RootAnnouncements />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/announcements/:announcementId"
                        element={
                            <RootOnly>
                                <RootAnnouncementDetails />
                            </RootOnly>
                        }
                    />
                    <Route
                        path="/root/account-settings"
                        element={
                            <RootOnly>
                                <AccountSettings />
                            </RootOnly>
                        }
                    />
                    <Route path="/patient" element={<PatientOnly />} />
                    <Route path="/patient/our-network" element={<PatientOnlyNetwork />} />
                    <Route path="/patient/our-network/facility/:facilityId" element={<PatientOnlyFacilityInfo />} />
                    <Route path="/patient/referrals" element={<PatientOnlyReferrals />} />
                    <Route path="/patient/appointment-changes" element={<PatientOnlyAppointmentChanges />} />
                    <Route path="/patient/appointments" element={<PatientOnlyAppointments />} />
                    <Route path="/patient/appointments/:referenceCode" element={<PatientOnlyAppointmentDetails />} />
                    <Route path="/patient/outcomes" element={<PatientOnlyOutcomes />} />
                    <Route path="/patient/outcomes/:referenceCode" element={<PatientOnlyOutcomeDetails />} />
                    <Route path="/patient/files" element={<PatientOnlySharedFiles />} />
                    <Route path="/patient/profile" element={<PatientOnlyProfile />} />
                    <Route path="/patient/account-settings" element={<PatientOnlyAccountSettings />} />
                    <Route path="/" element={<RootRoute />} />
                    <Route
                        path="/account-settings"
                        element={
                            <AdminOnly>
                                <AccountSettings />
                            </AdminOnly>
                        }
                    />
                    <Route
                        path="/todays-appointments"
                        element={
                            <RoleProtected roles={['doctor', 'admin']}>
                                <TodayAppointments />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/nursing/todays-appointments"
                        element={
                            <RoleProtected roles={['nurse', 'staff']}>
                                <NursingTodayAppointments />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/patients/:patientId"
                        element={
                            <RoleProtected roles={['root', 'admin', 'doctor']}>
                                <Patient />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/doctors/:doctorId"
                        element={
                            <RoleProtected roles={['root', 'admin']}>
                                <Doctor />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/nurses/:nurseId"
                        element={
                            <RoleProtected roles={['root', 'admin']}>
                                <Nurse />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/facilities/:facilityId"
                        element={
                            <AdminOnly>
                                <Facility />
                            </AdminOnly>
                        }
                    />
                    <Route
                        path="/patients/:patientId/consultation/:appointmentId"
                        element={
                            <RoleProtected roles={['doctor']}>
                                <PatientConsultation />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/appointments/:appointmentId"
                        element={
                            <RoleProtected roles={['root', 'admin', 'doctor', 'nurse', 'staff']}>
                                <AppointmentDetails />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/appointments"
                        element={
                            <RoleProtected roles={['root', 'admin', 'doctor', 'nurse', 'staff']}>
                                <AppointmentList />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/search"
                        element={
                            <RoleProtected roles={['root', 'admin', 'doctor', 'nurse', 'staff']}>
                                <Search />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/tools/reports"
                        element={
                            <RoleProtected roles={['root', 'admin', 'doctor', 'nurse', 'staff']}>
                                <Reports />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/tools/files"
                        element={
                            <RoleProtected roles={['root', 'admin', 'doctor', 'nurse', 'staff']}>
                                <FileManager />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/announcements"
                        element={
                            <RoleProtected roles={['root', 'admin', 'doctor', 'nurse', 'staff']}>
                                <Announcements />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/announcements/:announcementId"
                        element={
                            <RoleProtected roles={['root', 'admin', 'doctor', 'nurse', 'staff']}>
                                <AdminAnnouncementDetails />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/tools/templates"
                        element={
                            <RoleProtected roles={['root', 'admin']}>
                                <TemplateManager />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/tools/facility-requests"
                        element={
                            <RoleProtected roles={['admin', 'doctor', 'nurse', 'staff']} inheritRoot={false}>
                                <FacilityRequests />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/tools"
                        element={
                            <RoleProtected roles={['root', 'admin', 'doctor', 'nurse', 'staff']}>
                                <Tools />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/patients"
                        element={
                            <RoleProtected roles={['root', 'admin', 'doctor']}>
                                <FacilityList title="Patients" kind="patients" />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/doctors"
                        element={
                            <RoleProtected roles={['root', 'admin']}>
                                <FacilityList title="Doctors" kind="doctors" />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/nurses"
                        element={
                            <RoleProtected roles={['root', 'admin']}>
                                <FacilityList title="Nurses" kind="nurses" />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/clinicians"
                        element={
                            <RoleProtected roles={['root', 'admin']}>
                                <AdminMedicalProfessionals />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/referrals"
                        element={
                            <RoleProtected roles={['doctor']}>
                                <Referrals />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/members"
                        element={
                            <RoleProtected roles={['root', 'admin']}>
                                <Members />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/specializations"
                        element={
                            <RoleProtected roles={['root', 'admin']}>
                                <FacilityList title="Specializations" kind="specializations" />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/appointment-changes"
                        element={
                            <RoleProtected roles={['admin', 'staff', 'doctor']}>
                                <AppointmentChanges />
                            </RoleProtected>
                        }
                    />
                    <Route
                        path="/schedules"
                        element={
                            <RoleProtected roles={['root', 'admin', 'staff', 'doctor']}>
                                <ScheduleCalendar />
                            </RoleProtected>
                        }
                    />
                    <Route path="*" element={<RouteFallback />} />
                </RouterRoutes>
            </Suspense>
        </>
    );
}
