CREATE OR REPLACE FUNCTION public.recover_spillr_inbox(
    p_inbox_id uuid,
    p_expected_pin_hash text,
    p_pin_valid boolean,
    p_new_pin_hash text,
    p_new_owner_token_hash text
)
RETURNS TABLE (
    outcome text,
    owner_token_version integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_current_pin_hash text;
    v_current_version integer;
    v_attempts integer;
    v_window_started_at timestamptz;
    v_locked_until timestamptz;
BEGIN
    -- Validate supplied credential hashes.
    IF p_inbox_id IS NULL
       OR p_expected_pin_hash IS NULL
       OR p_expected_pin_hash !~
          '^pbkdf2-hmac-sha256\$310000\$[A-Za-z0-9_-]{22}\$[a-f0-9]{64}$'
       OR p_pin_valid IS NULL
       OR p_new_pin_hash IS NULL
       OR p_new_pin_hash !~
          '^pbkdf2-hmac-sha256\$310000\$[A-Za-z0-9_-]{22}\$[a-f0-9]{64}$'
       OR p_new_pin_hash = p_expected_pin_hash
       OR p_new_owner_token_hash IS NULL
       OR p_new_owner_token_hash !~ '^[a-f0-9]{64}$'
    THEN
        RAISE EXCEPTION 'Invalid recovery parameters';
    END IF;

    -- Lock the inbox to prevent concurrent credential rotations.
    SELECT
        i.recovery_pin_hash,
        i.owner_token_version
    INTO
        v_current_pin_hash,
        v_current_version
    FROM public.inboxes AS i
    WHERE i.id = p_inbox_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN QUERY SELECT 'invalid'::text, 0;
        RETURN;
    END IF;

    -- Ensure the rate-limit record exists.
    INSERT INTO public.spillr_recovery_rate_limits (
        inbox_id,
        attempts,
        window_started_at,
        updated_at
    )
    VALUES (
        p_inbox_id,
        0,
        now(),
        now()
    )
    ON CONFLICT (inbox_id) DO NOTHING;

    -- Lock the rate-limit record too.
    SELECT
        r.attempts,
        r.window_started_at,
        r.locked_until
    INTO
        v_attempts,
        v_window_started_at,
        v_locked_until
    FROM public.spillr_recovery_rate_limits AS r
    WHERE r.inbox_id = p_inbox_id
    FOR UPDATE;

    -- Active lock.
    IF v_locked_until IS NOT NULL
       AND v_locked_until > now()
    THEN
        RETURN QUERY SELECT 'locked'::text, v_current_version;
        RETURN;
    END IF;

    -- Start a fresh 15-minute window when necessary.
    IF v_window_started_at <= now() - interval '15 minutes' THEN
        UPDATE public.spillr_recovery_rate_limits
        SET
            attempts = 0,
            window_started_at = now(),
            locked_until = NULL,
            updated_at = now()
        WHERE inbox_id = p_inbox_id;

        v_attempts := 0;
    END IF;

    -- Reject invalid PINs and stale verification results.
    IF NOT p_pin_valid
       OR v_current_pin_hash IS DISTINCT FROM p_expected_pin_hash
    THEN
        v_attempts := v_attempts + 1;

        UPDATE public.spillr_recovery_rate_limits
        SET
            attempts = v_attempts,
            locked_until = CASE
                WHEN v_attempts >= 5
                THEN now() + interval '15 minutes'
                ELSE NULL
            END,
            updated_at = now()
        WHERE inbox_id = p_inbox_id;

        IF v_attempts >= 5 THEN
            RETURN QUERY SELECT 'locked'::text, v_current_version;
        ELSE
            RETURN QUERY SELECT 'invalid'::text, v_current_version;
        END IF;

        RETURN;
    END IF;

    -- Successful recovery: rotate both credentials.
    UPDATE public.inboxes AS i
    SET
        recovery_pin_hash = p_new_pin_hash,
        owner_token_hash = p_new_owner_token_hash,
        owner_token_expires_at = now() + interval '30 days',
        owner_token_version = i.owner_token_version + 1
    WHERE i.id = p_inbox_id
    RETURNING i.owner_token_version INTO v_current_version;

    -- Reset the rate limit after successful recovery.
    UPDATE public.spillr_recovery_rate_limits
    SET
        attempts = 0,
        window_started_at = now(),
        locked_until = NULL,
        updated_at = now()
    WHERE inbox_id = p_inbox_id;

    RETURN QUERY SELECT 'recovered'::text, v_current_version;
END;
$$;

-- Only the trusted server-side service role may execute this function.
REVOKE ALL ON FUNCTION public.recover_spillr_inbox(
    uuid, text, boolean, text, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.recover_spillr_inbox(
    uuid, text, boolean, text, text
) TO service_role;