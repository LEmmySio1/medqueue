import UserAvatar from './UserAvatar.tsx';
import {
    IconAlertTriangle,
    IconArticle,
    IconBell,
    IconCalendar,
    IconInfoCircle,
    type Icon as TablerIcon,
} from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { announcementPlainText, sanitizeAnnouncementHtml } from '../../utils/sanitizeAnnouncementHtml.ts';
import { formatDisplayInstantDateTime } from '../../utils/dateTime.ts';

export type Announcement = {
    id: number;
    title: string;
    htmlContent: string;
    publishedAt: string;
    facilityId: number | null;
    facilityName: string | null;
    type: 'news' | 'notice' | 'emergency' | 'advisory' | 'event';
    typeName: string;
    typeDescription: string;
    typeIcon: string;
    creatorName: string;
    creatorAvatarUrl: string | null;
};

/** Maps each persisted announcement type to a distinct, meaningful glyph. */
export function AnnouncementTypeIcon({
    type,
    className = 'size-4',
}: {
    type: Announcement['type'];
    className?: string;
}) {
    const icons: Record<Announcement['type'], TablerIcon> = {
        news: IconArticle,
        notice: IconBell,
        emergency: IconAlertTriangle,
        advisory: IconInfoCircle,
        event: IconCalendar,
    };
    const Icon = icons[type];
    return <Icon aria-hidden="true" className={className} />;
}

const typeClass: Record<Announcement['type'], string> = {
    news: 'bg-sky-50 text-sky-800',
    notice: 'bg-amber-50 text-amber-900',
    emergency: 'bg-red-50 text-red-900',
    advisory: 'bg-violet-50 text-violet-800',
    event: 'bg-emerald-50 text-emerald-800',
};

/** Identifies whether an announcement applies across the network or to one facility. */
export function AnnouncementScopeBadge({
    announcement,
    labelStyle = 'scope',
}: {
    announcement: Pick<Announcement, 'facilityId' | 'facilityName'>;
    /** Uses concise facility and general labels when an announcement card already supplies category context. */
    labelStyle?: 'scope' | 'general';
}) {
    const networkWide = !announcement.facilityId;
    const label =
        labelStyle === 'general'
            ? networkWide
                ? 'General'
                : announcement.facilityName
            : networkWide
              ? 'Network-wide'
              : `Facility-wide · ${announcement.facilityName}`;
    return (
        <span
            className="inline-flex max-w-full items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700"
            title={
                networkWide
                    ? 'Network-wide announcement'
                    : `Facility-wide announcement for ${announcement.facilityName}`
            }
        >
            {label}
        </span>
    );
}

/** Renders a feed-style announcement with creator identity and server-sanitized HTML content. */
export function AnnouncementCard({
    announcement,
    token,
    actions,
    detailHref,
    compact = false,
    scopeLabelStyle = 'scope',
}: {
    announcement: Announcement;
    token: string;
    actions?: React.ReactNode;
    detailHref?: string;
    compact?: boolean;
    scopeLabelStyle?: 'scope' | 'general';
}) {
    return (
        <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
                <UserAvatar
                    name={announcement.creatorName}
                    avatarUrl={announcement.creatorAvatarUrl}
                    token={token}
                    size="md"
                />
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <p className="font-bold text-slate-900">{announcement.creatorName}</p>
                            <p className="text-xs text-slate-500">
                                Display time: {formatDisplayInstantDateTime(announcement.publishedAt)}
                                {announcement.facilityName ? ` · ${announcement.facilityName}` : ' · Network-wide'}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <AnnouncementScopeBadge announcement={announcement} labelStyle={scopeLabelStyle} />
                            <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${typeClass[announcement.type]}`}
                            >
                                <AnnouncementTypeIcon type={announcement.type} className="size-3.5" />{' '}
                                {announcement.typeName}
                            </span>
                        </div>
                    </div>
                    <h2 className="mt-4 text-balance text-lg font-extrabold text-slate-950">
                        {detailHref ? (
                            <Link
                                to={detailHref}
                                className="rounded text-left hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                            >
                                {announcement.title}
                            </Link>
                        ) : (
                            announcement.title
                        )}
                    </h2>
                    {compact ? (
                        <p className="mt-2 line-clamp-2 text-pretty text-sm leading-6 text-slate-700">
                            {announcementPlainText(announcement.htmlContent)}
                        </p>
                    ) : (
                        <div
                            className="announcement-content mt-2 overflow-x-auto text-pretty text-sm leading-6 text-slate-700 [&_img]:mt-5 [&_img]:max-h-96 [&_img]:w-full [&_img]:rounded-lg [&_img]:object-cover [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:p-2 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-50 [&_th]:p-2 [&_th]:text-left"
                            dangerouslySetInnerHTML={{ __html: sanitizeAnnouncementHtml(announcement.htmlContent) }}
                        />
                    )}
                    {actions && <div className="mt-5 flex flex-wrap gap-2">{actions}</div>}
                </div>
            </div>
        </article>
    );
}
