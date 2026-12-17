import { ReportWorkspace } from '../../shared/components/ReportWorkspace';

/** Provides private, facility-scoped PDF exports for the operational workspace. */
export default function Reports() {
    return <ReportWorkspace scope="facility" />;
}
