
-- SPILLR CLAIMABLE DIAMOND TRIAL
-- Adds one-time, server-controlled 48-hour trial claiming.

BEGIN;

-- 1. Record whether the trial has already been claimed.
ALTER TABLE public.diamond_entitlements
ADD COLUMN IF NOT EXISTS trial_claimed_at timestamptz;

-- Existing automatically issued trials count as already claimed.
UPDATE public.diamond_entitlements
SET trial_claimed_at = trial_started_at
WHERE trial_started_at IS NOT NULL
  AND trial_claimed_at IS NULL;


-- 2. New inboxes should no longer start their trial automatically.
CREATE OR REPLACE FUNCTION public.create_spillr_inbox(
    p_slug text,
    p_nickname text,
    p_theme text,
    p_custom_prompt text,
    p_recovery_pin_hash text,
    p_owner_token_hash text
)
RETURNS TABLE (
    created_inbox_id uuid,
    created_slug text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$

DECLARE
    v_inbox_id uuid;

BEGIN

    IF p_slug IS NULL
       OR p_slug !~ '^[a-z0-9-]{3,40}$' THEN
        RAISE EXCEPTION 'Invalid slug';
    END IF;

    IF p_nickname IS NULL
       OR char_length(btrim(p_nickname)) NOT BETWEEN 1 AND 24 THEN
        RAISE EXCEPTION 'Invalid nickname';
    END IF;

    IF p_theme IS NULL OR p_theme NOT IN (
        'wrapped26',
        'rate26',
        'before27',
        'xmas26'
    ) THEN
        RAISE EXCEPTION 'Invalid theme';
    END IF;

    IF p_custom_prompt IS NOT NULL
       AND char_length(p_custom_prompt) > 120 THEN
        RAISE EXCEPTION 'Prompt exceeds maximum length';
    END IF;

    IF p_recovery_pin_hash IS NULL
       OR char_length(p_recovery_pin_hash) < 20 THEN
        RAISE EXCEPTION 'Invalid recovery PIN hash';
    END IF;

    IF p_owner_token_hash IS NULL
       OR p_owner_token_hash !~ '^[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'Invalid owner token hash';
    END IF;

    INSERT INTO public.inboxes (
        slug,
        nickname,
        theme,
        custom_prompt,
        recovery_pin_hash,
        owner_token_hash
    )
    VALUES (
        p_slug,
        btrim(p_nickname),
        p_theme,
        p_custom_prompt,
        p_recovery_pin_hash,
        p_owner_token_hash
    )
    RETURNING id INTO v_inbox_id;

    RETURN QUERY
    SELECT v_inbox_id, p_slug;

END;
$$;


-- 3. Atomically claim a one-time 48-hour trial.
CREATE OR REPLACE FUNCTION public.claim_spillr_diamond_trial(
    p_inbox_id uuid
)
RETURNS TABLE (
    claimed_now boolean,
    trial_started_at timestamptz,
    trial_expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$

DECLARE
    v_trial_started_at timestamptz;
    v_trial_expires_at timestamptz;

BEGIN

    INSERT INTO public.diamond_entitlements (
        inbox_id,
        trial_claimed_at,
        trial_started_at,
        trial_expires_at,
        lifetime_active
    )
    VALUES (
        p_inbox_id,
        now(),
        now(),
        now() + interval '48 hours',
        false
    )
    ON CONFLICT (inbox_id)
    DO UPDATE SET
        trial_claimed_at = now(),
        trial_started_at = now(),
        trial_expires_at = now() + interval '48 hours',
        updated_at = now()
    WHERE public.diamond_entitlements.trial_claimed_at IS NULL
      AND public.diamond_entitlements.trial_started_at IS NULL
    RETURNING
        public.diamond_entitlements.trial_started_at,
        public.diamond_entitlements.trial_expires_at
    INTO
        v_trial_started_at,
        v_trial_expires_at;

    IF FOUND THEN
        RETURN QUERY
        SELECT true, v_trial_started_at, v_trial_expires_at;
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        false,
        e.trial_started_at,
        e.trial_expires_at
    FROM public.diamond_entitlements AS e
    WHERE e.inbox_id = p_inbox_id;

END;
$$;

REVOKE ALL ON FUNCTION
public.claim_spillr_diamond_trial(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.claim_spillr_diamond_trial(uuid)
TO service_role;

COMMIT;
