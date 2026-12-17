import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout.tsx';
import AccountSettings from '../../shared/components/AccountSettings.tsx';

/** Provides the patient portal shell around account settings. @example <PatientAccountSettingsLayout /> */
export default function PatientAccountSettings() {
    return (
        <PatientDashboardLayout>
            <AccountSettings />
        </PatientDashboardLayout>
    );
}
