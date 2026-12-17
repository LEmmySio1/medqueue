import { ReportWorkspace } from '../../shared/components/ReportWorkspace';

/** Provides root-only, network-wide PDF exports. */
export default function RootReports() {
    return <ReportWorkspace scope="root" />;
}
