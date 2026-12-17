ALTER TABLE appointment_patient_vitals
    ALTER COLUMN temperature TYPE double precision USING temperature::double precision;
