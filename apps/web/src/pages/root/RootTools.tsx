import { Link } from 'react-router-dom';
import NavigationIcon from '../../shared/components/NavigationIcon.tsx';

/** Renders the database-wide root tools workspace. */
export default function RootTools() {
    const tools = [
        ['Reports', 'Create network-wide reports using root-authorized data.', '/root/tools/reports', 'reports'],
        ['File Manager', 'Manage root-authorized files.', '/root/tools/files', 'files'],
        [
            'Template Manager',
            'Manage network-wide communication and report templates.',
            '/root/tools/templates',
            'templates',
        ],
        [
            'Send Mail',
            'Compose an approved HTML email for any valid email address.',
            '/root/tools/send-mail',
            'announcements',
        ],
        ['System Status', 'Review database capacity and active users.', '/root/tools/system-status', 'dashboard'],
        ['Event Logs', 'Review security and operational mutations by facility.', '/root/tools/event-logs', 'search'],
        [
            'Visuals',
            'Control page headers and theme switching across operational portals.',
            '/root/tools/visuals',
            'settings',
        ],
    ] as const;
    return (
        <section aria-labelledby="root-tools-heading" className="space-y-6">
            <header className="portal-page-header">
                <div className="portal-page-header-content">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">System workspace</p>
                    <h1 id="root-tools-heading" className="mt-1 text-3xl font-extrabold">
                        Tools
                    </h1>
                    <p className="mt-2 text-sm text-slate-600">
                        Open database-wide administration and monitoring resources.
                    </p>
                </div>
            </header>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {tools.map(([title, description, to, icon]) => (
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
