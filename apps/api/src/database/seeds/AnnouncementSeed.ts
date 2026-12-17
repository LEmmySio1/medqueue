import { randomInt } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { SeedLogger } from '../../lib/SeedLogger.ts';
import { dbConnection } from '../database.ts';
import { announcements } from '../migrations/schema.ts';

const seedTitlePrefix = 'Editorial health update demo:';
const randomFacilityTypes = ['news', 'advisory', 'event'] as const;
type RandomFacilityType = (typeof randomFacilityTypes)[number];
type AnnouncementTypeCode = RandomFacilityType | 'notice' | 'emergency';

const rootAnnouncementCounts: Record<AnnouncementTypeCode, number> = {
    news: 10,
    advisory: 10,
    event: 10,
    notice: 1,
    emergency: 1,
};

const fixedFacilityAnnouncementCounts: Pick<Record<AnnouncementTypeCode, number>, 'notice' | 'emergency'> = {
    notice: 1,
    emergency: 1,
};

type FacilityRow = { facilityId: number; adminUserId: number | null };
type TypeRow = { id: number; code: AnnouncementTypeCode };
type UserRow = { userId: number };

type AnnouncementTemplate = { title: string; htmlContent: string };

function generateLoremIpsumParagraphs(): string {
    const paragraphs = [
        'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed posuere, nisl at gravida tincidunt, lectus sapien porta mauris, vitae posuere arcu erat sed massa.',
        'Vestibulum ante ipsum primis in faucibus orci luctus et ultrices posuere cubilia curae; integer facilisis, sapien sed molestie luctus, nunc turpis interdum nibh, sed dictum mi sapien id arcu.',
        'Curabitur vitae sem eget mauris vestibulum interdum. Integer vitae orci vel arcu volutpat luctus quis vitae lectus.',
    ];
    return paragraphs
        .slice(0, randomInt(2, paragraphs.length + 1))
        .map((paragraph) => `<p>${paragraph}</p>`)
        .join('');
}

