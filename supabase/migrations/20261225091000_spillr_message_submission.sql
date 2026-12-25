
-- SPILLR: MESSAGE SUBMISSION RATE LIMITING

CREATE TABLE IF NOT EXISTS public.spillr_message_rate_limits (
    ip_hash text PRIMARY KEY,
    window_started_at timestamptz NOT NULL DEFAULT now(),
    attempts integer NOT NULL DEFAULT 0,
    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT spillr_message_rate_limit_hash_format
        CHECK (ip_hash ~ '^[a-f0-9]{64}$'),

    CONSTRAINT spillr_message_attempts_nonnegative
        CHECK (attempts >= 0)
);

ALTER TABLE public.spillr_message_rate_limits
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.spillr_message_rate_limits
FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.spillr_message_rate_limits
TO service_role;


-- Atomically limit anonymous message submissions.
-- Maximum: 20 messages per IP per hour.

CREATE OR REPLACE FUNCTION public.consume_spillr_message_rate_limit(
    p_ip_hash text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_attempts integer;
BEGIN
    IF p_ip_hash IS NULL
       OR p_ip_hash !~ '^[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'Invalid message rate-limit identifier';
    END IF;

    INSERT INTO public.spillr_message_rate_limits AS current_limit (
        ip_hash,
        window_started_at,
        attempts,
        updated_at
    )
    VALUES (
        p_ip_hash,
        now(),
        1,
        now()
    )
    ON CONFLICT (ip_hash)
    DO UPDATE SET
        attempts = CASE
            WHEN current_limit.window_started_at
                 <= now() - interval '1 hour'
            THEN 1
            ELSE current_limit.attempts + 1
        END,

        window_started_at = CASE
            WHEN current_limit.window_started_at
                 <= now() - interval '1 hour'
            THEN now()
            ELSE current_limit.window_started_at
        END,

        updated_at = now()

    RETURNING attempts INTO v_attempts;

    DELETE FROM public.spillr_message_rate_limits
    WHERE updated_at < now() - interval '24 hours';

    RETURN v_attempts <= 20;
END;
$$;

REVOKE ALL ON FUNCTION
public.consume_spillr_message_rate_limit(text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.consume_spillr_message_rate_limit(text)
TO service_role;
