import { PatientRecordPage } from '../../shared/components/PatientRecordPage';

/** Shows a root-authorized patient's database-wide longitudinal record. */
export default function RootPatient() {
    return <PatientRecordPage scope="root" />;
}
