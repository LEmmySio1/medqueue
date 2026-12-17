-- Keep audit timestamps authoritative even when a write does not flow through
-- an application controller or ORM model.
CREATE OR REPLACE FUNCTION public.set_row_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;--> statement-breakpoint

-- Install the common trigger on every current application table that exposes
-- an updated_at column. Future schema migrations that add that column must
-- install the same trigger as part of the migration.
DO $$
DECLARE
    target record;
BEGIN
    FOR target IN
        SELECT columns.table_schema, columns.table_name
        FROM information_schema.columns
        JOIN information_schema.tables
          ON tables.table_schema = columns.table_schema
         AND tables.table_name = columns.table_name
        WHERE columns.table_schema = 'public'
          AND columns.column_name = 'updated_at'
          AND tables.table_type = 'BASE TABLE'
    LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS set_row_updated_at_before_write ON %I.%I',
            target.table_schema,
            target.table_name
        );
        EXECUTE format(
            'CREATE TRIGGER set_row_updated_at_before_write BEFORE INSERT OR UPDATE ON %I.%I FOR EACH ROW EXECUTE FUNCTION public.set_row_updated_at()',
            target.table_schema,
            target.table_name
        );
    END LOOP;
END;
$$;
