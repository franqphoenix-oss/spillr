
-- SPILLR CHECKPOINT 1B
-- Atomic idempotent creation, session expiry and recovery protection.

-- =========================================================
-- 1. AUTOMATIC OWNER SESSION EXPIRY
-- =========================================================

CREATE OR REPLACE FUNCTION public.set_spillr_owner_session_expiry()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.owner_token_hash IS NULL THEN
        NEW.owner_token_expires_at := NULL;

    ELSIF TG_OP = 'INSERT' THEN
        IF NEW.owner_token_expires_at IS NULL THEN
            NEW.owner_token_expires_at :=
                now() + interval '30 days';
        END IF;

    ELSIF NEW.owner_token_hash IS DISTINCT FROM OLD.owner_token_hash THEN
        NEW.owner_token_expires_at :=
            now() + interval '30 days';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_spillr_owner_session_expiry
ON public.inboxes;

CREATE TRIGGER trg_spillr_owner_session_expiry
BEFORE INSERT OR UPDATE OF owner_token_hash
ON public.inboxes
FOR EACH ROW
EXECUTE FUNCTION public.set_spillr_owner_session_expiry();


-- =========================================================
-- 2. ATOMIC IDEMPOTENT INBOX CREATION
-- =========================================================

CREATE OR REPLACE FUNCTION public.create_spillr_inbox_idempotent(
    p_idempotency_key_hash text,
    p_request_hash text,
    p_slug text,
    p_nickname text,
    p_theme text,
    p_custom_prompt text,
    p_recovery_pin_hash text,
    p_owner_token_hash text,
    p_response_ciphertext text
)
RETURNS TABLE (
    outcome text,
    created_inbox_id uuid,
    created_slug text,
    stored_response_ciphertext text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_idempotency_id uuid;
    v_existing public.spillr_creation_idempotency%ROWTYPE;
    v_inbox_id uuid;
    v_created_slug text;
    v_claimed boolean := false;
BEGIN
    IF p_idempotency_key_hash IS NULL
       OR p_idempotency_key_hash !~ '^[a-f0-9]{64}$'
       OR p_request_hash IS NULL
       OR p_request_hash !~ '^[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'Invalid idempotency parameters';
    END IF;

    IF p_response_ciphertext IS NULL
       OR char_length(p_response_ciphertext) > 12000 THEN
        RAISE EXCEPTION 'Invalid encrypted response';
    END IF;

    INSERT INTO public.spillr_creation_idempotency (
        idempotency_key_hash,
        request_hash,
        status,
        expires_at
    )
    VALUES (
        p_idempotency_key_hash,
        p_request_hash,
        'processing',
        now() + interval '24 hours'
    )
    ON CONFLICT (idempotency_key_hash) DO NOTHING
    RETURNING id INTO v_idempotency_id;

    IF v_idempotency_id IS NOT NULL THEN
        v_claimed := true;
    ELSE
        SELECT *
        INTO v_existing
        FROM public.spillr_creation_idempotency
        WHERE idempotency_key_hash = p_idempotency_key_hash
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Unable to resolve idempotency record';
        END IF;

        IF v_existing.expires_at <= now()
           OR v_existing.status = 'failed' THEN

            UPDATE public.spillr_creation_idempotency
            SET
                request_hash = p_request_hash,
                response_ciphertext = NULL,
                inbox_id = NULL,
                status = 'processing',
                created_at = now(),
                expires_at = now() + interval '24 hours'
            WHERE id = v_existing.id;

            v_idempotency_id := v_existing.id;
            v_claimed := true;

        ELSIF v_existing.request_hash <> p_request_hash THEN
            RETURN QUERY
            SELECT
                'conflict'::text,
                NULL::uuid,
                NULL::text,
                NULL::text;
            RETURN;

        ELSIF v_existing.status = 'completed'
              AND v_existing.response_ciphertext IS NOT NULL THEN
            RETURN QUERY
            SELECT
                'replayed'::text,
                v_existing.inbox_id,
                NULL::text,
                v_existing.response_ciphertext;
            RETURN;

        ELSE
            RETURN QUERY
            SELECT
                'processing'::text,
                NULL::uuid,
                NULL::text,
                NULL::text;
            RETURN;
        END IF;
    END IF;

    IF NOT v_claimed THEN
        RAISE EXCEPTION 'Unable to claim idempotency record';
    END IF;

    -- Existing creation RPC inserts the inbox and trial.
    -- This entire operation remains in the same transaction.
    SELECT c.created_inbox_id, c.created_slug
    INTO v_inbox_id, v_created_slug
    FROM public.create_spillr_inbox(
        p_slug,
        p_nickname,
        p_theme,
        p_custom_prompt,
        p_recovery_pin_hash,
        p_owner_token_hash
    ) AS c;

    UPDATE public.spillr_creation_idempotency
    SET
        inbox_id = v_inbox_id,
        response_ciphertext = p_response_ciphertext,
        status = 'completed'
    WHERE id = v_idempotency_id;

    RETURN QUERY
    SELECT
        'created'::text,
        v_inbox_id,
        v_created_slug,
        p_response_ciphertext;
END;
$$;


-- =========================================================
-- 3. RECOVERY ATTEMPT RATE LIMITING
-- Five attempts per inbox per 15-minute window.
-- The fifth attempt is allowed; subsequent attempts are blocked.
-- =========================================================

CREATE OR REPLACE FUNCTION public.consume_spillr_recovery_rate_limit(
    p_inbox_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_attempts integer;
    v_window_started_at timestamptz;
    v_locked_until timestamptz;
BEGIN
    IF p_inbox_id IS NULL THEN
        RAISE EXCEPTION 'Invalid recovery identifier';
    END IF;

    INSERT INTO public.spillr_recovery_rate_limits (inbox_id)
    VALUES (p_inbox_id)
    ON CONFLICT (inbox_id) DO NOTHING;

    SELECT
        attempts,
        window_started_at,
        locked_until
    INTO
        v_attempts,
        v_window_started_at,
        v_locked_until
    FROM public.spillr_recovery_rate_limits
    WHERE inbox_id = p_inbox_id
    FOR UPDATE;

    IF v_locked_until IS NOT NULL
       AND v_locked_until > now() THEN
        RETURN false;
    END IF;

    IF v_window_started_at <= now() - interval '15 minutes' THEN
        v_attempts := 0;
        v_window_started_at := now();
    END IF;

    v_attempts := v_attempts + 1;

    IF v_attempts >= 5 THEN
        v_locked_until := now() + interval '15 minutes';
    ELSE
        v_locked_until := NULL;
    END IF;

    UPDATE public.spillr_recovery_rate_limits
    SET
        attempts = v_attempts,
        window_started_at = v_window_started_at,
        locked_until = v_locked_until,
        updated_at = now()
    WHERE inbox_id = p_inbox_id;

    RETURN true;
END;
$$;


-- =========================================================
-- 4. OWNER SESSION ROTATION
-- Recovery verification happens server-side before this RPC.
-- Expected version prevents concurrent rotations overwriting
-- one another.
-- =========================================================

CREATE OR REPLACE FUNCTION public.rotate_spillr_owner_session(
    p_inbox_id uuid,
    p_expected_version integer,
    p_new_owner_token_hash text
)
RETURNS TABLE (
    rotated boolean,
    new_version integer,
    new_expiry timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF p_inbox_id IS NULL
       OR p_expected_version IS NULL
       OR p_expected_version < 1
       OR p_new_owner_token_hash IS NULL
       OR p_new_owner_token_hash !~ '^[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'Invalid session rotation parameters';
    END IF;

    RETURN QUERY
    UPDATE public.inboxes AS i
    SET
        owner_token_hash = p_new_owner_token_hash,
        owner_token_expires_at = now() + interval '30 days',
        owner_token_version = i.owner_token_version + 1
    WHERE i.id = p_inbox_id
      AND i.owner_token_version = p_expected_version
    RETURNING
        true,
        i.owner_token_version,
        i.owner_token_expires_at;

    IF NOT FOUND THEN
        RETURN QUERY
        SELECT false, NULL::integer, NULL::timestamptz;
    END IF;
END;
$$;


-- =========================================================
-- 5. EXPIRED SECURITY RECORD CLEANUP
-- Callable by the trusted server when needed.
-- =========================================================

CREATE OR REPLACE FUNCTION public.cleanup_spillr_security_records()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_deleted integer := 0;
    v_count integer;
BEGIN
    DELETE FROM public.spillr_creation_idempotency
    WHERE expires_at <= now();

    GET DIAGNOSTICS v_count = ROW_COUNT;
    v_deleted := v_deleted + v_count;

    DELETE FROM public.spillr_creation_rate_limits
    WHERE updated_at < now() - interval '24 hours';

    GET DIAGNOSTICS v_count = ROW_COUNT;
    v_deleted := v_deleted + v_count;

    DELETE FROM public.spillr_recovery_rate_limits
    WHERE updated_at < now() - interval '24 hours'
      AND (locked_until IS NULL OR locked_until <= now());

    GET DIAGNOSTICS v_count = ROW_COUNT;
    v_deleted := v_deleted + v_count;

    RETURN v_deleted;
END;
$$;


-- =========================================================
-- 6. RESTRICT RPC ACCESS
-- =========================================================

REVOKE ALL ON FUNCTION
public.create_spillr_inbox_idempotent(
    text, text, text, text, text, text, text, text, text
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.create_spillr_inbox_idempotent(
    text, text, text, text, text, text, text, text, text
)
TO service_role;


REVOKE ALL ON FUNCTION
public.consume_spillr_recovery_rate_limit(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.consume_spillr_recovery_rate_limit(uuid)
TO service_role;


REVOKE ALL ON FUNCTION
public.rotate_spillr_owner_session(uuid, integer, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.rotate_spillr_owner_session(uuid, integer, text)
TO service_role;


REVOKE ALL ON FUNCTION
public.cleanup_spillr_security_records()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.cleanup_spillr_security_records()
TO service_role;


-- Trigger function is not intended for direct API use.
REVOKE ALL ON FUNCTION
public.set_spillr_owner_session_expiry()
FROM PUBLIC, anon, authenticated;

-- END CHECKPOINT 1B
