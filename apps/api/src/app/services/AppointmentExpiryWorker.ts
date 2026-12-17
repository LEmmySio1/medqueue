import { sql, type SQL } from 'drizzle-orm';
import { encryptClinical, decryptClinicalResult } from './ClinicalEncryption.ts';
import { createNotification } from './NotificationService.ts';
import { recordRealtimeEvent } from './RealtimeEventService.ts';

export const DEFAULT_APPOINTMENT_EXPIRY_INTERVAL_MS = 5 * 60 * 1000;
export const DEFAULT_APPOINTMENT_TIME_ZONE = 'Asia/Manila';
const MINIMUM_APPOINTMENT_EXPIRY_INTERVAL_MS = 1000;
const terminalColors = {
    cyan: '\u001B[36m',
    green: '\u001B[32m',
    red: '\u001B[31m',
    yellow: '\u001B[33m',
    reset: '\u001B[0m',
} as const;

type TerminalColor = Exclude<keyof typeof terminalColors, 'reset'>;

/** Adds ANSI terminal color unless the standard NO_COLOR setting is enabled. */
export function colorizeAppointmentExpiryLog(message: string, color: TerminalColor): string {
    if (process.env.NO_COLOR !== undefined) return message;
    return `${terminalColors[color]}${message}${terminalColors.reset}`;
}

type ExpiryRow = {
    appointmentId: number | string;
    referenceCode: string | null;
    appointmentDate: string;
    previousStatus: 'pending' | 'confirmed';
    cancelReason: string;
    facilityId?: number | string | null;
    patientUserId?: number | string | null;
    arrived?: boolean;
};

type ExpiryExecutor = { execute(query: SQL): Promise<{ rows: ExpiryRow[] }> };

/** A database that can run the whole expiry in one transaction; a plain executor runs unscoped (tests only). */
export type AppointmentExpiryDatabase = ExpiryExecutor & {
    transaction?<T>(callback: (tx: ExpiryExecutor) => Promise<T>): Promise<T>;
};

export type AppointmentExpiryResult = {
    pendingCancelled: number;
    confirmedCancelled: number;
    totalCancelled: number;
    changes: Array<{
        appointmentId: number;
        referenceCode: string | null;
        appointmentDate: string;
        previousStatus: 'pending' | 'confirmed';
        cancelReason: string;
    }>;
};

const ARRIVED_UNSEEN_REASON = 'Arrived but not seen';

/** Returns the configured recurring-worker interval, defaulting to five minutes. */
export function appointmentExpiryIntervalMs(value = process.env.APPOINTMENT_EXPIRY_INTERVAL_MS): number {
    if (value === undefined || value.trim() === '') return DEFAULT_APPOINTMENT_EXPIRY_INTERVAL_MS;

    const intervalMs = Number(value);
    if (!Number.isSafeInteger(intervalMs) || intervalMs < MINIMUM_APPOINTMENT_EXPIRY_INTERVAL_MS) {
        throw new Error(
            `APPOINTMENT_EXPIRY_INTERVAL_MS must be a whole number of at least ${MINIMUM_APPOINTMENT_EXPIRY_INTERVAL_MS} milliseconds.`,
        );
    }

    return intervalMs;
}

/** Returns the IANA timezone selecting the operational calendar day: Asia/Manila unless a caller passes an explicit zone (tests). The TIMEZONE env var is deliberately ignored. */
export function appointmentExpiryTimeZone(value?: string): string {
    const timeZone = value?.trim() || DEFAULT_APPOINTMENT_TIME_ZONE;

    try {
        new Intl.DateTimeFormat('en-US', { timeZone });
        return timeZone;
    } catch {
        throw new Error('TIMEZONE must be a valid IANA timezone, such as Asia/Manila.');
    }
}

/** Cancels pending and confirmed appointments scheduled before today in one transaction, closing linked handoffs and notifying the patient. */
export async function expireDueAppointments(database: AppointmentExpiryDatabase): Promise<AppointmentExpiryResult> {
    if (database.transaction) return database.transaction((tx) => expireWithin(tx));
    return expireWithin(database);
}

