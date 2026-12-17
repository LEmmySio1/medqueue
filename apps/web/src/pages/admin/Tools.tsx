import { Link } from 'react-router-dom';
import { session } from '../../api.ts';
import NavigationIcon from '../../shared/components/NavigationIcon.tsx';

type Tool = {
    title: string;
    description: string;
    to: string;
    icon: 'reports' | 'files' | 'templates';
    roles: string[];
};

/** Renders the selected facility's administrative tools workspace. */
export default function Tools() {
    const role = session()?.role;
    const tools: Tool[] = [
        {
            title: 'Reports',
            description: 'Create reports using data authorized for the selected facility.',
            to: '/tools/reports',
            icon: 'reports',
            roles: ['root', 'admin', 'doctor', 'nurse', 'staff'],
        },
        {
            title: 'File Manager',
            description: 'Securely manage facility-authorized files.',
            to: '/tools/files',
            icon: 'files',
            roles: ['root', 'admin', 'doctor', 'nurse', 'staff'],
        },
        {
            title: 'Template Manager',
            description: 'Manage the selected facility’s approved communications and report templates.',
            to: '/tools/templates',
            icon: 'templates',
            roles: ['root', 'admin'],
        },
        {
            title: 'Facility Requests',
            description: 'Discuss leave, off days, scheduling conflicts, and updates with facility administrators.',
            to: '/tools/facility-requests',
            icon: 'files',
            roles: ['admin', 'doctor', 'nurse', 'staff'],
        },
    ];
    const availableTools = tools.filter((tool) => role !== undefined && tool.roles.includes(role));

    return (
        <section aria-labelledby="tools-heading" className="space-y-6">
            <header className="portal-page-header">
                <div className="portal-page-header-content">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Workspace</p>
                    <h1 id="tools-heading" className="mt-1 text-3xl font-extrabold">
                        Tools
                    </h1>
                    <p className="mt-2 text-sm text-slate-600">Open resources authorized for this facility.</p>
                </div>
            </header>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {availableTools.map(({ title, description, to, icon }) => (
                    <Link
                        key={to}
                        to={to}
                        className="group rounded border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                        <span className="portal-accent-icon grid h-10 w-10 place-items-center rounded bg-teal-50 text-teal-700">
                            <NavigationIcon name={icon} />
                        </span>
                        <h2 className="mt-4 text-lg font-bold">{title}</h2>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
                        <span className="mt-4 inline-flex text-sm font-bold text-teal-700">Open tool →</span>
                    </Link>
                ))}
            </div>
        </section>
    );
}
