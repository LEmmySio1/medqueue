import { customType } from 'drizzle-orm/pg-core';
import { clinicalCipher } from '../app/services/ClinicalEncryption.ts';

/** Keep text storage and existing model types while encrypting every ORM write. */
export function clinicalText(name: string, context: string) {
    return customType<{ data: string; driverData: string }>({
        dataType: () => 'text',
        toDriver: (value) => clinicalCipher().encrypt(value, context),
        fromDriver: (value) => clinicalCipher().decrypt(value, context),
    })(name);
}
