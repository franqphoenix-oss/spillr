
-- SPILLR: SECURE INBOX CREATION SUPPORT

-- Store a hash of the owner's high-entropy access token.
alter table public.inboxes
add column if not exists owner_token_hash text;

create unique index if not exists idx_inboxes_owner_token_hash
on public.inboxes (owner_token_hash)
where owner_token_hash is not null;


-- Creation rate-limit records.
-- Only a keyed hash of the originating IP is stored.
create table if not exists public.spillr_creation_rate_limits (
    ip_hash text primary key,
    window_started_at timestamptz not null default now(),
    attempts integer not null default 0,
    updated_at timestamptz not null default now()
);

alter table public.spillr_creation_rate_limits
enable row level security;

revoke all on public.spillr_creation_rate_limits
from anon, authenticated;


-- Atomically consume one inbox-creation attempt.
create or replace function public.consume_spillr_creation_rate_limit(
    p_ip_hash text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_attempts integer;
begin
    if p_ip_hash is null
       or p_ip_hash !~ '^[a-f0-9]{64}$' then
        raise exception 'Invalid rate-limit identifier';
    end if;

    insert into public.spillr_creation_rate_limits as current_limit (
        ip_hash,
        window_started_at,
        attempts,
        updated_at
    )
    values (
        p_ip_hash,
        now(),
        1,
        now()
    )
    on conflict (ip_hash)
    do update set
        attempts = case
            when current_limit.window_started_at
                 <= now() - interval '1 hour'
            then 1
            else current_limit.attempts + 1
        end,
        window_started_at = case
            when current_limit.window_started_at
                 <= now() - interval '1 hour'
            then now()
            else current_limit.window_started_at
        end,
        updated_at = now()
    returning attempts into v_attempts;

    -- Remove expired rate-limit records.
    delete from public.spillr_creation_rate_limits
    where updated_at < now() - interval '24 hours';

    return v_attempts <= 5;
end;
$$;


-- Create the inbox and its two-hour Diamond trial atomically.
create or replace function public.create_spillr_inbox(
    p_slug text,
    p_nickname text,
    p_theme text,
    p_custom_prompt text,
    p_recovery_pin_hash text,
    p_owner_token_hash text
)
returns table (
    created_inbox_id uuid,
    created_slug text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_inbox_id uuid;
begin
    if p_slug is null
       or p_slug !~ '^[a-z0-9-]{3,40}$' then
        raise exception 'Invalid slug';
    end if;

    if p_nickname is null
       or char_length(btrim(p_nickname)) not between 1 and 24 then
        raise exception 'Invalid nickname';
    end if;

    if p_theme is null or p_theme not in (
        'wrapped26',
        'rate26',
        'before27',
        'xmas26'
    ) then
        raise exception 'Invalid theme';
    end if;

    if p_custom_prompt is not null
       and char_length(p_custom_prompt) > 120 then
        raise exception 'Prompt exceeds maximum length';
    end if;

    if p_recovery_pin_hash is null
       or char_length(p_recovery_pin_hash) < 20 then
        raise exception 'Invalid recovery PIN hash';
    end if;

    if p_owner_token_hash is null
       or p_owner_token_hash !~ '^[a-f0-9]{64}$' then
        raise exception 'Invalid owner token hash';
    end if;

    insert into public.inboxes (
        slug,
        nickname,
        theme,
        custom_prompt,
        recovery_pin_hash,
        owner_token_hash
    )
    values (
        p_slug,
        btrim(p_nickname),
        p_theme,
        p_custom_prompt,
        p_recovery_pin_hash,
        p_owner_token_hash
    )
    returning id into v_inbox_id;

    insert into public.diamond_entitlements (
        inbox_id,
        trial_started_at,
        trial_expires_at,
        lifetime_active
    )
    values (
        v_inbox_id,
        now(),
        now() + interval '2 hours',
        false
    );

    return query
    select v_inbox_id, p_slug;
end;
$$;


-- These functions must only be callable by the server-side admin client.
revoke all on function public.consume_spillr_creation_rate_limit(text)
from public, anon, authenticated;

grant execute on function public.consume_spillr_creation_rate_limit(text)
to service_role;


revoke all on function public.create_spillr_inbox(
    text, text, text, text, text, text
)
from public, anon, authenticated;

grant execute on function public.create_spillr_inbox(
    text, text, text, text, text, text
)
to service_role;
