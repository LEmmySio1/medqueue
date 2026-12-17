import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';

const sections = {
    agreement: {
        title: 'User Agreement',
        intro: 'MedQueue Flow helps patients find participating care services and manage appointments while helping authorized care teams coordinate those services.',
        items: [
            [
                'Using the service',
                'Use the portal only for yourself or someone you are authorized to represent. Keep sign-in details private and provide accurate, current registration information.',
            ],
            [
                'Your rights',
                'You can access your account information, request corrections through your care provider, choose whether to use optional features, and contact us with concerns about access or service quality.',
            ],
            [
                'Care decisions',
                'The portal supports coordination; it does not replace emergency services, professional clinical advice, diagnosis, or treatment. Contact local emergency services for urgent care.',
            ],
            [
                'Respectful use',
                'Do not attempt to access another person’s data, disrupt the service, or submit misleading appointment information. We may restrict access to protect patients and the service.',
            ],
        ],
    },
    privacy: {
        title: 'Privacy Policy',
        intro: 'This notice describes how the MedQueue Flow portal handles personal information for accounts, appointments, referrals, and care coordination. Your care provider can explain the processing and retention rules that apply to your medical record.',
        items: [
            [
                'Information we use',
                'We process registration details, contact information, appointment details, profile information, and clinical information that authorized care teams record for your care.',
            ],
            [
                'Why we use it',
                'Information is used to create and secure your account, arrange and manage appointments, support authorized care delivery, and maintain the security and reliability of the portal.',
            ],
            [
                'Who can access it',
                'Access is limited by role and care relationship. Patients can access only their own records; facility teams require an active facility assignment; network administrators have separately authorized oversight access.',
            ],
            [
                'Your choices and rights',
                'You may request information, access, correction, and, where applicable, objection, blocking, erasure, or data portability. You may withdraw consent for processing that relies on consent or raise a complaint with the National Privacy Commission. Some records must remain available for lawful care, recordkeeping, or legal claims. Contact your care provider or use Contact Us; identity verification may be needed before records are disclosed or changed.',
            ],
            [
                'Security and retention',
                'The portal uses authenticated access, role and facility checks, encrypted clinical narrative fields, and limited operational logs. Closing an account or cancelling an appointment does not automatically erase its clinical history. Medical records, attachments, audit history, and backups require a retention schedule approved by the responsible organization, including any legal hold. Ask your provider for the applicable period; this portal does not currently apply automatic clinical-record deletion.',
            ],
            [
                'Cookies and browser storage',
                'The medqueue_refresh cookie supports session renewal. It is HttpOnly, uses SameSite=Lax, and is Secure in production. Remembered sessions have a configured expiry (30 days by default, at most 90 days). Browser storage holds session information and preferences; offline storage holds app files. Signing out clears the portal session but some preferences and app files remain until you clear site data. Dismissing the storage notice is not consent to optional tracking. The application does not include advertising cookies.',
            ],
            [
                'Short-lived operational records',
                'Realtime update events expire after 24 hours by default (configuration is limited to 1–168 hours). Expired events and expired session-token hashes are cleaned up at startup and hourly in limited batches. Expired tokens cannot renew a session even while awaiting cleanup. Cleanup can be delayed during an outage or a large backlog.',
            ],
            [
                'Service providers and referrals',
                'Authorized referrals share information needed for a care handoff. Hosting, email delivery, and other configured service providers may process information to operate the portal. The interface loads fonts from Google, which receives connection information such as your IP address. Ask the operating organization about its providers, processing locations, and safeguards. Do not send clinical documents or passwords through the general Contact Us form.',
            ],
        ],
    },
} as const;

/** Renders the public User Agreement and Privacy Policy. */
export default function Legal({ document }: { document: keyof typeof sections }) {
    const content = sections[document];
    return (
        <PublicPortalLayout>
            <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12 sm:py-16">
                <div className="rounded-[1.5rem] border border-slate-200 bg-white p-7 shadow-[0_1.5rem_3rem_rgba(15,118,110,.06)] sm:p-10">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">MedQueue Flow</p>
                    <h1 className="mt-3 text-4xl font-extrabold text-teal-950">{content.title}</h1>
                    <p className="mt-5 text-base leading-7 text-slate-700">{content.intro}</p>
                    <div className="mt-10 space-y-7">
                        {content.items.map(([heading, copy]) => (
                            <section key={heading} id={heading.toLowerCase().replaceAll(' ', '-')}>
                                <h2 className="text-lg font-extrabold text-teal-950">{heading}</h2>
                                <p className="mt-2 leading-7 text-slate-700">{copy}</p>
                            </section>
                        ))}
                    </div>
                    <p className="mt-10 border-t border-teal-900/10 pt-6 text-sm leading-6 text-slate-600">
                        This policy applies to the MedQueue Flow portal. For questions or requests about your
                        information, contact your participating care provider or use{' '}
                        <a href="/contact" className="font-semibold text-teal-700 underline">
                            Contact Us
                        </a>
                        .
                    </p>
                </div>
            </main>
        </PublicPortalLayout>
    );
}
