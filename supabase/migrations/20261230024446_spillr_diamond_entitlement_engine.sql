
-- SPILLR DIAMOND ENTITLEMENT ENGINE
-- Checkpoint A: database foundation

-- =====================================================
-- 1. SUBSCRIPTION FIELDS
-- =====================================================

ALTER TABLE public.diamond_entitlements
ADD COLUMN IF NOT EXISTS subscription_provider text,
ADD COLUMN IF NOT EXISTS provider_customer_id text,
ADD COLUMN IF NOT EXISTS provider_subscription_id text,
ADD COLUMN IF NOT EXISTS subscription_status text
    NOT NULL DEFAULT 'none',
ADD COLUMN IF NOT EXISTS subscription_period_start timestamptz,
ADD COLUMN IF NOT EXISTS subscription_period_end timestamptz,
ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean
    NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS subscription_updated_at timestamptz;

ALTER TABLE public.diamond_entitlements
ADD CONSTRAINT diamond_subscription_provider_valid
CHECK (
    subscription_provider IS NULL
    OR subscription_provider IN ('paystack', 'selar')
);

ALTER TABLE public.diamond_entitlements
ADD CONSTRAINT diamond_subscription_status_valid
CHECK (
    subscription_status IN (
        'none',
        'pending',
        'active',
        'past_due',
        'cancelled',
        'expired'
    )
);

ALTER TABLE public.diamond_entitlements
ADD CONSTRAINT diamond_subscription_period_valid
CHECK (
    subscription_period_start IS NULL
    OR subscription_period_end IS NULL
    OR subscription_period_end > subscription_period_start
);

CREATE UNIQUE INDEX IF NOT EXISTS
idx_diamond_provider_subscription
ON public.diamond_entitlements (provider_subscription_id)
WHERE provider_subscription_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS
idx_diamond_subscription_status
ON public.diamond_entitlements (subscription_status);


-- =====================================================
-- 2. TEMPORARY DEVELOPER GRANTS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.spillr_developer_grants (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    inbox_id uuid NOT NULL
        REFERENCES public.inboxes(id)
        ON DELETE CASCADE,

    granted_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT developer_grant_expiry_valid
        CHECK (expires_at > granted_at)
);

CREATE INDEX IF NOT EXISTS
idx_spillr_developer_grants_inbox_expiry
ON public.spillr_developer_grants (
    inbox_id,
    expires_at DESC
)
WHERE revoked_at IS NULL;

ALTER TABLE public.spillr_developer_grants
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.spillr_developer_grants
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.spillr_developer_grants
TO service_role;


-- =====================================================
-- 3. CENTRAL DIAMOND ACCESS RESOLVER
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_spillr_diamond_access(
    p_inbox_id uuid
)
RETURNS TABLE (
    has_access boolean,
    access_source text,
    access_expires_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$

WITH entitlement AS (
    SELECT
        e.trial_expires_at,
        e.lifetime_active,
        e.subscription_status,
        e.subscription_period_end
    FROM public.diamond_entitlements AS e
    WHERE e.inbox_id = p_inbox_id
),

developer AS (
    SELECT MAX(g.expires_at) AS expires_at
    FROM public.spillr_developer_grants AS g
    WHERE g.inbox_id = p_inbox_id
      AND g.revoked_at IS NULL
      AND g.expires_at > now()
)

SELECT
    COALESCE(
        e.lifetime_active,
        false
    )
    OR COALESCE(
        e.subscription_status = 'active'
        AND e.subscription_period_end > now(),
        false
    )
    OR COALESCE(
        e.trial_expires_at > now(),
        false
    )
    OR d.expires_at IS NOT NULL AS has_access,

    CASE
        WHEN e.subscription_status = 'active'
         AND e.subscription_period_end > now()
            THEN 'subscription'

        WHEN d.expires_at IS NOT NULL
            THEN 'developer'

        WHEN COALESCE(e.lifetime_active, false)
            THEN 'legacy'

        WHEN e.trial_expires_at > now()
            THEN 'trial'

        ELSE 'none'
    END AS access_source,

    CASE
        WHEN e.subscription_status = 'active'
         AND e.subscription_period_end > now()
            THEN e.subscription_period_end

        WHEN d.expires_at IS NOT NULL
            THEN d.expires_at

        WHEN e.trial_expires_at > now()
            THEN e.trial_expires_at

        ELSE NULL
    END AS access_expires_at

FROM (SELECT 1) AS seed
LEFT JOIN entitlement AS e ON true
CROSS JOIN developer AS d;

$$;

REVOKE ALL ON FUNCTION
public.get_spillr_diamond_access(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.get_spillr_diamond_access(uuid)
TO service_role;


-- =====================================================
-- 4. CHANGE NEW INBOX TRIAL TO 48 HOURS
-- =====================================================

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

    INSERT INTO public.diamond_entitlements (
        inbox_id,
        trial_started_at,
        trial_expires_at,
        lifetime_active
    )
    VALUES (
        v_inbox_id,
        now(),
        now() + interval '48 hours',
        false
    );

    RETURN QUERY
    SELECT v_inbox_id, p_slug;

END;
$$;

REVOKE ALL ON FUNCTION public.create_spillr_inbox(
    text, text, text, text, text, text
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_spillr_inbox(
    text, text, text, text, text, text
)
TO service_role;
