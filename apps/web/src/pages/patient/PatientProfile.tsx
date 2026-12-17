import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout.tsx';
import ProfileForm from '../../shared/components/ProfileForm.tsx';

/** Edits the signed-in patient profile. @example <PatientProfile /> */
export default function PatientProfile() {
    return (
        <PatientDashboardLayout>
            <ProfileForm />
        </PatientDashboardLayout>
    );
}