const templates: Record<AnnouncementTypeCode, AnnouncementTemplate[]> = {
    news: [
        {
            title: 'COVID-19 vaccine evidence update',
            htmlContent:
                '<img src="https://images.unsplash.com/photo-1604881991720-f91add269bed?auto=format&amp;fit=crop&amp;w=1600&amp;q=80" alt="A clinician preparing a vaccination dose"><p><strong>Development fixture:</strong> this example models a research-news blog post for the portal.</p><h2>Evidence update</h2><p>The World Health Organization continues to review vaccine composition, effectiveness, and protection for people at higher risk of severe COVID-19. Our care teams use current local guidance when discussing vaccination options.</p>' +
                generateLoremIpsumParagraphs() +
                '<h3>What patients can do</h3><ul><li>Ask your clinician whether you are due for a recommended dose.</li><li>Bring your current immunization record to your visit.</li><li>Use verified public-health sources for updates.</li></ul><blockquote>This demonstration is not personal medical advice or a local vaccination schedule.</blockquote><p><a href="https://www.who.int/publications/i/item/who-wer10130-138-156">Read the WHO COVID-19 vaccine position paper</a></p>',
        },
        {
            title: 'Medicine safety and medication review week',
            htmlContent:
                '<img src="https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&amp;fit=crop&amp;w=1600&amp;q=80" alt="Medicine bottles on a pharmacy shelf"><p><strong>Development fixture:</strong> this example models a medicine-safety newsroom post.</p><h2>Bring your medication list</h2><p>During a medication review, a clinician can confirm the medicines, vitamins, and supplements recorded in your care plan and answer questions about safe use.</p>' +
                generateLoremIpsumParagraphs() +
                '<ol><li>Bring all current containers or a written list.</li><li>Include non-prescription products and supplements.</li><li>Tell the care team about new symptoms or concerns.</li></ol><p><strong>Please do not stop or change prescribed medicine</strong> without speaking with your clinician.</p>',
        },
    ],
    advisory: [
        {
            title: 'Planned patient-portal maintenance',
            htmlContent:
                '<img src="https://images.unsplash.com/photo-1584982751601-97dcc096659c?auto=format&amp;fit=crop&amp;w=1600&amp;q=80" alt="Healthcare professional using a tablet"><p><strong>Development fixture:</strong> this example models a service-maintenance advisory.</p><h2>Scheduled window</h2><p>The patient portal and online appointment requests may be intermittently unavailable during the planned maintenance window.</p>' +
                generateLoremIpsumParagraphs() +
                '<ul><li><strong>Window:</strong> Saturday, 10:00 PM to Sunday, 2:00 AM</li><li><strong>Available:</strong> in-person and telephone assistance remain open through normal service channels.</li><li><strong>After maintenance:</strong> sign in again and review any pending requests.</li></ul><blockquote>For urgent symptoms, contact the appropriate emergency service rather than waiting for portal access.</blockquote>',
        },
        {
            title: 'Respiratory illness readiness advisory',
            htmlContent:
                '<img src="https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&amp;fit=crop&amp;w=1600&amp;q=80" alt="Clinician wearing protective equipment"><p><strong>Development fixture:</strong> this example models a respiratory-illness readiness advisory, not a local outbreak declaration.</p><h2>Help protect shared spaces</h2><p>Patients with fever, cough, or other respiratory symptoms should call ahead before arriving when possible. The care team can advise on the most appropriate service pathway.</p>' +
                generateLoremIpsumParagraphs() +
                '<h3>Before your visit</h3><ul><li>Wear a well-fitting mask if directed by facility staff.</li><li>Use hand hygiene stations on arrival and departure.</li><li>Reschedule non-urgent visits if your care team recommends it.</li></ul><p>Follow guidance from local public-health authorities for current outbreak information.</p>',
        },
    ],
    event: [
        {
            title: 'Community prevention and screening forum',
            htmlContent:
                '<img src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&amp;fit=crop&amp;w=1600&amp;q=80" alt="Care team discussing health information"><p><strong>Development fixture:</strong> this example models a community-health event announcement.</p><h2>Talk with the care team</h2><p>Join a short education session on preventive care, medicine safety, and preparing for your next appointment.</p>' +
                generateLoremIpsumParagraphs() +
                '<ul><li>Bring questions about screening and follow-up care.</li><li>Learn how to keep your health record current.</li><li>Ask where to find verified health information.</li></ul><p>Registration and timing are confirmed by your facility.</p>',
        },
    ],
    notice: [
        {
            title: 'Clinic access and check-in reminder',
            htmlContent:
                '<p><strong>Development fixture:</strong> please arrive 15 minutes before your confirmed appointment to complete check-in. Bring a valid photo ID, referral documents when applicable, and your current medication list.</p><h2>Need to change your visit?</h2><p>Contact the facility as early as possible so the care team can assist with the next available option.</p>',
        },
    ],
    emergency: [
        {
            title: 'Urgent service-routing demonstration',
            htmlContent:
                '<img src="https://images.unsplash.com/photo-1584982751601-97dcc096659c?auto=format&amp;fit=crop&amp;w=1600&amp;q=80" alt="Healthcare worker reviewing an urgent care plan"><p><strong>Development fixture:</strong> this is a simulated urgent service notice for interface testing only.</p><h2>Where to seek urgent help</h2><p>For a life-threatening emergency, contact local emergency services immediately. Do not wait for a reply through the patient portal.</p>' +
                generateLoremIpsumParagraphs() +
                '<blockquote>This simulated post does not report a real incident or service disruption.</blockquote>',
        },
    ],
};

function pick<T>(items: readonly T[]): T {
    return items[randomInt(items.length)];
}

/** Builds independently randomized feed-post counts for one facility. */
export function buildFacilityAnnouncementCounts(randomCount: () => number): Record<RandomFacilityType, number> {
    return Object.fromEntries(randomFacilityTypes.map((type) => [type, randomCount()])) as Record<
        RandomFacilityType,
        number
    >;
}

