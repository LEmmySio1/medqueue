/**
 * Defines the navigation Icon Name type.
 * @example
 * const value: NavigationIconName = undefined as NavigationIconName;
 */
export type NavigationIconName =
    | 'account'
    | 'announcements'
    | 'appointments'
    | 'calendar'
    | 'dashboard'
    | 'doctors'
    | 'facilities'
    | 'files'
    | 'hierarchy-2'
    | 'facility-types'
    | 'members'
    | 'nurses'
    | 'outcomes'
    | 'patients'
    | 'root-appointments'
    | 'root-dashboard'
    | 'root-doctors'
    | 'root-nurses'
    | 'root-patients'
    | 'root-schedules'
    | 'root-search'
    | 'root-specializations'
    | 'root-users'
    | 'reports'
    | 'search'
    | 'settings'
    | 'specializations'
    | 'today'
    | 'templates'
    | 'tools'
    | 'users';

const tablerIcons: Record<NavigationIconName, ComponentType<IconProps>> = {
    account: IconUser,
    announcements: IconBell,
    appointments: IconCalendarClock,
    calendar: IconCalendar,
    dashboard: IconLayoutDashboard,
    doctors: IconStethoscope,
    facilities: IconBuildingHospital,
    files: IconFile,
    'hierarchy-2': IconHierarchy2,
    'facility-types': IconTags,
    members: IconAddressBook,
    nurses: IconHeartHandshake,
    outcomes: IconReportAnalytics,
    patients: IconUserHeart,
    'root-appointments': IconCalendarClock,
    'root-dashboard': IconLayoutDashboard,
    'root-doctors': IconStethoscope,
    'root-nurses': IconHeartHandshake,
    'root-patients': IconUserHeart,
    'root-schedules': IconCalendar,
    'root-search': IconSearch,
    'root-specializations': IconTags,
    'root-users': IconUsers,
    reports: IconReportAnalytics,
    search: IconSearch,
    settings: IconSettings,
    specializations: IconTags,
    today: IconCalendarClock,
    templates: IconTemplate,
    tools: IconTools,
    users: IconUserPlus,
};

/** Renders a concise, medical-context navigation icon. @example <NavigationIcon name="appointments" /> */
export default function NavigationIcon({
    name,
}: {
    /**
     * Represents name.
     * @type {NavigationIconName}
     * @example
     * name: undefined
     */
    name: NavigationIconName;
}) {
    const Icon = tablerIcons[name];
    return <Icon aria-hidden="true" className="h-[1.125rem] w-[1.125rem] shrink-0" stroke={1.8} />;
}
import {
    IconAddressBook,
    IconBell,
    IconBuildingHospital,
    IconCalendar,
    IconCalendarClock,
    IconFile,
    IconHeartHandshake,
    IconHierarchy2,
    IconLayoutDashboard,
    IconReportAnalytics,
    IconSearch,
    IconSettings,
    IconStethoscope,
    IconTags,
    IconTemplate,
    IconTools,
    IconUser,
    IconUserHeart,
    IconUserPlus,
    IconUsers,
    type IconProps,
} from '@tabler/icons-react';
import type { ComponentType } from 'react';
