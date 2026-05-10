-- Greatcoach: users, conversations, messages with row-level security.
-- Auth identity comes from Supabase Auth (auth.users). public.users is a
-- shadow table so we can attach app-owned profile fields and FK from
-- conversations.

create extension if not exists pgcrypto;

create table public.users (
    id uuid primary key references auth.users (id) on delete cascade,
    display_name text,
    created_at timestamptz not null default now()
);

create table public.conversations (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users (id) on delete cascade,
    persona_id text not null,
    started_at timestamptz not null default now(),
    title text
);

create index conversations_user_id_started_at_idx
    on public.conversations (user_id, started_at desc);

create table public.messages (
    id uuid primary key default gen_random_uuid(),
    conversation_id uuid not null references public.conversations (id) on delete cascade,
    role text not null check (role in ('system', 'user', 'assistant')),
    content text not null,
    created_at timestamptz not null default now(),
    input_tokens integer,
    output_tokens integer,
    cache_creation_input_tokens integer,
    cache_read_input_tokens integer,
    latency_ms integer
);

create index messages_conversation_id_created_at_idx
    on public.messages (conversation_id, created_at);

-- Auto-provision a public.users row whenever a new auth user signs up.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.users (id, display_name)
    values (new.id, coalesce(new.raw_user_meta_data->>'display_name', new.email))
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_auth_user();

-- Row-level security: a user only ever sees their own data.
alter table public.users enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

create policy users_self_read on public.users
    for select using (auth.uid() = id);

create policy users_self_update on public.users
    for update using (auth.uid() = id) with check (auth.uid() = id);

create policy conversations_owner_all on public.conversations
    for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

create policy messages_owner_all on public.messages
    for all
    using (
        exists (
            select 1 from public.conversations c
            where c.id = messages.conversation_id
              and c.user_id = auth.uid()
        )
    )
    with check (
        exists (
            select 1 from public.conversations c
            where c.id = messages.conversation_id
              and c.user_id = auth.uid()
        )
    );
