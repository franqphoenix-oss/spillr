
-- SPILLR INITIAL DATABASE SCHEMA

create table if not exists public.inboxes (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique,
    nickname text not null,
    theme text not null,
    custom_prompt text,
    recovery_pin_hash text not null,
    created_at timestamptz not null default now(),
    constraint inboxes_slug_format
        check (slug ~ '^[a-z0-9-]{3,40}$'),
    constraint inboxes_nickname_length
        check (char_length(nickname) between 1 and 40)
);

create table if not exists public.messages (
    id uuid primary key default gen_random_uuid(),
    inbox_id uuid not null references public.inboxes(id)
        on delete cascade,
    body text not null,
    is_read boolean not null default false,
    created_at timestamptz not null default now(),
    constraint messages_body_length
        check (char_length(body) between 1 and 1000)
);

create table if not exists public.diamond_entitlements (
    id uuid primary key default gen_random_uuid(),
    inbox_id uuid not null unique references public.inboxes(id)
        on delete cascade,
    trial_started_at timestamptz,
    trial_expires_at timestamptz,
    lifetime_active boolean not null default false,
    payment_reference text unique,
    updated_at timestamptz not null default now()
);

create table if not exists public.detective_clues (
    id uuid primary key default gen_random_uuid(),
    message_id uuid not null references public.messages(id)
        on delete cascade,
    clue_type text not null,
    clue_value text not null,
    disclosed_at timestamptz not null,
    created_at timestamptz not null default now()
);

create index if not exists idx_messages_inbox_created
    on public.messages (inbox_id, created_at desc);

create index if not exists idx_messages_unread
    on public.messages (inbox_id, is_read)
    where is_read = false;

create index if not exists idx_detective_clues_message
    on public.detective_clues (message_id);

alter table public.inboxes enable row level security;
alter table public.messages enable row level security;
alter table public.diamond_entitlements enable row level security;
alter table public.detective_clues enable row level security;

revoke all on public.inboxes from anon, authenticated;
revoke all on public.messages from anon, authenticated;
revoke all on public.diamond_entitlements from anon, authenticated;
revoke all on public.detective_clues from anon, authenticated;
