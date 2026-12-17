import { Link } from 'react-router-dom';
import { session } from '../../../api';

/** Uses existing dashboard counts, without another polling request or task table. */
export default function CareTasks({
    stats,
}: {
    stats?: { pendingToday?: number; awaitingIntake?: number; readyForDoctor?: number };
}) {
    const role = session()?.role;
    if (!stats || !['admin', 'nurse', 'staff'].includes(role ?? '')) return null;
    const queue = role === 'admin' ? '/todays-appointments' : '/nursing/todays-appointments';
    const tasks = [
        ...(role === 'nurse'
            ? []
            : [
                  {
                      count: stats.pendingToday ?? 0,
                      label: 'Pending requests today',
                      to: '/appointments?status=pending',
                  },
              ]),
        { count: stats.awaitingIntake ?? 0, label: 'Arrived · Awaiting intake', to: queue },
        { count: stats.readyForDoctor ?? 0, label: 'Ready for doctor', to: queue },
    ];
    return (
        <section className="mt-5 rounded border border-slate-200 bg-white p-4" aria-label="Today’s next actions">
            <h2 className="text-balance font-bold">Today’s next actions</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {tasks.map((task) => (
                    <Link
                        key={task.label}
                        to={task.to}
                        className="rounded border border-slate-200 p-3 text-sm hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                    >
                        <span className="block text-xl font-bold tabular-nums text-teal-800">{task.count}</span>
                        {task.label}
                    </Link>
                ))}
            </div>
        </section>
    );
}
