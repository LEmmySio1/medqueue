-- Unique appointment reference codes. Created only when no duplicates exist, so replay and legacy data never fail.
-- If duplicates exist the index is skipped with a NOTICE; list them with the query in the ADR before retrying.
-- New appointments retry with a fresh code when this index rejects one (insertWithReferenceCode).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = current_schema() AND indexname = 'appointments_reference_code_unique') THEN
        RETURN;
    END IF;
    IF EXISTS (SELECT 1 FROM appointments WHERE reference_code IS NOT NULL GROUP BY reference_code HAVING count(*) > 1) THEN
        RAISE NOTICE 'appointments_reference_code_unique skipped: duplicate reference codes exist';
    ELSE
        CREATE UNIQUE INDEX appointments_reference_code_unique ON appointments (reference_code);
    END IF;
END $$;
