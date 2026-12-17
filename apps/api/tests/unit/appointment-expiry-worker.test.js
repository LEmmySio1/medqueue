import { assert, expect, test, vi } from 'vitest';

vi.mock('../../src/app/services/ClinicalEncryption.ts', () => ({
    encryptClinical: (value) => `test-encrypted:${value}`,
    decryptClinicalResult: (result) => result,
}));
vi.mock('../../src/app/services/NotificationService.ts', () => ({ createNotification: vi.fn(async () => {}) }));
vi.mock('../../src/app/services/RealtimeEventService.ts', () => ({ recordRealtimeEvent: vi.fn(async () => 'event') }));
import { createNotification } from '../../src/app/services/NotificationService.ts';
import { recordRealtimeEvent } from '../../src/app/services/RealtimeEventService.ts';
import { PgDialect } from 'drizzle-orm/pg-core';

const worker = await import('../../src/app/services/AppointmentExpiryWorker.ts');

test('uses a five-minute appointment expiry interval by default', () => {
    assert.equal(worker.appointmentExpiryIntervalMs(undefined), 300_000);
});

test('accepts a configured appointment expiry interval and rejects unsafe values', () => {
    assert.equal(worker.appointmentExpiryIntervalMs('120000'), 120_000);
    assert.throws(() => worker.appointmentExpiryIntervalMs('999'), /at least 1000 milliseconds/);
    assert.throws(() => worker.appointmentExpiryIntervalMs('five minutes'), /whole number/);
});

test('uses a validated configured appointment expiry timezone', () => {
    assert.equal(worker.appointmentExpiryTimeZone('America/New_York'), 'America/New_York');
    assert.throws(() => worker.appointmentExpiryTimeZone('not-a-timezone'), /valid IANA timezone/);
});

test('respects NO_COLOR for terminal log output', () => {
    const originalNoColor = process.env.NO_COLOR;
    process.env.NO_COLOR = '1';

    try {
        assert.equal(worker.colorizeAppointmentExpiryLog('Worker started', 'cyan'), 'Worker started');
    } finally {
        if (originalNoColor === undefined) delete process.env.NO_COLOR;
        else process.env.NO_COLOR = originalNoColor;
    }
});

test('retries after a failed check instead of terminating the worker', async () => {
    let calls = 0;
    const errors = [];
    const workerProcess = worker.startAppointmentExpiryWorker(
        async () => {
            calls += 1;
            if (calls === 1) throw new Error('Temporary database failure');
            return { pendingCancelled: 0, confirmedCancelled: 0, totalCancelled: 0, changes: [] };
        },
        5,
        { info: () => {}, error: (...args) => errors.push(args) },
    );

    await new Promise((resolve) => setTimeout(resolve, 25));
    workerProcess.stop();

    assert.ok(calls >= 2);
    assert.match(String(errors[0]?.[0]), /retrying in 5ms/);
    assert.equal(errors[0].length, 1);
    assert.ok(!JSON.stringify(errors).includes('Temporary database failure'));
});

test('logs aggregate counts without appointment identifiers or clinical reasons', async () => {
    const messages = [];
    const process = worker.startAppointmentExpiryWorker(
        async () => ({
            pendingCancelled: 1,
            confirmedCancelled: 0,
            totalCancelled: 1,
            changes: [
                {
                    appointmentId: 1,
                    referenceCode: 'PRIVATE-REF',
                    appointmentDate: '2026-01-01',
                    previousStatus: 'pending',
                    cancelReason: 'PRIVATE-REASON',
                },
            ],
        }),
        60000,
        { info: (message) => messages.push(message), error: () => {} },
    );
    await Promise.resolve();
    process.stop();
    assert.equal(messages.length, 1);
    assert.match(messages[0], /1 pending and 0 confirmed/);
    assert.ok(!messages[0].includes('PRIVATE'));
});

test('reports each changed appointment without patient information', async () => {
    const result = await worker.expireDueAppointments({
        execute: async () => ({
            rows: [
                {
                    appointmentId: 41,
                    referenceCode: 'APPT000041',
                    appointmentDate: '2026-09-28',
                    previousStatus: 'pending',
                    cancelReason: 'Not confirm by Facility',
                },
                {
                    appointmentId: 42,
                    referenceCode: null,
                    appointmentDate: '2026-09-27',
                    previousStatus: 'confirmed',
                    cancelReason: 'No show',
                },
            ],
        }),
    });

    assert.deepEqual(result, {
        pendingCancelled: 1,
        confirmedCancelled: 1,
        totalCancelled: 2,
        changes: [
            {
                appointmentId: 41,
                referenceCode: 'APPT000041',
                appointmentDate: '2026-09-28',
                previousStatus: 'pending',
                cancelReason: 'Not confirm by Facility',
            },
            {
                appointmentId: 42,
                referenceCode: null,
                appointmentDate: '2026-09-27',
                previousStatus: 'confirmed',
                cancelReason: 'No show',
            },
        ],
    });
});

test('expires pending and confirmed appointments scheduled before today in Asia/Manila', async () => {
    let executedSql = '';
    let queryParameters = [];

    await worker.expireDueAppointments({
        execute: async (query) => {
            const renderedQuery = new PgDialect().sqlToQuery(query);
            executedSql = renderedQuery.sql;
            queryParameters = renderedQuery.params;
            return { rows: [] };
        },
    });

    assert.match(executedSql, /appointment_date < \(now\(\) at time zone \$1\)::date/);
    assert.deepEqual(queryParameters, [
        'Asia/Manila',
        'test-encrypted:Not confirm by Facility',
        'test-encrypted:Arrived but not seen',
        'test-encrypted:No show',
    ]);
    assert.ok(!/appointment_date =/.test(executedSql));
});

