CREATE TABLE IF NOT EXISTS facility_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id integer NOT NULL REFERENCES facilities(id),
    requester_user_id bigint NOT NULL REFERENCES users(id),
    category varchar(24) NOT NULL CHECK (category IN ('leave','off_day','schedule_conflict','update','other')),
    subject varchar(120) NOT NULL CHECK (length(trim(subject)) > 0),
    message text NOT NULL CHECK (length(trim(message)) BETWEEN 1 AND 2000),
    starts_on date,
    ends_on date,
    status varchar(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_review','resolved','declined')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((starts_on IS NULL AND ends_on IS NULL) OR (starts_on IS NOT NULL AND ends_on IS NOT NULL AND ends_on >= starts_on))
);
CREATE INDEX IF NOT EXISTS facility_requests_facility_created_idx ON facility_requests(facility_id, created_at DESC);
CREATE INDEX IF NOT EXISTS facility_requests_sender_created_idx ON facility_requests(requester_user_id, facility_id, created_at DESC);
CREATE TABLE IF NOT EXISTS facility_request_replies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id uuid NOT NULL REFERENCES facility_requests(id) ON DELETE CASCADE,
    author_user_id bigint NOT NULL REFERENCES users(id),
    author_role varchar(16) NOT NULL CHECK (author_role IN ('admin','doctor','nurse','staff')),
    message text NOT NULL CHECK (length(trim(message)) BETWEEN 1 AND 2000),
    status varchar(16) NOT NULL CHECK (status IN ('open','in_review','resolved','declined')),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS facility_request_replies_thread_idx ON facility_request_replies(request_id, created_at);
