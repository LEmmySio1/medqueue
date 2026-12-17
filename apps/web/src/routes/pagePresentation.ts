/**
 * Returns the browser title for an application URL.
 *
 * @example
 * pageTitleFor('/patient/profile'); // 'My Profile | MedQueue Flow'
 */
export function pageTitleFor(pathname: string, isAdminBasename = false): string {
    /**
     * Stores normalized Path for the current module operation.
     * @type {string}
     * @example
     * const normalizedPath = value;
     */

    const currentPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    const normalizedPath =
        currentPath === '/admin' ? '/' : currentPath.startsWith('/admin/') ? currentPath.slice(6) : currentPath;
    const isAdminRoute = currentPath === '/admin' || currentPath.startsWith('/admin/') || isAdminBasename;

    /**
     * Stores titles for the current module operation.
     * @type {Record<string, string>}
     * @example
     * const titles = value;
     */

    const titles: Record<string, string> = {
        '/': isAdminRoute ? 'Dashboard | MedQueue Flow' : 'Connected Care | MedQueue Flow',
        '/referrals': 'Referrals | MedQueue Flow',
        '/patient/referrals': 'My Referrals | MedQueue Flow',
        '/login': 'Sign In | MedQueue Flow',
        '/register': 'Create Care Account | MedQueue Flow',
        '/agreement': 'User Agreement | MedQueue Flow',
        '/privacy': 'Privacy Policy | MedQueue Flow',
        '/about': 'About MedQueue Flow | MedQueue Flow',
        '/contact': 'Contact Us | MedQueue Flow',
        '/explore': 'Explore Capabilities | MedQueue Flow',
        '/find-care': 'Find Care | MedQueue Flow',
        '/our-network': 'Our Network | MedQueue Flow',
        '/logout': 'Signing Out | MedQueue Flow',
        '/pending-account-setup': 'Account Setup | MedQueue Flow',
        '/profile': 'My Profile | MedQueue Flow',
        '/account-settings': 'Account Settings | MedQueue Flow',
        '/todays-appointments': "Today's Appointments | MedQueue Flow",
        '/appointments': 'Appointments | MedQueue Flow',
        '/announcements': 'Announcements | MedQueue Flow',
        '/search': 'Search | MedQueue Flow',
        '/patients': 'Patients | MedQueue Flow',
        '/doctors': 'Doctors | MedQueue Flow',
        '/nurses': 'Nurses | MedQueue Flow',
        '/clinicians': 'Clinicians | MedQueue Flow',
        '/members': 'Members | MedQueue Flow',
        '/specializations': 'Specializations | MedQueue Flow',
        '/schedules': 'Schedules | MedQueue Flow',
        '/appointment-changes': 'Appointment Changes | MedQueue Flow',
        '/patient/appointment-changes': 'Appointment Changes | MedQueue Flow',
        '/tools/reports': 'Reports | MedQueue Flow',
        '/tools/files': 'File Manager | MedQueue Flow',
        '/tools/templates': 'Template Manager | MedQueue Flow',
        '/tools/facility-requests': 'Facility Requests | MedQueue Flow',
        '/tools': 'Tools | MedQueue Flow',
        '/patient': 'Find Care | MedQueue Flow',
        '/patient/our-network': 'Our Network | MedQueue Flow',
        '/patient/appointments': 'My Appointments | MedQueue Flow',
        '/patient/outcomes': 'My Outcomes | MedQueue Flow',
        '/patient/files': 'Shared Files | MedQueue Flow',
        '/patient/profile': 'My Profile | MedQueue Flow',
        '/patient/account-settings': 'Account Settings | MedQueue Flow',
        '/root': 'Root Dashboard | MedQueue Flow',
        '/root/search': 'Root Search | MedQueue Flow',
        '/root/profile': 'My Profile | MedQueue Flow',
        '/root/appointments': 'Root Appointments | MedQueue Flow',
        '/root/announcements': 'Announcements | MedQueue Flow',
        '/root/organizations': 'Organizations | MedQueue Flow',
        '/root/facilities': 'Facilities | MedQueue Flow',
        '/root/facilities/types': 'Facility Types | MedQueue Flow',
        '/root/patients': 'Patients | MedQueue Flow',
        '/root/doctors': 'Doctors | MedQueue Flow',
        '/root/doctor-schedules': 'Schedules | MedQueue Flow',
        '/root/nurses': 'Nurses | MedQueue Flow',
        '/nursing/todays-appointments': 'Today’s Appointments | MedQueue Flow',
        '/root/users': 'Users | MedQueue Flow',
        '/root/staffs': 'Staff | MedQueue Flow',
        '/root/specializations': 'Specializations | MedQueue Flow',
        '/root/clinicians': 'Clinicians | MedQueue Flow',
        '/root/tools/reports': 'Network Reports | MedQueue Flow',
        '/root/tools/files': 'File Manager | MedQueue Flow',
        '/root/tools/templates': 'Template Manager | MedQueue Flow',
        '/root/tools': 'Tools | MedQueue Flow',
        '/root/tools/send-mail': 'Send Mail | MedQueue Flow',
        '/root/tools/system-status': 'System Status | MedQueue Flow',
        '/root/tools/event-logs': 'Event Logs | MedQueue Flow',
        '/root/tools/visuals': 'Visuals | MedQueue Flow',
        '/root/account-settings': 'Account Settings | MedQueue Flow',
    };
    if (/^\/patients\/[^/]+\/consultation\/[^/]+$/.test(normalizedPath)) {
        return 'Patient Consultation | MedQueue Flow';
    }
    if (/^\/announcements\/[^/]+$/.test(normalizedPath) || /^\/root\/announcements\/[^/]+$/.test(currentPath)) {
        return 'Announcement Details | MedQueue Flow';
    }
    if (/^\/patients\/[^/]+$/.test(normalizedPath) || /^\/root\/patients\/[^/]+$/.test(currentPath)) {
        return 'Patient Record | MedQueue Flow';
    }
    if (/^\/root\/doctors\/[^/]+$/.test(currentPath)) {
        return 'Doctor Profile | MedQueue Flow';
    }
    if (/^\/root\/nurses\/[^/]+$/.test(currentPath) || /^\/nurses\/[^/]+$/.test(normalizedPath)) {
        return 'Nurse Profile | MedQueue Flow';
    }
    if (/^\/root\/facilities\/[^/]+$/.test(currentPath) || /^\/facilities\/[^/]+$/.test(normalizedPath)) {
        return 'Facility | MedQueue Flow';
    }
    if (/^\/doctors\/[^/]+$/.test(normalizedPath)) {
        return 'Doctor Profile | MedQueue Flow';
    }
    if (/^\/appointments\/[^/]+$/.test(normalizedPath)) {
        return 'Appointment Details | MedQueue Flow';
    }
    if (/^\/root\/appointments\/[^/]+$/.test(currentPath)) {
        return 'Appointment Record | MedQueue Flow';
    }
    if (/^\/patient\/appointments\/[^/]+$/.test(currentPath)) {
        return 'Appointment Record | MedQueue Flow';
    }
    if (
        /^\/our-network\/facility\/[^/]+$/.test(currentPath) ||
        /^\/patient\/our-network\/facility\/[^/]+$/.test(currentPath)
    ) {
        return 'Facility Info | MedQueue Flow';
    }
    if (/^\/patient\/outcomes\/[^/]+$/.test(currentPath)) {
        return 'Care Outcome | MedQueue Flow';
    }
    return titles[normalizedPath] ?? 'Page Not Found | MedQueue Flow';
}

/** Shared table grid treatment for data listings. */
export const standardTableClassName =
    'w-full border-collapse border border-slate-200 text-left text-sm [&_th]:border-b [&_th]:border-slate-200 [&_th]:whitespace-nowrap [&_th]:px-4 [&_th]:py-3 [&_th]:text-[11px] [&_th]:font-extrabold [&_th]:uppercase [&_th]:tracking-[.08em] [&_th]:text-slate-500 [&_td]:border-b [&_td]:border-slate-200 [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle [&_td]:text-slate-700';
