import AppointmentChangesWorkspace from '../../shared/components/AppointmentChangesWorkspace';
import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout';
/** Patient-owned appointment relocation proposals and decisions. @example <PatientAppointmentChanges /> */
export default function PatientAppointmentChanges() {
    return (
        <PatientDashboardLayout>
            <AppointmentChangesWorkspace patient />
        </PatientDashboardLayout>
    );
}