async function expireWithin(database: ExpiryExecutor): Promise<AppointmentExpiryResult> {
    const timeZone = appointmentExpiryTimeZone();
    const result = await database.execute(sql`
        with eligible as (
            select id, status, arrived_at
            from appointments
            where deleted_at is null
              and appointment_date < (now() at time zone ${timeZone})::date
              and status in ('pending', 'confirmed')
            for update skip locked
        ), cancelled as (
            update appointments as appointment
            set status = 'cancelled'::appointment_status,
                cancel_reason = case
                    when eligible.status = 'pending' then ${encryptClinical('Not confirm by Facility', 'appointments.cancel_reason')}
                    when eligible.arrived_at is not null then ${encryptClinical(ARRIVED_UNSEEN_REASON, 'appointments.cancel_reason')}
                    else ${encryptClinical('No show', 'appointments.cancel_reason')}
                end,
                cancelled_at = now(),
                updated_at = now()
            from eligible
            where appointment.id = eligible.id
            returning appointment.id, eligible.status as previous_status, eligible.arrived_at is not null as arrived
        )
        select
            appointment.id as "appointmentId",
            appointment.reference_code as "referenceCode",
            appointment.appointment_date::text as "appointmentDate",
            cancelled.previous_status as "previousStatus",
            appointment.cancel_reason as "cancelReason",
            appointment.facility_id as "facilityId",
            appointment.patient_user_id as "patientUserId",
            cancelled.arrived as "arrived"
        from cancelled
        join appointments as appointment on appointment.id = cancelled.id
        order by appointment.id
    `);
    const rows = decryptClinicalResult(result).rows;
    for (const row of rows) await closeLinkedWork(database, row);
    const changes = rows.map((row) => ({
        appointmentId: Number(row.appointmentId),
        referenceCode: row.referenceCode,
        appointmentDate: row.appointmentDate,
        previousStatus: row.previousStatus,
        cancelReason: row.cancelReason,
    }));
    const pendingCancelled = changes.filter((change) => change.previousStatus === 'pending').length;
    const confirmedCancelled = changes.filter((change) => change.previousStatus === 'confirmed').length;

    return {
        pendingCancelled,
        confirmedCancelled,
        totalCancelled: pendingCancelled + confirmedCancelled,
        changes,
    };
}

const validId = (value: unknown): value is number | string => {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0;
};

/** Closes pending referrals and relocations tied to an expired visit and writes the patient notice and live update. */
async function closeLinkedWork(database: ExpiryExecutor, row: ExpiryRow): Promise<void> {
    if (!validId(row.facilityId) || !validId(row.patientUserId)) return;
    const appointmentId = Number(row.appointmentId);
    const facilityId = Number(row.facilityId);
    const referrals = await database.execute(
        sql`update care_referrals set status='cancelled' where appointment_id=${appointmentId} and status='pending' returning id,receiver_doctor_id,destination_facility_id` as SQL,
    );
    for (const referral of referrals.rows as unknown as Record<string, unknown>[]) {
        await database.execute(
            sql`insert into care_referral_events(referral_id,actor_user_id,action) values(${referral.id},null,'source-cancelled')`,
        );
        const doctor = await database.execute(
            sql`select user_id as "userId" from doctors where id=${referral.receiver_doctor_id}`,
        );
        const receiverUserId = (doctor.rows[0] as unknown as { userId?: number } | undefined)?.userId;
        if (validId(receiverUserId))
            await createNotification(
                {
                    scope: 'user',
                    recipientUserId: Number(receiverUserId),
                    facilityId: Number(referral.destination_facility_id),
                    type: 'referral.updated',
                    title: 'Referral cancelled',
                    body: 'The source appointment expired. Review referral history.',
                    resourceType: 'referral',
                    resourceId: String(referral.id),
                    invalidates: ['admin.appointments', 'patient.appointments'],
                },
                database as never,
            );
    }
    await database.execute(
        sql`update appointment_relocations set status='cancelled',decided_at=now() where appointment_id=${appointmentId} and status='pending'`,
    );
    await createNotification(
        {
            scope: 'user',
            recipientUserId: Number(row.patientUserId),
            facilityId,
            type: 'appointment.cancelled',
            title: 'Your appointment expired',
            body: 'The scheduled day passed without a completed visit. Open Appointments to book another time.',
            resourceType: 'appointment',
            resourceId: String(appointmentId),
            invalidates: ['patient.appointments', 'patient.availability'],
        },
        database as never,
    );
    await recordRealtimeEvent(database, {
        type: 'appointment.cancelled',
        action: 'state-changed',
        scope: 'facility',
        facilityId,
        resource: { type: 'appointment', id: String(appointmentId) },
        invalidates: ['admin.appointments', 'admin.today-appointments', 'root.appointments', 'root.overview'],
    });
}

export type AppointmentExpiryWorker = {
    stop(): void;
};

/** Starts a non-overlapping recurring expiry check and immediately performs its first check. */
export function startAppointmentExpiryWorker(
    run: () => Promise<AppointmentExpiryResult>,
    intervalMs: number,
    log: Pick<Console, 'error' | 'info'> = console,
): AppointmentExpiryWorker {
    let running = false;
    let stopped = false;
    let timer: NodeJS.Timeout | undefined;

    const scheduleNextCheck = (): void => {
        if (stopped) return;
        timer = setTimeout(() => void check(), intervalMs);
    };

    const check = async (): Promise<void> => {
        if (stopped) return;
        if (running) {
            log.info(
                colorizeAppointmentExpiryLog(
                    'Appointment expiry check skipped because the previous check is still running.',
                    'yellow',
                ),
            );
            scheduleNextCheck();
            return;
        }

        running = true;
        try {
            const result = await run();
            log.info(
                colorizeAppointmentExpiryLog(
                    `Appointment expiry check completed: ${result.pendingCancelled} pending and ${result.confirmedCancelled} confirmed appointments cancelled.`,
                    'cyan',
                ),
            );
        } catch {
            log.error(
                colorizeAppointmentExpiryLog(`Appointment expiry check failed; retrying in ${intervalMs}ms.`, 'red'),
            );
        } finally {
            running = false;
            scheduleNextCheck();
        }
    };

    void check();

    return {
        stop: () => {
            stopped = true;
            if (timer) clearTimeout(timer);
        },
    };
}
