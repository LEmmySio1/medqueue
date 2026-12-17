-- Keep inserts out while inspecting and advancing the identity sequence.
LOCK TABLE appointments IN ACCESS EXCLUSIVE MODE;
--> statement-breakpoint
DO $$
DECLARE
    identity_sequence regclass := pg_get_serial_sequence('appointments', 'id')::regclass;
    next_id bigint;
    highest_id bigint;
BEGIN
    EXECUTE format('SELECT last_value + is_called::integer FROM %s', identity_sequence) INTO next_id;
    SELECT max(id) INTO highest_id FROM appointments;

    IF next_id <= highest_id THEN
        EXECUTE format('ALTER TABLE appointments ALTER COLUMN id RESTART WITH %s', highest_id + 1);
    END IF;
END $$;
