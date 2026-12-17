import { PatientRecordPage } from '../../shared/components/PatientRecordPage';

/** Shows an operational patient's longitudinal record within the selected facility. */
export default function Patient() {
    return <PatientRecordPage scope="admin" />;
}
