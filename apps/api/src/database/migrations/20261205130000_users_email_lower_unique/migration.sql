-- Case-insensitive email uniqueness. Created only when no lower(email_address) collisions exist, so replay and legacy
-- data never fail. If collisions exist the index is skipped (which account wins is a product decision).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'users_email_lower_unique') THEN
        RETURN;
    END IF;
    IF EXISTS (SELECT 1 FROM users GROUP BY lower(email_address) HAVING count(*) > 1) THEN
        RAISE NOTICE 'users_email_lower_unique skipped: case-variant duplicate emails exist';
    ELSE
        CREATE UNIQUE INDEX users_email_lower_unique ON users (lower(email_address));
    END IF;
END $$;
