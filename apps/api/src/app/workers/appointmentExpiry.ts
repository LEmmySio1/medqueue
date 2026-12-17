import 'dotenv/config';
import { clinicalCipher } from '../services/ClinicalEncryption.ts';
import { dbConnection } from '../../database/database.ts';
import {
    appointmentExpiryIntervalMs,
    colorizeAppointmentExpiryLog,
    expireDueAppointments,
    startAppointmentExpiryWorker,
} from '../services/AppointmentExpiryWorker.ts';

clinicalCipher();
const intervalMs = appointmentExpiryIntervalMs();
const worker = startAppointmentExpiryWorker(() => expireDueAppointments(dbConnection), intervalMs);

console.info(
    colorizeAppointmentExpiryLog(`Appointment expiry worker started with a ${intervalMs}ms interval.`, 'cyan'),
);

const stop = (signal: string): void => {
    console.info(colorizeAppointmentExpiryLog(`Received ${signal}; stopping appointment expiry worker.`, 'yellow'));
    worker.stop();
    process.exit(0);
};

process.once('SIGINT', () => stop('SIGINT'));
process.once('SIGTERM', () => stop('SIGTERM'));