/**
 * Creates idempotent, development-only announcement examples for every active facility and the root portal.
 *
 * @remarks Each facility receives one notice and emergency plus 1–20 each of news, advisory, and event posts.
 * The root portal receives 10 each of news, advisory, and event posts plus one notice and emergency. Facility
 * announcements are authored by an assigned administrator where available, otherwise the root development user.
 */
export async function AnnouncementSeed(): Promise<number> {
    if (process.env.NODE_ENV === 'production') {
        SeedLogger.warning('Demo announcements', 'production environment detected; skipping.');
        return 0;
    }

    const existing = await dbConnection.execute(sql`select 1
                                                     from announcements
                                                     where title like ${`${seedTitlePrefix}%`}
                                                     limit 1`);
    if (existing.rows[0]) {
        SeedLogger.warning('Demo announcements', 'seed records already exist; skipping.');
        return 0;
    }

    return dbConnection.transaction(async (tx) => {
        const [rootResult, typeResult, facilityResult] = await Promise.all([
            tx.execute(sql`select u.id as "userId"
                           from users u
                                    join user_roles ur on ur.user_id = u.id and ur.deleted_at is null
                                    join roles r on r.id = ur.role_id
                           where r.code = 'root'
                             and u.is_active is true
                             and u.deleted_at is null
                           order by u.id
                           limit 1`),
            tx.execute(sql`select id, code from announcement_types`),
            tx.execute(sql`select f.id as "facilityId",
                                  (
                                      select sf.user_id
                                      from staff_facilities sf
                                               join users u on u.id = sf.user_id
                                               join user_roles ur on ur.user_id = u.id and ur.deleted_at is null
                                               join roles r on r.id = ur.role_id
                                      where sf.facility_id = f.id
                                        and sf.is_active is true
                                        and u.is_active is true
                                        and u.deleted_at is null
                                        and r.code = 'admin'
                                      order by sf.user_id
                                      limit 1
                                  ) as "adminUserId"
                           from facilities f
                           where f.is_active is true
                           order by f.id`),
        ]);
        const root = rootResult.rows[0] as UserRow | undefined;
        const types = new Map((typeResult.rows as TypeRow[]).map(({ code, id }) => [code, id]));
        const facilities = facilityResult.rows as FacilityRow[];

        if (!root || (Object.keys(rootAnnouncementCounts) as AnnouncementTypeCode[]).some((type) => !types.has(type))) {
            throw new Error('An active root user and all announcement types are required before announcement seeding.');
        }

        const now = new Date();
        let sequence = 0;
        const createRecord = (type: AnnouncementTypeCode, facilityId: number | undefined, createdByUserId: number) => {
            sequence += 1;
            const template = pick(templates[type]);
            return {
                announcementTypeId: types.get(type)!,
                facilityId,
                createdByUserId,
                title: `${seedTitlePrefix} ${template.title} ${sequence}`,
                htmlContent: template.htmlContent,
                publishedAt: now,
                createdAt: now,
                updatedAt: now,
            };
        };

        const records = (Object.entries(rootAnnouncementCounts) as Array<[AnnouncementTypeCode, number]>).flatMap(
            ([type, count]) => Array.from({ length: count }, () => createRecord(type, undefined, root.userId)),
        );
        for (const facility of facilities) {
            const randomCounts = buildFacilityAnnouncementCounts(() => randomInt(1, 21));
            const creatorUserId = facility.adminUserId ?? root.userId;
            for (const [type, count] of Object.entries({
                ...randomCounts,
                ...fixedFacilityAnnouncementCounts,
            }) as Array<[AnnouncementTypeCode, number]>) {
                records.push(
                    ...Array.from({ length: count }, () => createRecord(type, facility.facilityId, creatorUserId)),
                );
            }
        }

        await tx.insert(announcements).values(records);
        SeedLogger.success(
            'Demo announcements',
            `created ${records.length} root and facility announcement examples for ${facilities.length} facilities.`,
        );
        return records.length;
    });
}