test('ignores the TIMEZONE env var and always selects the Asia/Manila calendar day (DB-10)', async () => {
    const originalTimeZone = process.env.TIMEZONE;
    let queryParameters = [];
    process.env.TIMEZONE = 'America/New_York';

    try {
        await worker.expireDueAppointments({
            execute: async (query) => {
                queryParameters = new PgDialect().sqlToQuery(query).params;
                return { rows: [] };
            },
        });
    } finally {
        if (originalTimeZone === undefined) delete process.env.TIMEZONE;
        else process.env.TIMEZONE = originalTimeZone;
    }

    assert.equal(queryParameters[0], 'Asia/Manila');
});

test('labels an arrived-but-unseen confirmed visit "Arrived but not seen", not "No show" (BE-05)', async () => {
    let executedSql = '';
    await worker.expireDueAppointments({
        execute: async (query) => {
            executedSql = new PgDialect().sqlToQuery(query).sql;
            return { rows: [] };
        },
    });
    assert.match(executedSql, /when eligible\.arrived_at is not null then \$3/);
    assert.match(executedSql, /else \$4/);
});

/** Records every executed statement and answers the expiry, referral and doctor lookups. */
function expiryFixture({ referrals = [] } = {}) {
    const statements = [];
    const executor = {
        execute: async (query) => {
            const rendered = new PgDialect().sqlToQuery(query);
            statements.push(rendered);
            if (/with eligible as/.test(rendered.sql))
                return {
                    rows: [
                        {
                            appointmentId: 7,
                            referenceCode: 'APPT000007',
                            appointmentDate: '2026-12-04',
                            previousStatus: 'confirmed',
                            cancelReason: 'Arrived but not seen',
                            facilityId: 3,
                            patientUserId: 11,
                            arrived: true,
                        },
                    ],
                };
            if (/update care_referrals/.test(rendered.sql)) return { rows: referrals };
            if (/from doctors/.test(rendered.sql)) return { rows: [{ userId: 21 }] };
            return { rows: [] };
        },
    };
    return { statements, executor };
}

test('runs the whole expiry inside one transaction when the database supports it (BE-05)', async () => {
    const { executor } = expiryFixture();
    let transactions = 0;
    await worker.expireDueAppointments({
        execute: async () => {
            throw new Error('must not run outside the transaction');
        },
        transaction: async (callback) => {
            transactions += 1;
            return callback(executor);
        },
    });
    assert.equal(transactions, 1);
});

test('closes pending referrals and relocations, writes a source-cancelled event and notifies (BE-05)', async () => {
    vi.mocked(createNotification).mockClear();
    vi.mocked(recordRealtimeEvent).mockClear();
    const { statements, executor } = expiryFixture({
        referrals: [{ id: 'ref-1', receiver_doctor_id: 5, destination_facility_id: 4 }],
    });

    const result = await worker.expireDueAppointments(executor);

    assert.equal(result.confirmedCancelled, 1);
    const sqlText = statements.map((statement) => statement.sql).join(' ');
    assert.match(sqlText, /update care_referrals set status='cancelled' where appointment_id=\$1 and status='pending'/);
    assert.match(
        sqlText,
        /insert into care_referral_events\(referral_id,actor_user_id,action\) values\(\$1,null,'source-cancelled'\)/,
    );
    assert.match(
        sqlText,
        /update appointment_relocations set status='cancelled'.* where appointment_id=\$1 and status='pending'/,
    );

    const notices = vi.mocked(createNotification).mock.calls.map((call) => call[0]);
    assert.deepEqual(
        notices.map((notice) => [notice.recipientUserId, notice.type]),
        [
            [21, 'referral.updated'],
            [11, 'appointment.cancelled'],
        ],
    );
    for (const notice of notices) {
        assert.ok(!JSON.stringify(notice).includes('APPT000007'));
        assert.ok(!/Arrived but not seen/.test(JSON.stringify(notice)));
    }
    assert.equal(vi.mocked(recordRealtimeEvent).mock.calls.length, 1);
    assert.equal(vi.mocked(recordRealtimeEvent).mock.calls[0][1].facilityId, 3);
});

test('a failed notification write rejects so the expiry transaction rolls back (BE-05)', async () => {
    const { executor } = expiryFixture();
    vi.mocked(createNotification).mockRejectedValueOnce(new Error('Synthetic notification failure'));
    await expect(
        worker.expireDueAppointments({ ...executor, transaction: async (callback) => callback(executor) }),
    ).rejects.toThrow('Synthetic notification failure');
});

test('notifications, live events and referral writes use the same transaction executor (DB-10, BE-L06)', async () => {
    vi.mocked(createNotification).mockClear();
    vi.mocked(recordRealtimeEvent).mockClear();
    const { statements, executor } = expiryFixture({
        referrals: [{ id: 'ref-1', receiver_doctor_id: 5, destination_facility_id: 4 }],
    });
    const outer = {
        execute: async () => {
            throw new Error('must not run outside the transaction');
        },
        transaction: async (callback) => callback(executor),
    };

    await worker.expireDueAppointments(outer);

    assert.ok(statements.length > 0);
    for (const call of vi.mocked(createNotification).mock.calls) assert.strictEqual(call[1], executor);
    for (const call of vi.mocked(recordRealtimeEvent).mock.calls) assert.strictEqual(call[0], executor);
    assert.ok(vi.mocked(createNotification).mock.calls.length >= 2);
});
