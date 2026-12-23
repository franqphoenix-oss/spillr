
-- SPILLR CHECKPOINT 1A
-- Session lifecycle, recovery rate limiting and idempotency storage.
-- Existing migrations remain unchanged.

-- =========================================================
-- 1. OWNER SESSION LIFECYCLE
-- =========================================================

ALTER TABLE public.inboxes
ADD COLUMN IF NOT EXISTS owner_token_expires_at timestamptz,
ADD COLUMN IF NOT EXISTS owner_token_version integer
    NOT NULL DEFAULT 1;

-- Preserve a reasonable expiry for existing sessions.
-- Existing rows without an owner token remain unauthenticated.
UPDATE public.inboxes
SET owner_token_expires_at = created_at + interval '30 days'
WHERE owner_token_hash IS NOT NULL
  AND owner_token_expires_at IS NULL;

ALTER TABLE public.inboxes
ADD CONSTRAINT inboxes_owner_token_version_positive
CHECK (owner_token_version > 0);


-- =========================================================
-- 2. RECOVERY RATE LIMITING
-- =========================================================

CREATE TABLE IF NOT EXISTS public.spillr_recovery_rate_limits (
    inbox_id uuid PRIMARY KEY
        REFERENCES public.inboxes(id)
        ON DELETE CASCADE,

    attempts integer NOT NULL DEFAULT 0,

    window_started_at timestamptz NOT NULL DEFAULT now(),

    locked_until timestamptz,

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT spillr_recovery_attempts_nonnegative
        CHECK (attempts >= 0)
);

ALTER TABLE public.spillr_recovery_rate_limits
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.spillr_recovery_rate_limits
FROM PUBLIC, anon, authenticated;


-- =========================================================
-- 3. CREATION IDEMPOTENCY
-- =========================================================

CREATE TABLE IF NOT EXISTS public.spillr_creation_idempotency (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    -- SHA-256 hash of the client-generated idempotency key.
    idempotency_key_hash text NOT NULL UNIQUE,

    -- SHA-256 fingerprint of the normalized request.
    request_hash text NOT NULL,

    -- Encrypted response only. Never store raw credentials.
    response_ciphertext text,

    inbox_id uuid
        REFERENCES public.inboxes(id)
        ON DELETE SET NULL,

    status text NOT NULL DEFAULT 'processing',

    created_at timestamptz NOT NULL DEFAULT now(),

    expires_at timestamptz NOT NULL
        DEFAULT now() + interval '24 hours',

    CONSTRAINT spillr_idempotency_key_hash_format
        CHECK (idempotency_key_hash ~ '^[a-f0-9]{64}$'),

    CONSTRAINT spillr_idempotency_request_hash_format
        CHECK (request_hash ~ '^[a-f0-9]{64}$'),

    CONSTRAINT spillr_idempotency_status_valid
        CHECK (status IN ('processing', 'completed', 'failed')),

    CONSTRAINT spillr_idempotency_ciphertext_length
        CHECK (
            response_ciphertext IS NULL
            OR char_length(response_ciphertext) <= 12000
        )
);

CREATE INDEX IF NOT EXISTS idx_spillr_idempotency_expiry
ON public.spillr_creation_idempotency (expires_at);

ALTER TABLE public.spillr_creation_idempotency
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.spillr_creation_idempotency
FROM PUBLIC, anon, authenticated;


-- =========================================================
-- 4. EXPLICIT SERVICE-ROLE ACCESS
-- =========================================================

REVOKE ALL ON public.spillr_recovery_rate_limits
FROM anon, authenticated;

REVOKE ALL ON public.spillr_creation_idempotency
FROM anon, authenticated;

GRANT ALL ON public.spillr_recovery_rate_limits
TO service_role;

GRANT ALL ON public.spillr_creation_idempotency
TO service_role;


-- =========================================================
-- END CHECKPOINT 1A
-- =========================================================
