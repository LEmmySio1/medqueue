import { Link, useLocation } from 'react-router-dom';
import { pageTitleFor } from '../../routes/pagePresentation.ts';

type PortalBreadcrumbsProps = {
    scope: 'admin' | 'root';
};

/** Renders the current portal route as persistent, accessible breadcrumb navigation. */
export default function PortalBreadcrumbs({ scope }: PortalBreadcrumbsProps) {
    const location = useLocation();
    const dashboardPath = scope === 'root' ? '/root' : '/';
    const toolsPath = scope === 'root' ? '/root/tools' : '/tools';
    const pathname = location.pathname.replace(/\/+$/, '') || dashboardPath;
    const isDashboard = pathname === dashboardPath || (scope === 'admin' && pathname === '/admin');
    const isToolsRoute = pathname === toolsPath || pathname.startsWith(`${toolsPath}/`);
    const currentLabel = pageTitleFor(pathname, scope === 'admin').replace(' | MedQueue Flow', '');
    const parentCrumb =
        scope === 'root' && /^\/root\/appointments\/[^/]+$/.test(pathname)
            ? { label: 'Appointments', to: '/root/appointments' }
            : scope === 'root' && /^\/root\/patients\/[^/]+$/.test(pathname)
              ? { label: 'Patients', to: '/root/patients' }
              : null;
    const crumbs = [
        { label: 'Dashboard', to: dashboardPath },
        ...(isToolsRoute && pathname !== toolsPath ? [{ label: 'Tools', to: toolsPath }] : []),
        ...(parentCrumb ? [parentCrumb] : []),
        ...(isDashboard ? [] : [{ label: currentLabel, to: pathname }]),
    ];

    return (
        <nav aria-label="Breadcrumb" className="overflow-x-auto">
            <ol className="flex min-w-max items-center gap-2 text-xs font-semibold text-slate-600">
                {crumbs.map((crumb, index) => {
                    const isCurrent = index === crumbs.length - 1;
                    return (
                        <li key={crumb.to} className="flex items-center gap-2">
                            {index > 0 && (
                                <span aria-hidden="true" className="text-slate-400">
                                    /
                                </span>
                            )}
                            {isCurrent ? (
                                <span aria-current="page" className="text-teal-900">
                                    {crumb.label}
                                </span>
                            ) : (
                                <Link
                                    to={crumb.to}
                                    className="rounded text-teal-700 hover:text-teal-900 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                                >
                                    {crumb.label}
                                </Link>
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
